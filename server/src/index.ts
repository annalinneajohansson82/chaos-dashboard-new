/**
 * Chaos Dashboard v1 — Express server.
 *
 * Provides endpoints for inventory snapshots, file/session search,
 * and verdict queue management. Uses node:sqlite for FTS5 queries
 * and shells out to fd/rg for file search.
 *
 * @module index
 */

import express from "express";
import cors from "cors";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join, basename, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import type {
  FileSearchResult,
  SessionSearchResult,
  VerdictEntry,
  VerdictQueue,
} from "./types.js";

const execFileAsync = promisify(execFile);

const HOME = homedir();
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 4173;
const INVENTORY_DIR = join(
  HOME,
  "Projects/adhd-digital-entropy-assistant/data"
);
const STATE_DB_PATH = join(HOME, ".hermes/state.db");
const VERDICT_QUEUE_PATH = join(HOME, ".hermes/dashboard/verdict-queue.json");

/** Paths to exclude from file search results. */
const EXCLUDE_PATTERNS = [
  "node_modules",
  "/.cache/",
  "/.git/",
  "/.config/",
  "/.local/share/",
];

const app = express();
app.use(cors());
app.use(express.json());

/**
 * Find the latest inventory snapshot JSON file.
 * @returns Absolute path to the latest snapshot, or null if none found.
 */
function getLatestSnapshotPath(): string | null {
  try {
    const files = readdirSync(INVENTORY_DIR)
      .filter((f) => f.startsWith("snapshot-") && f.endsWith(".json"))
      .sort();
    if (files.length === 0) return null;
    return join(INVENTORY_DIR, files[files.length - 1]);
  } catch {
    return null;
  }
}

/**
 * Check if a path should be excluded from results.
 * @param filePath - The file path to check.
 * @returns True if the path matches an exclude pattern.
 */
function shouldExclude(filePath: string): boolean {
  return EXCLUDE_PATTERNS.some((p) => filePath.includes(p));
}

/** Directories to search (subset of ~ for performance). */
const SEARCH_DIRS = [
  join(HOME, "Projects"),
  join(HOME, "Hermes"),
  join(HOME, "Obsidian"),
  join(HOME, ".config"),
];

/**
 * Run fd for filename matches across predefined search directories.
 * @param query - The search query (min 2 chars).
 * @returns Promise resolving to array of file paths.
 */
async function runFd(query: string): Promise<string[]> {
  const allResults: string[] = [];
  for (const dir of SEARCH_DIRS) {
    try {
      const { stdout } = await execFileAsync("fd", [
        "--type", "f",
        "--no-ignore-vcs",
        "--hidden",
        "--max-results", "10",
        "--exclude", "node_modules",
        "--exclude", ".cache",
        "--exclude", ".git",
        query,
        dir,
      ], { maxBuffer: 1024 * 1024 * 10, timeout: 8000 });
      allResults.push(...stdout.trim().split("\n").filter(Boolean));
    } catch {
      // fd returns non-zero on no matches, or timeout
    }
  }
  return allResults;
}

/**
 * Run rg for content matches across predefined search directories.
 * @param query - The search query.
 * @returns Promise resolving to array of file paths.
 */
async function runRg(query: string): Promise<string[]> {
  const allResults: string[] = [];
  for (const dir of SEARCH_DIRS) {
    try {
      const { stdout } = await execFileAsync("rg", [
        "--json",
        "-l",
        "--max-count", "1",
        "--max-filesize", "1M",
        "-g", "!node_modules/**",
        "-g", "!.cache/**",
        "-g", "!.git/**",
        query,
        dir,
      ], { maxBuffer: 1024 * 1024 * 10, timeout: 8000 });

      // rg --json -l outputs JSON lines; extract paths
      const lines = stdout.trim().split("\n").filter(Boolean);
      for (const line of lines) {
        try {
          const obj = JSON.parse(line);
          if (obj.type === "summary") continue;
          if (obj.data && obj.data.path && obj.data.path.text) {
            allResults.push(obj.data.path.text);
          }
        } catch {
          // Non-JSON line, skip
        }
      }
    } catch {
      // rg returns non-zero on no matches, or timeout
    }
  }
  return allResults;
}

/**
 * Search files by filename (fd) and content (rg), merging results.
 * @param query - The search query (min 2 chars).
 * @returns Promise resolving to merged, deduplicated results.
 */
async function searchFiles(query: string): Promise<FileSearchResult[]> {
  if (query.length < 2) return [];

  const [fdResults, rgResults] = await Promise.all([
    runFd(query),
    runRg(query),
  ]);

  const seen = new Set<string>();
  const results: FileSearchResult[] = [];

  for (const path of fdResults) {
    if (shouldExclude(path) || seen.has(path)) continue;
    seen.add(path);
    results.push({ path, match_type: "filename" });
  }

  for (const path of rgResults) {
    if (shouldExclude(path) || seen.has(path)) continue;
    seen.add(path);
    results.push({ path, match_type: "content" });
  }

  return results.slice(0, 40);
}

/**
 * Search sessions via FTS5 on the Hermes state.db.
 * Opens a read-only connection per request for safety.
 * @param query - The FTS5 query string.
 * @returns Array of search results, or empty array on syntax error.
 */
function searchSessions(query: string): SessionSearchResult[] {
  let db: DatabaseSync | null = null;
  try {
    db = new DatabaseSync(STATE_DB_PATH, { readOnly: true });
    const stmt = db.prepare(`
      SELECT
        m.id as message_id,
        m.session_id,
        substr(m.content, 1, 300) as content,
        m.timestamp,
        s.title as session_title,
        s.started_at as session_started_at
      FROM messages_fts
      JOIN messages m ON messages_fts.rowid = m.id
      JOIN sessions s ON m.session_id = s.id
      WHERE messages_fts MATCH ?
        AND m.active = 1
      ORDER BY m.timestamp DESC
      LIMIT 20
    `);
    const rows = stmt.all(query) as Record<string, unknown>[];
    return rows.map((row) => ({
      message_id: row.message_id as number,
      session_id: row.session_id as string,
      content: (row.content as string) ?? "",
      timestamp: row.timestamp as number,
      session_title: (row.session_title as string) ?? null,
      session_started_at: row.session_started_at as number,
    }));
  } catch {
    // FTS5 syntax error or DB issue — return empty
    return [];
  } finally {
    if (db) {
      try {
        db.close();
      } catch {
        // ignore close errors
      }
    }
  }
}

/**
 * Read the verdict queue file safely.
 * @returns The parsed queue, or empty queue if file missing/corrupt.
 */
function readVerdictQueue(): VerdictQueue {
  try {
    const data = readFileSync(VERDICT_QUEUE_PATH, "utf-8");
    const parsed = JSON.parse(data) as VerdictQueue;
    if (!parsed.queue || !Array.isArray(parsed.queue)) {
      return { queue: [] };
    }
    return parsed;
  } catch {
    return { queue: [] };
  }
}

/**
 * Write the verdict queue to disk, creating directories as needed.
 * @param queue - The queue to write.
 */
function writeVerdictQueue(queue: VerdictQueue): void {
  const dir = join(VERDICT_QUEUE_PATH, "..");
  mkdirSync(dir, { recursive: true });
  writeFileSync(VERDICT_QUEUE_PATH, JSON.stringify(queue, null, 2), "utf-8");
}

/**
 * Upsert a verdict entry into the queue by id.
 * @param entry - The verdict entry (without date, which is set here).
 * @returns The complete entry as stored.
 */
function upsertVerdict(entry: Omit<VerdictEntry, "date">): VerdictEntry {
  const queue = readVerdictQueue();
  const fullEntry: VerdictEntry = {
    ...entry,
    date: new Date().toISOString(),
  };

  // Default re_verdict_date for pause verdicts: +4 weeks
  if (fullEntry.verdict === "pause" && !fullEntry.re_verdict_date) {
    const d = new Date();
    d.setDate(d.getDate() + 28);
    fullEntry.re_verdict_date = d.toISOString();
  }

  // Default note for other verdicts
  if (fullEntry.verdict === "other" && !fullEntry.note) {
    fullEntry.note = "";
  }

  const idx = queue.queue.findIndex((e) => e.id === fullEntry.id);
  if (idx >= 0) {
    queue.queue[idx] = fullEntry;
  } else {
    queue.queue.push(fullEntry);
  }

  writeVerdictQueue(queue);
  return fullEntry;
}

// --- Routes ---

/**
 * GET /api/health — Health check endpoint.
 */
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

/**
 * GET /api/inventory — Serve the latest inventory snapshot.
 */
app.get("/api/inventory", (_req, res) => {
  try {
    const snapshotPath = getLatestSnapshotPath();
    if (!snapshotPath) {
      res.status(404).json({ error: "No inventory snapshot found" });
      return;
    }
    const data = readFileSync(snapshotPath, "utf-8");
    res.json(JSON.parse(data));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

/**
 * GET /api/search/files?q= — File search via fd + rg.
 */
app.get("/api/search/files", async (req, res) => {
  try {
    const q = (req.query.q as string) ?? "";
    const results = await searchFiles(q);
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

/**
 * GET /api/search/sessions?q= — Session search via FTS5.
 */
app.get("/api/search/sessions", (req, res) => {
  try {
    const q = (req.query.q as string) ?? "";
    if (q.length < 2) {
      res.json([]);
      return;
    }
    const results = searchSessions(q);
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

/**
 * GET /api/verdicts — Read the verdict queue.
 */
app.get("/api/verdicts", (_req, res) => {
  try {
    const queue = readVerdictQueue();
    res.json(queue);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

/**
 * POST /api/verdicts — Upsert a verdict entry.
 */
app.post("/api/verdicts", (req, res) => {
  try {
    const { id, category, item_name, verdict, re_verdict_date, note } = req.body;

    if (!id || !category || !item_name || !verdict) {
      res.status(400).json({ error: "Missing required fields: id, category, item_name, verdict" });
      return;
    }

    const validVerdicts = ["keep", "kill", "pause", "other"];
    if (!validVerdicts.includes(verdict)) {
      res.status(400).json({ error: `verdict must be one of: ${validVerdicts.join(", ")}` });
      return;
    }

    const entry = upsertVerdict({
      id,
      category,
      item_name,
      verdict,
      re_verdict_date: re_verdict_date ?? null,
      note: note ?? null,
    });

    res.json(entry);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// --- Frontend static serving ---

const serverSrcDir = dirname(fileURLToPath(import.meta.url));
const webDistDir = join(serverSrcDir, "../../web/dist");

app.use(express.static(webDistDir));

// SPA fallback — serve index.html for any unmatched route (e.g. direct navigation)
app.use((_req, res) => {
  res.sendFile(join(webDistDir, "index.html"));
});

/**
 * Start the server.
 */
app.listen(PORT, () => {
  console.log(`Chaos Dashboard server running on http://localhost:${PORT}`);
});
