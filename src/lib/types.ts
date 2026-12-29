export const DECISIONS = [
  "pages", "functions", "content", "deadline", "done",
  "payments", "look", "audience", "platform", "budget",
  "hosting", "aftercare",
] as const;
export type Decision = (typeof DECISIONS)[number];
export type Field = Decision | "project";
export type Label = "confirmed" | "unclear" | "missing";
/** What is being asked for. The 12 decisions are written for sites and apps. */
export type Kind = "site" | "app" | "other";

/** Character positions in the original message. */
export interface Span { start: number; end: number }

/** Something the AI or the keyword rules think the client said. It has no label yet. */
export interface Proposal { field: Field; quote: string; value?: string; at?: Span; by: "ai" | "rules" }

export interface Point {
  id: string;
  field: Field;
  title: string;
  label: Label;
  spans: Span[];
  /** Exact words from the message. Empty when the label is missing. */
  quotes: string[];
  why: string;
  /** The client said they do not want this. */
  excluded?: boolean;
  by: "ai" | "rules" | "gap";
}

export interface Rejected { field: Field; quote: string; why: string }
export interface Question { id: string; field: Field; text: string; because?: string }

export interface Review {
  kind: Kind;
  /** "ai" when the AI read the message, "rules" when only keyword rules did. */
  engine: "ai" | "rules";
  notice?: string;
  points: Point[];
  questions: Question[];
  /** How many points the AI suggested, and what the check refused to show as a fact. */
  suggested: number;
  /** Everything the AI said, word for word, so anyone can compare it with the result. */
  raw?: { field: Field; quote: string; value?: string }[];
  rejected: Rejected[];
  downgraded: number;
}
