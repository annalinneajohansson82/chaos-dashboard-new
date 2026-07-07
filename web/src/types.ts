/**
 * Shared TypeScript types for Chaos Dashboard v1 web client.
 * Mirrors the server-side types at server/src/types.ts.
 *
 * @module types
 */

/** Result of a file search (filename or content match). */
export interface FileSearchResult {
  /** Absolute path to the matching file. */
  path: string;
  /** Whether the match was on the filename or file contents. */
  match_type: "filename" | "content";
}

/** A message hit from session FTS5 search. */
export interface SessionSearchResult {
  /** The message row id. */
  message_id: number;
  /** The session UUID. */
  session_id: string;
  /** Message content, truncated to 300 characters. */
  content: string;
  /** Unix timestamp (seconds) of the message. */
  timestamp: number;
  /** Session title (may be null). */
  session_title: string | null;
  /** Unix timestamp (seconds) when the session started. */
  session_started_at: number;
}

/** Inventory snapshot from the ADHD digital entropy assistant. */
export interface InventorySnapshot {
  timestamp: string;
  categories: {
    [key: string]: {
      count: number;
      items: InventoryItem[];
      new?: InventoryItem[];
      removed?: string[];
    };
  };
  tombstones: string[];
  summary: { total_active: number; total_new_since_last: number; since: string };
}

/** A single item from the inventory (project, service, tool, etc). */
export interface InventoryItem {
  name: string;
  path: string;
  last_commit_ts?: number | null;
  last_commit_date?: string | null;
  age_days?: number | null;
  branch?: string;
  dirty?: boolean;
  has_remote?: boolean;
  state?: string;
  description?: string;
  source?: string;
}

/** Verdict entry from the queue. */
export interface VerdictEntry {
  id: string;
  category: string;
  item_name: string;
  verdict: "keep" | "kill" | "pause" | "other";
  date: string;
  re_verdict_date: string | null;
  note: string | null;
}

/** Verdict queue response. */
export interface VerdictQueue {
  queue: VerdictEntry[];
}
