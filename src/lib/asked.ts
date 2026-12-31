import { type Heard, lookUp, whenSaid } from "./claim";
import type { Draft } from "./draft";
import { overlaps, slice } from "./text";
import type { Decision, Label, Point, Span } from "./types";

/*
 * "Who sends the photos?" The answer is never written by anyone here. It is the client's own words, with the day they were
 * written, or the plain fact that nobody has said it. No AI is asked, so there is nothing to wait for and nothing to doubt.
 */
/** Words that name one of the twelve decisions. A word such as "blog" names none, so the conversation is searched for it. */
const ABOUT: [Decision, RegExp][] = [
  ["deadline", /\b(?:deadline|dates?|when|launch(?:ed)?|live|due|kab|tareekh|tarikh)\b/gi],
  ["budget", /\b(?:budget|prices?|costs?|money|quote|rate|fees?|paisa|paise|kitne (?:me|ka|paise))\b/gi],
  ["payments", /\b(?:pay(?:s|ing|ments?)?|upi|cod|razorpay|checkout|log ?ins?|log in|sign ?ups?|accounts?)\b/gi],
  ["pages", /\b(?:pages?|screens?)\b/gi],
  ["content", /\b(?:texts?|content|copy|photos?|images?|pictures?)\b/gi],
  ["look", /\b(?:look(?:s|ing)?|style|design|colou?rs?|theme|modern)\b/gi],
  ["done", /\b(?:final(?:ly)?|finish(?:ed)?|done|approv\w+|accept\w*|revisions?|rounds?|sign[- ]?off)\b/gi],
  ["audience", /\b(?:audience|users?|visitors?)\b/gi],
  ["platform", /\b(?:platform|wordpress|shopify|wix|android|iphone|ios)\b/gi],
  ["hosting", /\b(?:domain|hosting|server)\b/gi],
  ["aftercare", /\b(?:maintenance|maintain|updates?|support|after ?care|after launch)\b/gi],
  ["functions", /\b(?:features?|functions?)\b/gi],
];
/** "Did they ever say", "what about", "unhone kya bola": the question around the thing itself. */
const FRAME = /\b(?:did|do|does|has|have|had|is|are|was|were|will|would|can|could|should|what|when|where|who|whom|whose|which|why|how|much|many|long|often|ever|really|they|them|client|he|she|we|i|you|me|us|it|its|that|this|there|any|anyone|anything|something|say|said|says|mention(?:ed)?|ask(?:ed)?|want(?:s|ed)?|need(?:s|ed)?|tell|told|talk(?:ed)?|write|writes|wrote|written|agree(?:d)?|send(?:s)?|give(?:s)?|about|kya|kaun|kitna|kitne|kitni|kaise|unhone|usne|bola|kaha|likha|chahiye)\b/gi;

/** One decision can have two halves. "Who writes the text?" is not answered by the photos. */
const HALF: Record<string, RegExp> = { Payment: /pay|upi|cod|razorpay|checkout/i, Login: /log ?in|sign ?up|account/i, "Page text": /text|content|copy/i, Images: /photo|image|picture|content/i };
const MONEY = /(?:₹|\brs\.?|\binr\b|\$|€|£)\s*\d|\d\s*(?:k|lakhs?|lacs?|thousand|hazaa?r)\b/i, DAY = /\b\d{1,2}(?:st|nd|rd|th)?\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i;

export interface Told extends Heard { label?: Exclude<Label, "missing">; title?: string; why?: string }
export interface Reply { told: Told[]; /** Decisions that nobody has mentioned. */ missing: string[]; near?: boolean; brief?: string; messages: number }

export function answerTo(d: Draft, question: string): Reply | null {
  const asked = question.replace(/[‘’]/g, "'").trim();
  if (!/[\p{L}\p{N}]{2,}/u.test(asked)) return null;
  const named = ABOUT.filter(([, words]) => asked.search(words) >= 0).map(([f]) => f), rest = asked.replace(FRAME, " ");
  // A number has to be the same number: "did they say 10 pages?"
  const kind = !/\d/.test(rest) ? undefined : MONEY.test(rest) ? "budget" as const : DAY.test(rest) ? "deadline" as const : named.includes("pages") ? "pages" as const : undefined, found = lookUp(d, rest, kind);
  const fields = kind ? [kind, ...named] : named, login = HALF.Login.test(asked), pay = HALF.Payment.test(asked);
  const fits = (p: Point) => (HALF[p.title]?.test(asked) ?? true) && (p.field !== "payments" || login === pay || !p.quotes.length || p.quotes.some((q) => HALF.Login.test(q)) === login);
  const points = d.review.points.filter((p) => fields.includes(p.field as Decision) && fits(p)), settled = points.filter((p) => p.label !== "missing");
  const own = (at: Span) => slice(d.words, at).trim() !== "", quote = (at: Span) => slice(d.text, at).replace(/\s+/g, " ").trim();
  const said = found.near && (settled.length || points.length) ? [] : found.found.map((h): Told => {
    const p = [...points, ...d.review.points].find((p) => p.label !== "missing" && p.spans.some((s) => overlaps(s, h.at) || (h.reply && overlaps(s, h.reply))));
    return p ? { ...h, label: p.label as Told["label"], title: p.title, why: p.why } : h;
  });
  const known = settled.flatMap((p): Told[] => {
    const more = { label: p.label as Told["label"], title: p.title, why: p.why }, [first, ...others] = p.spans, reply = !own(first) ? others.find(own) : undefined;
    // "Live by 25 January, ok?" is only worth something with the "haan" that came back.
    return reply ? [{ by: "you", quote: quote(first), at: first, when: whenSaid(d, first), answer: quote(reply), reply, ...more }] : p.spans.map((at) => ({ by: own(at) ? "client" : "you", quote: quote(at), at, when: whenSaid(d, at), ...more }));
  });
  const same = (a: Told, b: Told) => [b.at, b.reply].some((s) => s && (overlaps(s, a.at) || (a.reply && overlaps(s, a.reply))));
  const told = [...said, ...known].filter((x, i, all) => all.findIndex((y) => same(x, y)) === i).slice(0, 5);
  return { told, missing: [...new Set(points.filter((p) => p.label === "missing").map((p) => p.title))], near: (told.length > 0 && (kind ? !said.length : !settled.length && found.near)) || undefined, brief: d.agreed ? found.brief : undefined, messages: found.messages };
}
