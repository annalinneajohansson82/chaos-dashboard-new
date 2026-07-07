/**
 * API client functions for Chaos Dashboard v1.
 * All requests use relative URLs — the Vite dev server proxy forwards /api/* to the Express backend.
 * Every function handles errors gracefully: returns null or empty on failure, never throws.
 *
 * @module api
 */

import type {
  InventorySnapshot,
  VerdictQueue,
  VerdictEntry,
  FileSearchResult,
  SessionSearchResult,
} from "./types.js";

/**
 * Fetch the latest inventory snapshot from the server.
 * @returns The inventory snapshot, or null on any failure.
 */
export async function fetchInventory(): Promise<InventorySnapshot | null> {
  try {
    const res = await fetch("/api/inventory");
    if (!res.ok) return null;
    return (await res.json()) as InventorySnapshot;
  } catch {
    return null;
  }
}

/**
 * Fetch the current verdict queue.
 * @returns The verdict queue (empty queue if the request fails).
 */
export async function fetchVerdicts(): Promise<VerdictQueue> {
  try {
    const res = await fetch("/api/verdicts");
    if (!res.ok) return { queue: [] };
    return (await res.json()) as VerdictQueue;
  } catch {
    return { queue: [] };
  }
}

/**
 * Upsert a verdict entry to the server.
 * @param entry — The verdict entry without the server-assigned date field.
 * @returns The complete verdict entry, or null on any failure.
 */
export async function postVerdict(
  entry: Omit<VerdictEntry, "date">
): Promise<VerdictEntry | null> {
  try {
    const res = await fetch("/api/verdicts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry),
    });
    if (!res.ok) return null;
    return (await res.json()) as VerdictEntry;
  } catch {
    return null;
  }
}

/**
 * Search for files by query string (matches against filename or content).
 * @param query — Search string (min 2 characters).
 * @returns Array of file search results, or empty array on failure.
 */
export async function searchFiles(query: string): Promise<FileSearchResult[]> {
  try {
    const res = await fetch(
      `/api/search/files?q=${encodeURIComponent(query)}`
    );
    if (!res.ok) return [];
    return (await res.json()) as FileSearchResult[];
  } catch {
    return [];
  }
}

/**
 * Search Hermes sessions via FTS5 on the server.
 * @param query — FTS5 query string (min 2 characters).
 * @returns Array of session search results, or empty array on failure.
 */
export async function searchSessions(
  query: string
): Promise<SessionSearchResult[]> {
  try {
    const res = await fetch(
      `/api/search/sessions?q=${encodeURIComponent(query)}`
    );
    if (!res.ok) return [];
    return (await res.json()) as SessionSearchResult[];
  } catch {
    return [];
  }
}
