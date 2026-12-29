import type { Asked } from "./answers";
import { type Ask, draftBrief, draftChecklist, draftQuestions, type Item, type Line } from "./brief";
import { clientOnly, readChat } from "./chat";
import type { Lang } from "./questions";
import { followUp } from "./reply";
import { questionsFor, writesHindi } from "./review";
import type { Change, Proposal, Review, Span } from "./types";

/** Everything on screen. It is saved in this browser only and never sent anywhere. */
export interface Draft {
  v: 2;
  /** The whole conversation: the first message, or a chat, and every reply after it. */
  text: string;
  /** The same text with only the client's words left. In a chat the other person's lines are blank. */
  words: string;
  client?: string;
  review: Review; lines: Line[]; items: Item[]; asks: Ask[]; lang: Lang;
  replies: Span[]; changes: Change[];
  /** The brief before the last reply, for Undo. */
  before?: Draft;
}

const KEY = "briefready-draft";

export function newDraft(text: string, review: Review, client?: string): Draft {
  const chat = client ? readChat(text) : null, words = chat && client ? clientOnly(text, chat, client) : text;
  return { v: 2, text, words, client: chat ? client : undefined, review, lines: draftBrief(review), items: draftChecklist(review), asks: draftQuestions(review), lang: writesHindi(words) ? "hi" : "en", replies: [], changes: [] };
}

/** The questions that were sent, in the order they were sent, with the point each one is about. */
export function askedIn(d: Draft): Asked[] {
  return d.asks.filter((a) => a.on && a.text.trim()).map((a) => {
    const open = d.review.points.filter((p) => p.field === a.field && p.label !== "confirmed");
    const about = open.find((p) => p.label === "unclear" && p.quotes.join("”, “") === a.because);
    return { field: a.id.startsWith("new-") ? "project" : a.field, text: a.text.replace(/\s+/g, " ").trim(), title: (about ?? open.find((p) => p.label === "missing"))?.title, about, custom: a.id.startsWith("new-") };
  });
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Bring a reply into the brief. What the person typed or ticked stays, unless the client has now answered it. */
export function applyReply(d: Draft, reply: string, ai: Proposal[] | null, client = d.client): Draft {
  const u = followUp({ text: d.text, words: d.words, kind: d.review.kind, points: d.review.points }, reply, askedIn(d), ai, client);
  const review: Review = {
    ...d.review, kind: u.kind, points: u.points, questions: questionsFor(u.points, u.words, u.kind, d.lang),
    // What the AI said about the reply joins what it said about the first message.
    raw: [...(d.review.raw ?? []), ...(ai ?? []).map(({ field, quote, value }) => ({ field, quote, value }))], suggested: d.review.suggested + (ai?.length ?? 0),
    rejected: [...d.review.rejected, ...u.rejected], downgraded: d.review.downgraded + u.downgraded,
  };
  const fresh = draftBrief(review), edited = d.lines.filter((l) => l.field === "extra" || l.text !== l.start.text || l.note);
  const kept = fresh.map((l) => edited.find((e) => e.id === l.id) ?? l);
  // A line you filled in yourself, and the client has now answered: your words move to a line of their own.
  const yours = edited.filter((e) => !fresh.some((l) => l.id === e.id) && e.text.trim() && !fresh.some((l) => l.field === e.field && l.from === "client" && l.text.toLowerCase().includes(e.text.trim().toLowerCase())))
    .map((e): Line => (e.field === "extra" ? e : { ...e, field: "extra", title: `${e.title}, your note`, from: "you", start: { text: "", from: "you" }, asked: undefined, was: undefined }));
  const items = draftChecklist(review).map((i) => { const old = d.items.find((o) => (o.quote && o.quote === i.quote && same(o.text, i.text)) || same(o.text, i.text)); return old ? { ...i, done: old.done && i.from !== "open" } : i; });
  const mine = d.items.filter((i) => i.start === "you" && i.text.trim() && !items.some((x) => same(x.text, i.text)));
  const { before: _, ...now } = d;
  return {
    ...now, text: u.text, words: u.words, review, lines: [...kept, ...yours], items: [...items, ...mine.map((i) => ({ ...i, id: `m-${i.id}` }))].map((i, n) => ({ ...i, id: i.id.startsWith("i") ? `i${n}` : i.id })),
    asks: draftQuestions(review), replies: [...d.replies, { start: u.start, end: u.text.length }], changes: u.changes, before: now,
  };
}

/** The same questions in the other language. A question that was edited stays as it is. */
export function inLanguage(d: Draft, lang: Lang): Draft {
  const texts = (l: Lang) => new Map(questionsFor(d.review.points, d.words, d.review.kind, l).map((q) => [q.id, q.text]));
  const from = texts(d.lang), to = texts(lang);
  return { ...d, lang, asks: d.asks.map((a) => (from.get(a.id) === a.text && to.has(a.id) ? { ...a, text: to.get(a.id)! } : a)) };
}

export function loadDraft(): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const ok = (d?.v === 1 || d?.v === 2) && typeof d.text === "string" && Array.isArray(d.review?.points) && [d.lines, d.items, d.asks].every(Array.isArray);
    return ok ? { words: d.text, lang: "en", replies: [], changes: [], ...d, v: 2 } : null;
  } catch { return null; }
}
/** False when the browser refuses to save, for example in a private window. */
export function saveDraft(d: Draft | null): boolean {
  try {
    if (d) localStorage.setItem(KEY, JSON.stringify(d)); else localStorage.removeItem(KEY);
    return true;
  } catch { return false; }
}
