import type { Way } from "./options";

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
export interface Proposal { field: Field; quote: string; value?: string; at?: Span; by: "ai" | "rules"; stance?: Stance; /** It stands on a list of what a page shows: "my name, what I do, 3 photos". */ listed?: boolean }
/** What we know about words that did not arrive as text: which ones were spoken, and which ones two readers heard or read differently. */
export interface Source { spoken: Span[]; doubts: { at: Span; why: string }[] }
/** The AI's own view of what the client says about a point. Our code has a view too, and Confirmed needs both to agree. */
export type Stance = "wants" | "refuses" | "unsure";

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
  /** The question these words answer. "Me" says little without it. */
  asked?: string;
  /** Several answers were tapped under one question, so no quote is a "yes" to another. */
  list?: boolean;
  /** In a chat: the freelancer wrote the first words and the client said yes to them. */
  agreed?: boolean;
  /** From a voice note. Then our questions say "You said" and not "You wrote". */
  heard?: boolean;
  /** What the client said about this before, when a later message settled or changed it. */
  was?: string[];
}

/** What a client's reply did to the brief. */
export interface Change { id: string; kind: "settled" | "changed" | "new" | "dropped" | "reopened" | "open"; title: string; now: string; was?: string; asked?: string; /** Why an answer did not settle the question. */ why?: string }

export interface Rejected { field: Field; quote: string; why: string }
export interface Question { id: string; field: Field; text: string; because?: string; /** Which ready answers go with it on the client's page. */ way?: Way }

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
