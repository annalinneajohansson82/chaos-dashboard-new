/**
 * Search UI module for Chaos Dashboard v1.
 * Renders a search section with a Files/Sessions toggle above the card grid.
 * Provides debounced search, file-result click-to-copy, and expandable session rows.
 *
 * @module search
 */

import type { FileSearchResult, SessionSearchResult } from "./types.js";
import { searchFiles, searchSessions } from "./api.js";

/**
 * Create the search section DOM element.
 * Contains a search input, a Files/Sessions toggle, and a results container.
 *
 * @returns The search section div (class "search-section").
 */
export function createSearchSection(): HTMLElement {
  const section = document.createElement("div");
  section.className = "search-section";

  // Search input
  const input = document.createElement("input");
  input.className = "search-input";
  input.type = "text";
  input.placeholder = "Search files or sessions...";
  section.appendChild(input);

  // Toggle: Files | Sessions
  const toggle = document.createElement("div");
  toggle.className = "search-toggle";

  const filesBtn = document.createElement("button");
  filesBtn.className = "search-toggle-btn active";
  filesBtn.textContent = "Files";

  const sessionsBtn = document.createElement("button");
  sessionsBtn.className = "search-toggle-btn";
  sessionsBtn.textContent = "Sessions";

  toggle.appendChild(filesBtn);
  toggle.appendChild(sessionsBtn);
  section.appendChild(toggle);

  // Results container (empty initially)
  const results = document.createElement("div");
  results.className = "search-results";
  section.appendChild(results);

  return section;
}

/**
 * Render file search results into a container.
 * Each row shows the file path (truncated) and a match-type badge.
 * Clicking a row copies the file path to the clipboard with a brief visual flash.
 *
 * @param container — The DOM element to render results into.
 * @param results   — Array of file search results from the API.
 */
export function renderFileResults(
  container: HTMLElement,
  results: FileSearchResult[]
): void {
  container.innerHTML = "";

  for (const result of results) {
    const row = document.createElement("div");
    row.className = "search-result-row";

    // File path
    const pathEl = document.createElement("span");
    pathEl.className = "search-result-path";
    pathEl.textContent = result.path;
    row.appendChild(pathEl);

    // Match type badge
    const badge = document.createElement("span");
    badge.className = "search-result-badge";
    badge.textContent = result.match_type;
    row.appendChild(badge);

    // Click-to-copy with visual flash
    row.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(result.path);
        row.classList.add("copied");
        setTimeout(() => row.classList.remove("copied"), 500);
      } catch {
        // Clipboard API may be unavailable (e.g. non-HTTPS); silently ignore.
      }
    });

    container.appendChild(row);
  }
}

/** Format a Unix timestamp (seconds) as YYYY-MM-DD. */
function formatDate(ts: number): string {
  const d = new Date(ts * 1000);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Render session search results into a container.
 * Each row is expandable — clicking toggles full content visibility (up to 300 chars).
 *
 * @param container — The DOM element to render results into.
 * @param results   — Array of session search results from the API.
 */
export function renderSessionResults(
  container: HTMLElement,
  results: SessionSearchResult[]
): void {
  container.innerHTML = "";

  for (const result of results) {
    const row = document.createElement("div");
    row.className = "search-result-row session-result";

    // Session title (or "Untitled")
    const titleEl = document.createElement("span");
    titleEl.className = "session-title";
    titleEl.textContent = result.session_title ?? "Untitled";
    row.appendChild(titleEl);

    // Date (YYYY-MM-DD)
    const dateEl = document.createElement("span");
    dateEl.className = "session-date";
    dateEl.textContent = formatDate(result.session_started_at);
    row.appendChild(dateEl);

    // Content snippet (first 150 chars)
    const snippetEl = document.createElement("span");
    snippetEl.className = "session-snippet";
    snippetEl.textContent = result.content.slice(0, 150);
    row.appendChild(snippetEl);

    // message_id badge
    const badge = document.createElement("span");
    badge.className = "search-result-badge";
    badge.textContent = String(result.message_id);
    row.appendChild(badge);

    // Expanded content (hidden by default)
    const fullEl = document.createElement("div");
    fullEl.className = "session-content-full";
    fullEl.textContent = result.content.slice(0, 300);
    row.appendChild(fullEl);

    // Toggle expansion on click
    row.addEventListener("click", () => {
      row.classList.toggle("expanded");
    });

    container.appendChild(row);
  }
}

/**
 * Wire up the search section: toggle buttons, debounced input, API calls.
 *
 * @param searchSection — The search section root element (from createSearchSection).
 */
export function setupSearch(searchSection: HTMLElement): void {
  const input = searchSection.querySelector(".search-input") as HTMLInputElement;
  const toggle = searchSection.querySelector(".search-toggle")!;
  const filesBtn = toggle.children[0] as HTMLButtonElement;
  const sessionsBtn = toggle.children[1] as HTMLButtonElement;
  const resultsContainer = searchSection.querySelector(
    ".search-results"
  ) as HTMLElement;

  let mode: "files" | "sessions" = "files";
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  /** Clear results and any pending timer. */
  function clearResults(): void {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    resultsContainer.innerHTML = "";
  }

  // Toggle button handlers
  filesBtn.addEventListener("click", () => {
    mode = "files";
    filesBtn.classList.add("active");
    sessionsBtn.classList.remove("active");
    input.placeholder = "Search files or sessions...";
    clearResults();
    input.value = "";
  });

  sessionsBtn.addEventListener("click", () => {
    mode = "sessions";
    sessionsBtn.classList.add("active");
    filesBtn.classList.remove("active");
    input.placeholder = "Search files or sessions...";
    clearResults();
    input.value = "";
  });

  // Debounced search on input
  input.addEventListener("input", () => {
    // Cancel any pending debounce
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
    }

    const query = input.value.trim();

    // Too short — clear results and bail
    if (query.length < 3) {
      resultsContainer.innerHTML = "";
      return;
    }

    // Show searching status
    resultsContainer.innerHTML =
      '<div class="search-status">Searching…</div>';

    debounceTimer = setTimeout(async () => {
      try {
        if (mode === "files") {
          const res = await searchFiles(query);
          renderFileResults(resultsContainer, res);
        } else {
          const res = await searchSessions(query);
          renderSessionResults(resultsContainer, res);
        }
      } catch {
        resultsContainer.innerHTML =
          '<div class="search-status">Search failed</div>';
      }
    }, 300);
  });
}
