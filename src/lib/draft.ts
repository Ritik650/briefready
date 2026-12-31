import type { Asked } from "./answers";
import { type Ask, draftBrief, draftChecklist, draftQuestions, type Item, type Line } from "./brief";
import { clientOnly, readChat } from "./chat";
import { casesOf } from "./claim";
import { titleOf } from "./decisions";
import type { Lang } from "./questions";
import { type Later, sortOut } from "./later";
import { type Answers, layOut, type Link, type Sent } from "./link";
import type { Event } from "./history";
import { holds, isField, type Pact, type Verdict } from "./agree";
import { testIn } from "./finish";
import type { Media } from "./media";
import { followUp, type Updated } from "./reply";
import { questionsFor, writesHindi } from "./review";
import { type TwoWays, twoWays } from "./twoways";
import type { Change, Proposal, Review, Source, Span } from "./types";
import { dayFrom } from "./when";

/** Everything on screen. It is saved in this browser only and never sent anywhere. */
export interface Draft {
  v: 2;
  /** Which brief this is, and when it was last changed. One browser can hold several. */
  id?: string; at?: number;
  /** The whole conversation: the first message, or a chat, and every reply after it. */
  text: string;
  /** The same text with only the client's words left. In a chat the other person's lines are blank. */
  words: string;
  client?: string;
  review: Review; lines: Line[]; items: Item[]; asks: Ask[]; lang: Lang;
  replies: Span[]; changes: Change[];
  /** The links that were made for the client, newest first, so their answers find the right questions. */
  links?: Link[];
  /** Voice notes and pictures that parts of the conversation came from. The files are kept in this browser, next to the draft. */
  media?: Media[];
  /** Briefs and prices that were sent to the client for a yes, newest first. */
  pacts?: Pact[];
  /** The client said yes to exactly this text, on this day. With a name and a code when they said it themselves, on the link. */
  agreed?: { on: string; text: string; by?: string; code?: string };
  /** The client checked the finished work point by point, and everything works. */
  finished?: { on: string; by: string; code: string };
  /** What happened when. It is worked out from the steps themselves. */
  log?: Event[];
  /** The brief before the last reply, for Undo. */
  before?: Draft;
}

export const DRAFT_KEY = "briefready-draft";

/** What arrived as sound or as a picture, for the check and for the brief. */
export interface Arrived { media: Media[]; from?: Source }
const withMedia = (d: Draft, a?: Arrived): Draft => (a?.media.length ? { ...d, media: [...(d.media ?? []), ...a.media] } : d);

export function newDraft(text: string, review: Review, client?: string, arrived?: Arrived): Draft {
  const chat = client ? readChat(text) : null, words = chat && client ? clientOnly(text, chat, client) : text;
  return withMedia({ v: 2, text, words, client: chat ? client : undefined, review, lines: draftBrief(review), items: draftChecklist(review), asks: draftQuestions(review), lang: writesHindi(words) ? "hi" : "en", replies: [], changes: [] }, arrived);
}

/** The questions that were sent, in the order they were sent, with the point each one is about. */
export function askedIn(d: Draft, sent: Pick<Sent, "id" | "field" | "text" | "because">[] = d.asks.filter((a) => a.on && a.text.trim())): Asked[] {
  return sent.map((a) => {
    const text = a.text.replace(/\s+/g, " ").trim(), here = d.review.points.filter((p) => p.field === a.field), open = here.filter((p) => p.label !== "confirmed");
    // The same question was answered before: "maybe a blog later" and "Now". Then it is still about the blog.
    const done = here.find((p) => p.asked === text), first = done && !done.list && done.quotes.length > 1 && done.quotes.slice(0, -1).join("”, “") === a.because;
    const about = open.find((p) => p.label === "unclear" && p.quotes.join("”, “") === a.because) ?? (first ? { ...done, excluded: undefined, quotes: done.quotes.slice(0, -1), spans: done.spans.slice(0, -1), title: titleOf(done.field, d.review.kind) } : undefined);
    return { field: a.id.startsWith("new-") ? "project" : a.field, text, title: (about ?? open.find((p) => p.label === "missing") ?? (done?.excluded ? undefined : done))?.title, about, custom: a.id.startsWith("new-") };
  });
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Bring a reply into the brief. What the person typed or ticked stays, unless the client has now answered it. */
export function applyReply(d: Draft, reply: string, ai: Proposal[] | null, client = d.client, arrived?: Arrived): Draft {
  return withMedia(take(d, followUp({ text: d.text, words: d.words, kind: d.review.kind, points: d.review.points }, reply, askedIn(d), ai, client, undefined, false, arrived?.from), ai), arrived);
}

/** The client answered on the link. Every answer goes to the question it was given under, so nothing has to be guessed. */
export function applyAnswers(d: Draft, link: Link, a: Answers, ai: Proposal[] | null): Draft {
  return answered(d, link, a, ai).next;
}
/** The link was answered again after the yes. Like every later message, the answers are compared with the brief first. */
export function checkAnswers(d: Draft, link: Link, a: Answers, ai: Proposal[] | null): Later {
  const { u, next } = answered(d, link, a, ai, true);
  return { ...sortOut(u), next };
}
function answered(d: Draft, link: Link, a: Answers, ai: Proposal[] | null, afterYes = false): { u: Updated; next: Draft } {
  const laid = layOut(link.asks, a.list, a.also, link.lang);
  const u = followUp({ text: d.text, words: d.words, kind: d.review.kind, points: d.review.points }, laid.text, askedIn(d, link.asks), ai, undefined, laid, afterYes);
  return { u, next: { ...take(d, u, ai), links: (d.links ?? []).map((l) => (l.id === link.id ? { ...l, got: laid.text, in: a.in } : l)) } };
}
/** A changed line on the brief page is an answer to "is this right?", so it takes the same way as any answer. */
export function changesIn(p: Pact, v: Verdict): { link: Link; a: Answers } {
  const asks = p.rows.map((r, n): Sent => ({ id: isField(r.field) ? `y-${n}` : `new-y${n}`, field: isField(r.field) ? r.field : "project", way: "text", text: `Is this right? ${r.title ? `${r.title}: ` : ""}“${r.text}”` }));
  return { link: { id: p.id, lang: p.lang, asks }, a: { id: p.id, list: p.rows.map((_, n) => ({ taps: [], own: v.changes.find((c) => c.n === n)?.text ?? "" })), also: v.also } };
}
/** The client's yes from the brief page. Null when it does not fit the text that was sent. */
export function takeYes(d: Draft, p: Pact, v: Verdict): Draft | null {
  if (!holds(p, v)) return null;
  const pacts = (d.pacts ?? []).map((x) => (x.id === p.id ? { ...x, got: v.code, next: undefined } : x)), agreed = { on: v.on, text: p.text, by: v.by, code: v.code };
  if (!p.next) return { ...d, pacts, agreed };
  return { ...p.next, id: d.id, log: d.log, before: undefined, changes: [], lines: p.next.lines.map((l) => (l.id === `extra-${p.id}` ? { ...l, note: `${v.by} said yes on ${v.on}, check code ${v.code}` } : l)), links: d.links, pacts, agreed };
}
/** The client checked the finished work. What still misses something is open again, and the rest is done. */
export function takeCheck(d: Draft, p: Pact, v: Verdict): Draft | null {
  const clean = !v.changes.length && !v.also;
  if (clean && !holds(p, v)) return null;
  const rowOf = (text: string) => p.rows.findIndex((r) => r.text === text.replace(/\s+/g, " ").trim()), missing = (n: number) => v.changes.find((c) => c.n === n)?.text;
  return {
    ...d, pacts: (d.pacts ?? []).map((x) => (x.id === p.id ? { ...x, got: v.code || JSON.stringify([v.yes, v.changes, v.also]) } : x)), finished: clean ? { on: v.on, by: v.by, code: v.code } : undefined,
    items: d.items.map((i) => { const n = i.from === "open" ? -1 : rowOf(i.text); return n < 0 ? i : { ...i, done: !missing(n), lacks: missing(n) }; }),
  };
}
/** What the client typed on the link, for the AI. Ready answers and days from the calendar have one meaning, so they are not sent. */
export function typedIn(link: Link, a: Answers): string {
  return [...a.list.map((x, n) => (x.own.trim() && !(link.asks[n]?.way === "date" && dayFrom(x.own.trim())) ? `${n + 1}. ${x.own.trim()}` : "")), a.also.trim()].filter(Boolean).join("\n");
}

/** A message after the yes. It is compared with the brief first. Nothing changes until the person says so. */
export function checkLater(d: Draft, message: string, ai: Proposal[] | null, client = d.client, arrived?: Arrived): Later {
  const u = followUp({ text: d.text, words: d.words, kind: d.review.kind, points: d.review.points }, message, [], ai, client, undefined, true, arrived?.from);
  const sorted = sortOut(u);
  // "We agreed on UPI" is no new wish when the brief really says it.
  const cases = casesOf(d, message, sorted.rows, sorted.unread), right = (id: string) => cases.some((c) => c.row === id && c.agreed), rows = sorted.rows.map((r) => (right(r.id) ? { ...r, kind: "agreed" as const } : r));
  return { ...sorted, rows, unread: sorted.unread.filter((u) => !cases.some((c) => !c.row && c.agreed && u.includes(c.what))), cases, next: withMedia(take(d, u, ai), arrived) };
}

function take(d: Draft, u: Updated, ai: Proposal[] | null): Draft {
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
  const items = draftChecklist(review).map((i) => { const old = d.items.find((o) => (o.quote && o.quote === i.quote && same(o.text, i.text)) || same(o.text, i.text)); return old ? { ...i, done: old.done && i.from !== "open", ...(old.test === undefined ? {} : { test: old.test }) } : i; });
  const mine = d.items.filter((i) => i.start === "you" && i.text.trim() && !items.some((x) => same(x.text, i.text)));
  const { before: _, ...now } = d;
  return {
    ...now, text: u.text, words: u.words, review, lines: [...kept, ...yours], items: [...items, ...mine.map((i) => ({ ...i, id: `m-${i.id}` }))].map((i, n) => ({ ...i, id: i.id.startsWith("i") ? `i${n}` : i.id })),
    asks: draftQuestions(review), replies: [...d.replies, { start: u.start, end: u.text.length }], changes: u.changes, before: now,
  };
}

/** Ask which of the two ways it is. The question comes first in the list, or the one that asks for it already is ticked. */
export function askWhich(d: Draft, t: TwoWays): Draft {
  if (t.covered && d.asks.some((a) => a.id === t.covered)) return { ...d, asks: d.asks.map((a) => (a.id === t.covered ? { ...a, on: true } : a)) };
  return { ...d, asks: [{ id: t.id, field: t.field, text: t.text, on: true, because: t.quote }, ...d.asks.filter((a) => a.id !== t.id)] };
}

/** The same questions in the other language. A question that was edited stays as it is. */
export function inLanguage(d: Draft, lang: Lang): Draft {
  const texts = (l: Lang) => new Map([...questionsFor(d.review.points, d.words, d.review.kind, l), ...twoWays(d.review.points, d.words, l)].map((q) => [q.id, q.text]));
  const from = texts(d.lang), to = texts(lang);
  return { ...d, lang, items: d.items.map((i) => (i.test ? { ...i, test: testIn(i.test, lang) } : i)), asks: d.asks.map((a) => (from.get(a.id) === a.text && to.has(a.id) ? { ...a, text: to.get(a.id)! } : a)) };
}

export const loadDraft = () => readDraft(DRAFT_KEY);
export function readDraft(key: string): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(key) ?? "null");
    const ok = (d?.v === 1 || d?.v === 2) && typeof d.text === "string" && Array.isArray(d.review?.points) && [d.lines, d.items, d.asks].every(Array.isArray);
    return ok ? { words: d.text, lang: "en", replies: [], changes: [], ...d, v: 2 } : null;
  } catch { return null; }
}
/** False when the browser refuses to save, for example in a private window. */
export function saveDraft(d: Draft | null, key = DRAFT_KEY): boolean {
  try {
    if (d) localStorage.setItem(key, JSON.stringify(d)); else localStorage.removeItem(key);
    return true;
  } catch { return false; }
}
