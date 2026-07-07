# Chaos Dashboard v1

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

<!-- Decisions will be recorded here as the project evolves. -->

## Port

Default server port is `4173`. Override with the `PORT` environment variable:

```bash
PORT=3000 npm run dev:server
```