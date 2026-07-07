/**
 * Types for Chaos Dashboard server.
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

/** A single verdict entry in the verdict queue. */
export interface VerdictEntry {
  /** Unique identifier, e.g. "projects:my-repo" or "dotfile:.bashrc". */
  id: string;
  /** Category bucket (projects, dotfiles, services, etc.). */
  category: string;
  /** Human-readable name of the item being evaluated. */
  item_name: string;
  /** Verdict decision. */
  verdict: "keep" | "kill" | "pause" | "other";
  /** ISO timestamp when this verdict was recorded. */
  date: string;
  /** ISO timestamp for re-evaluation (required for "pause" verdicts). */
  re_verdict_date: string | null;
  /** Free-text note (required or suggested for "other" verdicts). */
  note: string | null;
}

/** The verdict queue file's top-level shape. */
export interface VerdictQueue {
  /** Ordered list of verdict entries. */
  queue: VerdictEntry[];
}
