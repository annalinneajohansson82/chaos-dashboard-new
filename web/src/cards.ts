/**
 * Status card rendering for Chaos Dashboard v1.
 * Builds the card grid from inventory data and verdict queue.
 * All DOM is created programmatically (no innerHTML for card content).
 *
 * @module cards
 */

import type {
  InventorySnapshot,
  InventoryItem,
  VerdictQueue,
  VerdictEntry,
} from "./types.js";

/** Staleness classification for inventory items. */
export type StalenessLevel = "fresh" | "stale" | "critical" | "unknown";

/** Filter configuration for the card grid. */
export type CardFilter = {
  mode: "all" | "stale" | "no-verdict";
  category: string;
};

/**
 * Compute staleness level from an age in days.
 * @param ageDays — Number of days since last change, or null/undefined if unknown.
 * @returns Staleness classification: fresh (<14d), stale (14-30d), critical (>30d), or unknown.
 */
export function computeStaleness(
  ageDays: number | null | undefined
): StalenessLevel {
  if (ageDays === null || ageDays === undefined) return "unknown";
  if (ageDays > 30) return "critical";
  if (ageDays > 14) return "stale";
  return "fresh";
}

/**
 * Find a matching verdict for an inventory item by id pattern "{category}:{itemName}".
 * @param verdicts — The verdict queue to search.
 * @param category — Category name (e.g. "projects").
 * @param itemName — Item name within the category.
 * @returns The matching verdict entry, or undefined if none found.
 */
export function getVerdictForItem(
  verdicts: VerdictQueue,
  category: string,
  itemName: string
): VerdictEntry | undefined {
  const id = `${category}:${itemName}`;
  return verdicts.queue.find((v) => v.id === id);
}

/**
 * Create a single status card element for an inventory item.
 * @param item — The inventory item to render.
 * @param category — The category this item belongs to.
 * @param verdict — Matching verdict entry, or undefined if none exists.
 * @returns The card DOM element.
 */
export function createCard(
  item: InventoryItem,
  category: string,
  verdict: VerdictEntry | undefined
): HTMLElement {
  const card = document.createElement("div");
  card.className = "card";

  // --- Top row: name + branch ---
  const topRow = document.createElement("div");
  topRow.style.display = "flex";
  topRow.style.alignItems = "center";
  topRow.style.gap = "var(--space-8)";
  topRow.style.marginBottom = "var(--space-4)";

  const nameSpan = document.createElement("span");
  nameSpan.className = "card-name";
  nameSpan.textContent = item.name;

  topRow.appendChild(nameSpan);

  if (item.branch) {
    const branchSpan = document.createElement("span");
    branchSpan.className = "card-branch";
    branchSpan.textContent = item.branch;
    topRow.appendChild(branchSpan);
  }

  card.appendChild(topRow);

  // --- Dirty indicator ---
  if (item.dirty) {
    const dirtyDot = document.createElement("span");
    dirtyDot.className = "dot dot-dirty";
    dirtyDot.style.marginRight = "var(--space-4)";
    dirtyDot.title = "Uncommitted changes";
    // Insert after the name in the top row
    topRow.appendChild(dirtyDot);
  }

  // --- Age ---
  const ageRow = document.createElement("div");
  ageRow.style.display = "flex";
  ageRow.style.alignItems = "center";
  ageRow.style.gap = "var(--space-8)";
  ageRow.style.marginBottom = "var(--space-4)";

  const ageLabel = document.createElement("span");
  ageLabel.style.fontSize = "0.75rem";
  ageLabel.style.color = "var(--muted)";
  ageLabel.textContent = "Age:";

  const ageValue = document.createElement("span");
  ageValue.style.fontSize = "0.85rem";
  ageValue.style.fontFamily = "var(--font-mono)";

  const staleness = computeStaleness(item.age_days);

  if (item.age_days !== null && item.age_days !== undefined) {
    ageValue.textContent = `${item.age_days}d`;
  } else {
    ageValue.textContent = "—";
  }

  ageValue.classList.add(`age-${staleness}`);
  ageRow.appendChild(ageLabel);
  ageRow.appendChild(ageValue);

  card.appendChild(ageRow);

  // --- Verdict badge ---
  if (verdict) {
    const badge = document.createElement("span");
    badge.className = `badge badge-${verdict.verdict}`;
    badge.textContent = verdict.verdict;
    badge.style.marginRight = "var(--space-4)";
    badge.style.marginBottom = "var(--space-4)";
    badge.style.display = "inline-block";

    if (verdict.re_verdict_date) {
      badge.title = `Re-verdict: ${verdict.re_verdict_date}`;
    }
    if (verdict.note) {
      badge.title = badge.title
        ? `${badge.title} — ${verdict.note}`
        : verdict.note;
    }

    card.appendChild(badge);
  } else {
    const pending = document.createElement("span");
    pending.className = "badge-pending";
    pending.textContent = "pending";
    pending.style.marginBottom = "var(--space-4)";
    pending.style.display = "inline-block";
    card.appendChild(pending);
  }

  // --- Bottom row: path ---
  const pathRow = document.createElement("div");
  const pathSpan = document.createElement("span");
  pathSpan.className = "card-path";
  pathSpan.textContent = item.path;
  pathSpan.title = item.path;
  pathRow.appendChild(pathSpan);
  card.appendChild(pathRow);

  return card;
}

/**
 * Render the full card grid into a container element, applying the current filter.
 * @param container — The DOM element to render cards into.
 * @param inventory — The inventory snapshot to render.
 * @param verdicts — The verdict queue for badge lookups.
 * @param filter — Active filter configuration.
 */
export function renderCards(
  container: HTMLElement,
  inventory: InventorySnapshot,
  verdicts: VerdictQueue,
  filter: CardFilter
): void {
  container.innerHTML = "";

  const grid = document.createElement("div");
  grid.className = "card-grid";

  let hasAny = false;

  for (const [category, catData] of Object.entries(inventory.categories)) {
    // Skip if a specific category is selected and this isn't it
    if (filter.category !== "all" && filter.category !== category) continue;

    for (const item of catData.items) {
      const verdict = getVerdictForItem(verdicts, category, item.name);

      // Apply mode filter
      if (filter.mode === "stale") {
        const age = item.age_days;
        if (age === null || age === undefined || age <= 14) continue;
      }
      if (filter.mode === "no-verdict") {
        if (verdict) continue;
      }

      hasAny = true;
      const card = createCard(item, category, verdict);
      grid.appendChild(card);
    }
  }

  if (!hasAny) {
    const empty = document.createElement("p");
    empty.style.color = "var(--muted)";
    empty.style.fontStyle = "italic";
    empty.style.padding = "var(--space-16)";
    empty.textContent = "No items match the current filter.";
    grid.appendChild(empty);
  }

  container.appendChild(grid);
}
