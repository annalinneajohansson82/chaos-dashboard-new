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

/** Verdict payload without server-assigned date. */
type VerdictPayload = Omit<VerdictEntry, "date">;

/**
 * Build a verdict button row and append it to the card.
 * Handles selected/dimmed states, Other input toggle, and Pause immediate fire.
 * @param card — The card DOM element to append the row to.
 * @param category — Category name for building the verdict id.
 * @param itemName — Item name for building the verdict id.
 * @param existingVerdict — Current verdict for this item, or undefined.
 * @param onVerdict — Callback to fire when a verdict is submitted.
 * @returns The verdict row element.
 */
function buildVerdictRow(
  card: HTMLElement,
  category: string,
  itemName: string,
  existingVerdict: VerdictEntry | undefined,
  onVerdict: (verdict: VerdictPayload) => void
): HTMLElement {
  const verdictId = `${category}:${itemName}`;

  const row = document.createElement("div");
  row.className = "verdict-row";

  /** Create a verdict button. */
  const makeBtn = (
    label: string,
    verdict: VerdictEntry["verdict"]
  ): HTMLButtonElement => {
    const btn = document.createElement("button");
    btn.className = `verdict-btn verdict-${verdict}`;
    btn.textContent = label;

    // Selected state
    if (existingVerdict?.verdict === verdict) {
      btn.classList.add("selected");
    } else if (existingVerdict) {
      btn.classList.add("dimmed");
    }

    // Click handler
    if (verdict === "other") {
      btn.addEventListener("click", () => {
        replaceWithOtherInput(row, verdictId, category, itemName, onVerdict);
      });
    } else if (verdict === "pause") {
      btn.addEventListener("click", () => {
        onVerdict({
          id: verdictId,
          category,
          item_name: itemName,
          verdict: "pause",
          re_verdict_date: null,
          note: null,
        });
      });
    } else {
      btn.addEventListener("click", () => {
        onVerdict({
          id: verdictId,
          category,
          item_name: itemName,
          verdict,
          re_verdict_date: null,
          note: null,
        });
      });
    }

    return btn;
  };

  row.appendChild(makeBtn("Keep", "keep"));
  row.appendChild(makeBtn("Kill", "kill"));
  row.appendChild(makeBtn("Pause", "pause"));
  row.appendChild(makeBtn("Other", "other"));

  card.appendChild(row);
  return row;
}

/**
 * Replace the verdict button row with an inline text input + submit for "Other".
 * Escape cancels and restores the original button row.
 */
function replaceWithOtherInput(
  row: HTMLElement,
  verdictId: string,
  category: string,
  itemName: string,
  onVerdict: (verdict: VerdictPayload) => void
): void {
  // Save the original buttons HTML for restoration
  const originalChildren = Array.from(row.children);
  row.innerHTML = "";

  const input = document.createElement("input");
  input.type = "text";
  input.className = "verdict-other-input";
  input.placeholder = "Reason for other…";

  const submitBtn = document.createElement("button");
  submitBtn.className = "verdict-submit";
  submitBtn.textContent = "→";

  const cancel = () => {
    row.innerHTML = "";
    for (const child of originalChildren) {
      row.appendChild(child);
    }
  };

  const submit = () => {
    onVerdict({
      id: verdictId,
      category,
      item_name: itemName,
      verdict: "other",
      re_verdict_date: null,
      note: input.value.trim() || null,
    });
  };

  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      cancel();
    } else if (e.key === "Enter") {
      submit();
    }
  });

  submitBtn.addEventListener("click", submit);

  row.appendChild(input);
  row.appendChild(submitBtn);

  // Auto-focus the input
  requestAnimationFrame(() => input.focus());
}

/**
 * Create a single status card element for an inventory item.
 * @param item — The inventory item to render.
 * @param category — The category this item belongs to.
 * @param verdict — Matching verdict entry, or undefined if none exists.
 * @param onVerdict — Callback invoked when a verdict button is clicked.
 * @returns The card DOM element.
 */
export function createCard(
  item: InventoryItem,
  category: string,
  verdict: VerdictEntry | undefined,
  onVerdict: (verdict: VerdictPayload) => void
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

  // --- Verdict button row ---
  buildVerdictRow(card, category, item.name, verdict, onVerdict);

  return card;
}

/**
 * Render the full card grid into a container element, applying the current filter.
 * @param container — The DOM element to render cards into.
 * @param inventory — The inventory snapshot to render.
 * @param verdicts — The verdict queue for badge lookups.
 * @param filter — Active filter configuration.
 * @param onVerdict — Callback invoked when a verdict button is clicked.
 */
export function renderCards(
  container: HTMLElement,
  inventory: InventorySnapshot,
  verdicts: VerdictQueue,
  filter: CardFilter,
  onVerdict: (verdict: VerdictPayload) => void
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
      const card = createCard(item, category, verdict, onVerdict);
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