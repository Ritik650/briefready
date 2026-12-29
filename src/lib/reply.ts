import { answerPoint, type Asked, chatAnswers, splitAnswers } from "./answers";
import { type Chat, clientIn, clientOnly, readChat } from "./chat";
import { IMAGE_PART, TEXT_PART } from "./decisions";
import { gloss } from "./hindi";
import { CLASH, complete, review, valueOf } from "./review";
import { clauseOf, hideContacts, locate, overlaps, slice } from "./text";
import type { Change, Field, Kind, Point, Proposal, Question, Review } from "./types";
import { languageOf } from "./words";

/** Decisions with one answer. A newer answer replaces the older one. */
const ONE = new Set<Field>(["pages", "deadline", "budget", "hosting", "audience", "aftercare", "platform"]);
const COMMON = /^(?:need|want|with|that|this|have|will|would|like|please|also|maybe|later|online|should|only|some|site|website|page|pages|needed|wanted|option|system|button|section|feature|from|your|they|them|then|make|just|for|and|the|not|don|dont|yes|now|add|can|our|you|are|but)$/;
/** The words that say what a point is about: "blog" in "no blog for now". */
function keys(p: Point): Set<string> {
  const said = p.quotes.map((q) => (languageOf(q) === "hi" ? gloss(q).out : q)).join(" ").toLowerCase();
  return new Set((said.match(/[\p{L}\p{M}]{3,}/gu) ?? []).map((w) => w.replace(/s$/, "")).filter((w) => !COMMON.test(w)));
}
const alike = (a: Point, b: Point) => { const k = keys(b); return [...keys(a)].some((w) => k.has(w)); };
const words = (p: Point[]) => p.flatMap((x) => x.quotes);
const half = (p: Point) => { const s = p.quotes.join(" "); return p.asked ? p.title : TEXT_PART.test(s) ? (IMAGE_PART.test(s) ? "" : "Page text") : "Images"; };

const clauseAround = (text: string, p: Point) => slice(text, clauseOf(text, p.spans[0]));

/** Put one new point into the brief. The newest words win, and the old ones stay visible beside them. */
function settle(points: Point[], n: Point, text: string, changes: Change[], about?: Point, fresh = new Set<string>()): Point[] {
  const drop = (gone: Point[], kind: Change["kind"]) => {
    const was = words(gone).filter((w) => !n.quotes.includes(w)), now = { ...n, was: was.length ? was : undefined };
    const said = n.quotes.filter((q) => !(about?.quotes.includes(q))).join("”, “");
    changes.push({ id: n.id, kind, title: n.title, now: said, was: (was.length ? was : about?.quotes ?? []).join("”, “") || undefined, asked: n.asked });
    return [...points.filter((p) => !gone.includes(p)), now];
  };
  // Two lines of one reply never replace each other: "make it 6 pages, add an FAQ page".
  const same = points.filter((p) => p.field === n.field && !p.excluded && !fresh.has(p.id)), sure = same.filter((p) => p.label === "confirmed"), open = same.filter((p) => p.label === "unclear");
  if (about && points.includes(about) && n.label === "confirmed") return drop([about], n.excluded ? "dropped" : "settled");

  if (n.excluded) {
    if (points.some((p) => p.excluded && alike(p, n))) return points;
    const gone = points.filter((p) => !p.excluded && p.field !== "project" && p.field !== "deadline" && p.field !== "budget" && alike(p, n));
    return drop(n.asked && !n.agreed && !gone.length ? open : gone, gone.length ? "dropped" : "settled");
  }
  if (n.label === "unclear") {
    if (ONE.has(n.field) && sure.length) return valueOf(n.field, words(sure), text) === valueOf(n.field, n.quotes, text) ? points : drop(sure, "reopened");
    if (ONE.has(n.field) || n.asked) return [...points.filter((p) => !open.includes(p)), { ...n, was: words(open).length ? words(open) : undefined }];
    return points.some((p) => p.field === n.field && alike(p, n)) ? points : [...points, n];
  }
  if (ONE.has(n.field)) {
    const now = valueOf(n.field, n.quotes, text), before = sure.length ? valueOf(n.field, words(sure), text) : "";
    // "Add an FAQ page" comes on top of the pages that are already agreed.
    const agreed = points.filter((p) => p.field === n.field && !p.excluded && p.label === "confirmed");
    if (n.field === "pages" && !now && valueOf("pages", words(agreed), text) !== "" && /\b(?:add|also|extra|plus|another|more|bhi)\b/i.test(clauseAround(text, n))) return drop([], "new");
    // "5 pages" and then "Home, Menu, About…" belong together.
    if (n.field === "pages" && sure.length && (!now || !before || now === before)) return drop(open, "settled");
    if (sure.length) return now === before ? points : drop([...sure, ...open], "changed");
    return drop(open, "settled");
  }
  const back = points.filter((p) => p.excluded && alike(p, n)); // "no login" and then "add a login for staff"
  if (back.length) return drop(back, "changed");
  if (n.field === "content") {
    const mine = same.filter((p) => !half(p) || !half(n) || half(p) === half(n)), settled = mine.filter((p) => p.label === "confirmed");
    if (settled.some((p) => p.quotes.join() === n.quotes.join())) return points;
    return drop(mine, settled.length ? "changed" : "settled");
  }
  if (sure.some((p) => p.quotes.some((q) => n.quotes.some((m) => q.toLowerCase().includes(m.toLowerCase()))))) return points;
  const near = open.filter((p) => alike(p, n));
  if ((n.asked && !n.agreed) || near.length) return drop(n.asked && !n.agreed ? open : near, "settled");
  return drop([], points.some((p) => p.field === n.field) || n.field === "functions" ? "new" : "settled");
}

export interface Talk { text: string; words: string; kind: Kind; points: Point[] }
export interface Updated { text: string; words: string; points: Point[]; questions: Question[]; changes: Change[]; start: number }

/**
 * The client answered. Every answer is checked like the first message: only words from the reply count,
 * and a short answer such as "me" or "yes" is read together with the question it belongs to.
 * The reply can be a piece of the chat as well. Then `client` says whose lines count.
 */
export function followUp(before: Talk, pasted: string, asked: Asked[], ai: Proposal[] | null, client?: string): Updated {
  const chat = readChat(pasted), who = chat ? clientIn(chat, client) : "", reply = chat ? clientOnly(pasted, chat, who) : pasted;
  const start = before.text.length + 2, text = `${before.text}\n\n${pasted}`, all = `${before.words}\n\n${reply}`;
  const changes: Change[] = [];
  let points = before.points.filter((p) => p.label !== "missing");
  const move = (p: Point): Point => ({ ...p, id: `${p.field}-${p.spans[0].start + start}`, spans: p.spans.map((s) => ({ start: s.start + start, end: s.end + start })) });

  const fresh = new Set<string>();
  const add = (p: Point, about?: Point) => { points = settle(points, p, all, changes, about, fresh); fresh.add(p.id); };
  const answers = splitAnswers(reply, asked.map((a) => a.text)).filter(({ n, at }) => {
    const q = asked[n];
    if (q.field === "project" && !q.about) return false;
    const p = answerPoint(q, all, { start: at.start + start, end: at.end + start }, before.kind, reply);
    if (p) add(p, q.about && points.find((x) => x.id === q.about!.id));
    return p;
  });

  if (chat) for (const a of chatAnswers(pasted, reply, chat, who, before.kind)) if (a.label === "confirmed" && !answers.some((x) => overlaps(x.at, a.spans.at(-1)!))) add(move(a));

  // Everything else the reply says, read the same way as a first message.
  const rest = review(reply, ai && { kind: before.kind, proposals: ai }, hideContacts(reply), before.kind);
  for (const r of rest.points) {
    if (r.label === "missing" || r.field === "project") continue;
    const p = move(r), inside = answers.find((a) => r.spans.some((s) => overlaps(s, a.at)));
    // An answer was already read together with its question. Only something extra in it still counts.
    if (inside && (asked[inside.n].field === p.field || slice(reply, inside.at).split(/\s+/).length <= 4 || p.label !== "confirmed")) continue;
    add(p);
  }
  const done = complete(points, all, before.kind);
  return { text, words: all, start, changes: changes.filter((c) => done.points.some((p) => p.id === c.id)), ...done };
}

/** A chat: the client's own words are read as one message, then the short answers are matched with what was asked. */
export function reviewChat(text: string, chat: Chat, client: string, ai: { kind?: Kind; proposals: Proposal[] } | null): Review {
  const own = clientOnly(text, chat, client), r = review(own, ai, hideContacts(own));
  let points = r.points.filter((p) => p.label !== "missing");
  // "No login" and, ten messages later, "actually login chahiye": a chat has an order, so the newer words win.
  const turn = (p: Point) => chat.turns.findIndex((t) => t.start <= p.spans[0].start && t.end >= p.spans[0].start);
  for (const p of [...points]) for (const n of points) if (p.label === "confirmed" && n.label === "confirmed" && !p.excluded !== !n.excluded && turn(p) < turn(n) && ![p, n].some((x) => x.field === "project") && alike(p, n)) {
    n.was = [...(p.was ?? []), ...p.quotes];
    points = points.filter((x) => x !== p);
  }
  for (const a of chatAnswers(text, own, chat, client, r.kind)) {
    const same = points.filter((p) => p.field === a.field && !p.excluded);
    if (points.some((p) => p.field === a.field && p.excluded === a.excluded && p.spans.some((s) => a.spans.some((t) => overlaps(s, t))) && p.label === "confirmed")) continue;
    if (a.label === "unclear") { if (!same.length) points.push(a); continue; }
    const other = same.filter((p) => p.label === "confirmed" && ["pages", "deadline", "budget"].includes(a.field));
    const now = valueOf(a.field, a.quotes, text);
    if (other.some((p) => now && valueOf(p.field, p.quotes, text) && valueOf(p.field, p.quotes, text) !== now)) {
      for (const p of [...other, a]) { p.label = "unclear"; p.why = CLASH; }
      points.push(a);
    } else if (!other.some((p) => now && valueOf(p.field, p.quotes, text) === now)) points = settle(points, a, text, []);
    // "Not now" was read on its own first. Next to its question it says more, so the lonely one goes.
    const last = a.spans.at(-1)!;
    if (a.excluded) points = points.filter((p) => p === a || p.id === a.id || p.asked || !p.excluded || !p.spans.every((s) => s.start >= last.start && s.end <= last.end));
  }
  // The AI saw both sides of the chat. If it quoted the wrong one, say so.
  const rejected = r.rejected.map((x) => (locate(x.quote, text) ? { ...x, why: "The client did not write this" } : x));
  return { ...r, rejected, ...complete(points, own, r.kind) };
}
