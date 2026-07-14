/**
 * Chaos Dashboard v1 — main entry point.
 * Bootstraps the dashboard application into the DOM.
 * Loads inventory and verdict data from the API, renders filterable status cards.
 *
 * @module main
 */

import "./style.css";
import type { InventorySnapshot, VerdictQueue, VerdictEntry } from "./types.js";
import { fetchInventory, fetchVerdicts, postVerdict } from "./api.js";
import { renderCards } from "./cards.js";
import type { CardFilter } from "./cards.js";
import { createSearchSection, setupSearch } from "./search.js";

/** The dashboard-specific CSS injected at runtime (style.css is the read-only design system). */
const DASHBOARD_CSS = `
.dashboard { max-width: 1400px; margin: 0 auto; padding: var(--space-16); }
.dashboard-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-16); }
.dashboard-title { font-family: var(--font-display); font-size: 1.5rem; color: var(--fg); }
.card-grid { display: grid; grid-template-columns: 1fr; gap: var(--space-8); }
@media (min-width: 768px) { .card-grid { grid-template-columns: 1fr 1fr; } }
.card { background: var(--elev); border: 1px solid var(--line); border-radius: var(--radius-md); padding: var(--space-8); }
.card-name { font-family: var(--font-body); font-weight: 600; color: var(--fg); }
.card-branch { font-family: var(--font-mono); color: var(--muted); font-size: 0.85rem; }
.card-path { font-family: var(--font-mono); color: var(--muted); font-size: 0.75rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dot { width: 8px; height: 8px; border-radius: var(--radius-full); display: inline-block; }
.dot-dirty { background: var(--mending-orange); }
.badge { padding: 2px 8px; border-radius: var(--radius-full); font-size: 0.75rem; font-family: var(--font-mono); }
.badge-keep { background: var(--pulse-green-bg); color: var(--pulse-green); border: 1px solid var(--pulse-green); }
.badge-kill { background: var(--lifeblood-red-bg); color: var(--lifeblood-red); border: 1px solid var(--lifeblood-red); }
.badge-pause { background: var(--mending-orange-bg); color: var(--mending-orange); border: 1px solid var(--mending-orange); }
.badge-other { background: var(--line-soft); color: var(--muted); border: 1px solid var(--line); }
.badge-pending { color: var(--muted); font-style: italic; font-size: 0.75rem; }
.age-critical { color: var(--lifeblood-red); }
.age-stale { color: var(--autonomy-yellow); }
.age-fresh { color: var(--muted); }
.age-unknown { color: var(--muted); }
.filter-bar { display: flex; gap: var(--space-4); margin-bottom: var(--space-12); flex-wrap: wrap; }
.filter-btn { padding: 4px 12px; border-radius: var(--radius-md); background: transparent; color: var(--muted); border: 1px solid var(--line); cursor: pointer; font-family: var(--font-mono); font-size: 0.85rem; }
.filter-btn.active { background: var(--elev); color: var(--fg); border-color: var(--fg); }
.category-select { padding: 4px 12px; border-radius: var(--radius-md); background: var(--elev); color: var(--fg); border: 1px solid var(--line); font-family: var(--font-mono); font-size: 0.85rem; }
.verdict-row { display: flex; gap: var(--space-4); margin-top: var(--space-4); align-items: center; }
.verdict-btn { padding: 4px 10px; border-radius: var(--radius-md); border: 1px solid var(--line); background: transparent; color: var(--muted); cursor: pointer; font-family: var(--font-mono); font-size: 0.75rem; transition: none; }
.verdict-btn:hover { background: var(--line-soft); }
.verdict-btn.selected { font-weight: 700; }
.verdict-keep.selected { background: var(--pulse-green-bg); color: var(--pulse-green); border-color: var(--pulse-green); }
.verdict-kill.selected { background: var(--lifeblood-red-bg); color: var(--lifeblood-red); border-color: var(--lifeblood-red); }
.verdict-pause.selected { background: var(--mending-orange-bg); color: var(--mending-orange); border-color: var(--mending-orange); }
.verdict-other.selected { background: var(--line-soft); color: var(--fg); border-color: var(--fg); }
.verdict-btn.dimmed { opacity: 0.4; }
.verdict-other-input { flex: 1; padding: 4px 8px; border-radius: var(--radius-md); background: var(--void); color: var(--fg); border: 1px solid var(--line); font-family: var(--font-mono); font-size: 0.75rem; }
.verdict-submit { padding: 4px 10px; border-radius: var(--radius-md); border: 1px solid var(--fg); background: var(--elev); color: var(--fg); cursor: pointer; font-family: var(--font-mono); font-size: 0.75rem; }
.search-section { margin-bottom: var(--space-16); }
.search-input { width: 100%; padding: var(--space-4) var(--space-8); border-radius: var(--radius-md); background: var(--elev); color: var(--fg); border: 1px solid var(--line); font-family: var(--font-mono); font-size: 0.9rem; margin-bottom: var(--space-4); box-sizing: border-box; }
.search-input:focus { outline: none; border-color: var(--fg); }
.search-toggle { display: flex; gap: var(--space-4); margin-bottom: var(--space-4); }
.search-toggle-btn { padding: 4px 12px; border-radius: var(--radius-md); background: transparent; color: var(--muted); border: 1px solid var(--line); cursor: pointer; font-family: var(--font-mono); font-size: 0.85rem; }
.search-toggle-btn.active { background: var(--elev); color: var(--fg); border-color: var(--fg); }
.search-results { display: flex; flex-direction: column; gap: var(--space-2); }
.search-result-row { padding: var(--space-4) var(--space-8); background: var(--elev); border: 1px solid var(--line-soft); border-radius: var(--radius-sm); cursor: pointer; display: flex; align-items: center; gap: var(--space-4); }
.search-result-row:hover { border-color: var(--line); }
.search-result-row.copied { background: var(--pulse-green-bg); border-color: var(--pulse-green); }
.search-result-path { font-family: var(--font-mono); color: var(--muted); font-size: 0.8rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; }
.search-result-badge { padding: 2px 6px; border-radius: var(--radius-full); font-size: 0.7rem; font-family: var(--font-mono); background: var(--line-soft); color: var(--muted); }
.session-result { flex-direction: column; align-items: flex-start; }
.session-result.expanded .session-content-full { display: block; }
.session-content-full { display: none; margin-top: var(--space-4); white-space: pre-wrap; font-family: var(--font-mono); font-size: 0.8rem; color: var(--fg); }
.session-title { font-family: var(--font-body); font-weight: 600; color: var(--fg); }
.session-date { font-family: var(--font-mono); color: var(--muted); font-size: 0.75rem; }
.session-snippet { font-family: var(--font-mono); color: var(--muted); font-size: 0.8rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.search-status { color: var(--muted); font-family: var(--font-mono); font-size: 0.85rem; padding: var(--space-4); }
`;

/** Current inventory state (null until loaded). */
let inventory: InventorySnapshot | null = null;
/** Current verdict queue. */
let verdicts: VerdictQueue = { queue: [] };
/** Current filter state. */
let currentFilter: CardFilter = { mode: "all", category: "all" };

/**
 * Inject the dashboard-specific CSS as a <style> tag.
 */
function injectStyles(): void {
  const style = document.createElement("style");
  style.textContent = DASHBOARD_CSS;
  document.head.appendChild(style);
}

/**
 * Handle a verdict button click: POST the verdict, update local state, re-render.
 * @param verdict — The verdict payload (without server-assigned date).
 */
async function handleVerdict(
  verdict: Omit<VerdictEntry, "date">
): Promise<void> {
  const result = await postVerdict(verdict);
  if (!result) return;

  // Update the verdicts state
  const idx = verdicts.queue.findIndex((e) => e.id === result.id);
  if (idx >= 0) {
    verdicts.queue[idx] = result;
  } else {
    verdicts.queue.push(result);
  }

  // Re-render
  applyFilters();
}

/**
 * Build the dashboard DOM layout: header, filter bar, card grid container.
 * @returns The card grid container element for re-rendering.
 */
function buildLayout(): HTMLElement {
  const app = document.getElementById("app")!;
  app.innerHTML = "";

  const dashboard = document.createElement("div");
  dashboard.className = "dashboard";

  // Header
  const header = document.createElement("div");
  header.className = "dashboard-header";

  const title = document.createElement("h1");
  title.className = "dashboard-title";
  title.textContent = "Chaos Dashboard";

  header.appendChild(title);
  dashboard.appendChild(header);

  // Filter bar
  const filterBar = document.createElement("div");
  filterBar.className = "filter-bar";

  /** Create a filter mode button. */
  const makeFilterBtn = (label: string, mode: CardFilter["mode"]): HTMLButtonElement => {
    const btn = document.createElement("button");
    btn.className = "filter-btn";
    btn.textContent = label;
    btn.addEventListener("click", () => {
      currentFilter.mode = mode;
      applyFilters();
    });
    return btn;
  };

  const allBtn = makeFilterBtn("All", "all");
  const staleBtn = makeFilterBtn("Stale only", "stale");
  const noVerdictBtn = makeFilterBtn("No verdict", "no-verdict");

  filterBar.appendChild(allBtn);
  filterBar.appendChild(staleBtn);
  filterBar.appendChild(noVerdictBtn);

  // Category dropdown
  const catSelect = document.createElement("select");
  catSelect.className = "category-select";

  const allOption = document.createElement("option");
  allOption.value = "all";
  allOption.textContent = "All categories";
  catSelect.appendChild(allOption);

  catSelect.addEventListener("change", () => {
    currentFilter.category = catSelect.value;
    applyFilters();
  });

  filterBar.appendChild(catSelect);
  dashboard.appendChild(filterBar);

  // Search section
  const searchSection = createSearchSection();
  dashboard.appendChild(searchSection);
  setupSearch(searchSection);

  // Card grid container
  const cardGrid = document.createElement("div");
  cardGrid.id = "card-grid-container";
  dashboard.appendChild(cardGrid);

  app.appendChild(dashboard);

  // Store select ref for later population
  (dashboard as any)._catSelect = catSelect;
  (dashboard as any)._filterBtns = [allBtn, staleBtn, noVerdictBtn];

  return cardGrid;
}

/**
 * Populate the category dropdown from the inventory categories.
 */
function populateCategories(): void {
  if (!inventory) return;

  const app = document.getElementById("app")!;
  const dashboard = app.querySelector(".dashboard") as any;
  if (!dashboard?._catSelect) return;

  const catSelect: HTMLSelectElement = dashboard._catSelect;
  // Keep the "All categories" option, remove others
  while (catSelect.options.length > 1) {
    catSelect.remove(1);
  }

  for (const cat of Object.keys(inventory.categories).sort()) {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    catSelect.appendChild(opt);
  }
}

/**
 * Apply current filters and re-render the card grid.
 */
function applyFilters(): void {
  if (!inventory) return;

  const app = document.getElementById("app")!;
  const dashboard = app.querySelector(".dashboard") as any;
  const container = document.getElementById("card-grid-container");

  // Update active button state
  if (dashboard?._filterBtns) {
    const btns: HTMLButtonElement[] = dashboard._filterBtns;
    for (const btn of btns) {
      if (btn.textContent === "All" && currentFilter.mode === "all") {
        btn.classList.add("active");
      } else if (btn.textContent === "Stale only" && currentFilter.mode === "stale") {
        btn.classList.add("active");
      } else if (btn.textContent === "No verdict" && currentFilter.mode === "no-verdict") {
        btn.classList.add("active");
      } else {
        btn.classList.remove("active");
      }
    }
  }

  if (container) {
    renderCards(container, inventory, verdicts, currentFilter, handleVerdict);
  }
}

/* Theme toggle */
function initTheme(): void {
  const saved = localStorage.getItem("theme");
  document.documentElement.classList.toggle("dark", saved !== "light");
  const btn = document.getElementById("theme-toggle");
  if (btn) btn.textContent = document.documentElement.classList.contains("dark") ? "☀️" : "🌙";
}

function toggleTheme(): void {
  document.documentElement.classList.toggle("dark");
  localStorage.setItem("theme", document.documentElement.classList.contains("dark") ? "dark" : "light");
  const btn = document.getElementById("theme-toggle");
  if (btn) btn.textContent = document.documentElement.classList.contains("dark") ? "☀️" : "🌙";
}

async function bootstrap(): Promise<void> {
  injectStyles();
  buildLayout();

  // Theme toggle
  const themeToggle = document.createElement("button");
  themeToggle.className = "theme-toggle";
  themeToggle.id = "theme-toggle";
  themeToggle.addEventListener("click", toggleTheme);
  document.getElementById("app")!.appendChild(themeToggle);

  initTheme();

  // Fetch inventory and verdicts in parallel
  const [inv, vq] = await Promise.all([fetchInventory(), fetchVerdicts()]);

  inventory = inv;
  verdicts = vq;

  populateCategories();

  // Default: "All" filter active
  const app = document.getElementById("app")!;
  const dashboard = app.querySelector(".dashboard") as any;
  if (dashboard?._filterBtns) {
    const btns: HTMLButtonElement[] = dashboard._filterBtns;
    if (btns[0]) btns[0].classList.add("active");
  }

  applyFilters();
}

// Start the application
bootstrap();