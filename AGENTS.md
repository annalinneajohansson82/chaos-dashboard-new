# Chaos Dashboard v1

Localhost web dashboard for ADHD digital entropy management — inventory snapshots, file/session search, and verdicts (keep/kill/pause). Express + Vite, vanilla TypeScript, Neon Blackout theme. This file is the canonical ops/runtime reference; the `ws-chaos-dashboard-v1` skill is a pointer + session state that links here.

## Stack

- **Server:** Node.js + Express 5 + TypeScript, `tsx` for dev runtime
- **Frontend:** Vite 6 + vanilla TypeScript
- **DB:** `node:sqlite` (DatabaseSync, built into Node 22+) — no native deps
- **Design:** Neon Blackout (cyberpunk/synthwave CSS design system)
- **Package mgmt:** npm workspaces (root → `server/` + `web/`)
- **File search:** shells out to `fd` / `rg`, scoped directories, 8s timeouts

## Architecture decisions

- **No React** — vanilla TypeScript, smaller bundle, no build complexity
- **CSS injection via `<style>` tag** — `style.css` is read-only design system source; dashboard-specific styles injected at runtime from `main.ts`
- **Per-request SQLite connections** — open/close read-only for each session search (localhost single-user — no pooling needed)
- **Verdict queue as JSON file** — `~/.hermes/dashboard/verdict-queue.json`, upserted by id
- **Scoped file search** — only `~/Projects`, `~/Hermes`, `~/Obsidian`, `~/.config` (8s per-command timeouts)
- **`node:sqlite` over `better-sqlite3`** — Node 26 has no prebuilt binaries for `better-sqlite3`; `node:sqlite` is built-in and supports FTS5

## Ports

- **Server (dev):** 4173 — Express API. Run via `npm run dev:server`
- **Web dev:** 5173 — Vite dev server, proxies `/api` → :4173. Run via `npm run dev:web`
- **Production:** 5174 — single Express process serving both API + built frontend. Run via `npm run start:prod`
- Override server port with `PORT` env var

## Conventions

- Spec-first where applicable — if adding new features, document the schema/contract before implementation
- Keep the verdict queue schema (`category`, `item_name`, `verdict`, `date`, `re_verdict_date`, `note`) stable
- No pnpm — npm workspaces only (system has npm)

## Dev commands

```bash
npm run dev                 # Start both server + web dev
npm run dev:server          # Server only (:4173)
npm run dev:web             # Web only (:5173)
npm run build               # Build
npm run start:prod          # Production (single process)
npm run build && systemctl --user restart chaos-dashboard.service  # Rebuild + restart after frontend changes
cd server && npm run typecheck
```

## Production (systemd)

Single Express process serves both the API and the built frontend (`web/dist/`). SPA fallback via `express.static` + catch-all `app.use(...)` middleware.

- Service file: `~/.config/systemd/user/chaos-dashboard.service`
- Active on **localhost:5174**, `WantedBy=default.target` (starts on desktop login)
- `systemctl --user status/restart/stop/start chaos-dashboard.service`
- `journalctl --user -u chaos-dashboard.service -n 40` — logs

## Pitfalls

- **Express 5 catch-all routes break.** `app.get("*", handler)` crashes because Express 5's `path-to-regexp` v8 rejects bare `*` patterns. Use `app.use((req, res) => ...)` middleware for the SPA fallback instead — it catches all unmatched paths naturally.
