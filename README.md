# Chaos Dashboard v1
> [!NOTE]
> WORK IN PROGRESS!

A localhost-only web dashboard for ADHD digital entropy management. Shows project status from file-system snapshots, provides file and session search across the Hermes session database, and supports inline verdicts (keep/kill/pause) on digital clutter — all from a single Neon Blackout-themed interface.

## Getting Started

```bash
npm install
npm run dev
```

This starts both the Express server on port 4173 and the Vite dev server on port 5173. Open `http://localhost:5173` in your browser.

## Architecture

Three layers:

1. **Frontend** — Vite + vanilla TypeScript, served on port 5173. Uses the Neon Blackout design system (`web/src/style.css`).
2. **Server** — Node.js + Express + TypeScript, served on port 4173. Reads snapshot data from `~/Projects/adhd-digital-entropy-assistant/data/` and session data from `~/.hermes/state.db`.
3. **Verdict Queue** — A JSON file (`~/.hermes/dashboard/verdict-queue.json`) that persists user verdicts on projects, services, tools, and other digital items.

## Verdict Queue

The verdict queue lives at `~/.hermes/dashboard/verdict-queue.json`. Each entry follows this schema:

```json
{
  "id": "uuid",
  "category": "projects",
  "item_name": "old-demo-repo",
  "verdict": "kill",
  "date": "2026-07-07",
  "re_verdict_date": "2026-08-07",
  "note": "Haven't touched this since January, no upstream"
}
```

**Verdict values:** `keep` | `kill` | `pause` | `other`

## Decisions Made

- **`node:sqlite` over `better-sqlite3`** — Node 26 has no prebuilt binaries for better-sqlite3 and the native build fails (node-gyp incompatibility). `node:sqlite` (DatabaseSync) is built into Node 22+, supports FTS5, and works with read-only access. No native deps.
- **Scoped file search** — Scanning all of `~` with fd/rg times out. Search is limited to `~/Projects`, `~/Hermes`, `~/Obsidian`, and `~/.config` with 8s per-command timeouts.
- **No React** — Vanilla TypeScript per design constraints. Smaller bundle, no build complexity.
- **CSS injection via `<style>` tag** — Neon Blackout CSS (`web/src/style.css`) is treated as read-only design system source. Dashboard-specific styles are injected at runtime from `main.ts`.
- **Per-request SQLite connections** — Each session search opens a read-only connection and closes it after. No connection pooling needed for localhost single-user.
- **Verdict queue as JSON file** — No database for verdicts. Simple JSON file at `~/.hermes/dashboard/verdict-queue.json`, upserted by id. Hermes consumes on its own schedule.
- **No pnpm** — System has npm only. Used npm workspaces throughout.

## Port

Default server port is `4173`. Override with the `PORT` environment variable:

```bash
PORT=3000 npm run dev:server
```
