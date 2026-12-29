import type { Span } from "./types";

const SAME: Record<string, string> = { "‘": "'", "’": "'", "“": '"', "”": '"', "–": "-", "—": "-", "\u00a0": " " };

/** Lower-case, straighten quotes and collapse spaces, but remember where each character came from. */
export function normalise(text: string) {
  let out = "";
  const map: number[] = [];
  let at = 0;
  for (const ch of text) {
    const c = (SAME[ch] ?? ch).toLowerCase();
    if (/\s/.test(c)) {
      if (out && !out.endsWith(" ")) { out += " "; map.push(at); }
    } else for (let i = 0; i < c.length; i++) { out += c[i]; map.push(at + Math.min(i, ch.length - 1)); } // an emoji is two units long
    at += ch.length;
  }
  return { out, map };
}

/**
 * Is this position in the middle of a word? Text copied from a page often loses its line breaks, so a new capital,
 * a list number or a link also starts a new word: "SmallDuration: 1 month", "WIXBut we", "option2. Below", "lovehttps://".
 */
function inside(text: string, at: number): boolean {
  const before = text[at - 1] ?? " ", next = text.slice(at, at + 6);
  if (!/[a-z0-9]/i.test(before) || !/^[a-z0-9]/i.test(next)) return false;
  return !(/[a-z0-9]/.test(before) && /^[A-Z]/.test(next)) && !/^(?:[A-Z][a-z]|\d{1,2}[.)-](?:\s|[A-Z])|https?:)/.test(next);
}

/** The same words in the same order, whatever stands between them. For quotes where the AI tidied the punctuation. */
function locateWords(quote: string, text: string): Span | null {
  const words = quote.match(/[\p{L}\p{N}]+/gu) ?? [];
  if (words.length < 3) return null;
  for (const m of text.matchAll(new RegExp(words.join("[^\\p{L}\\p{N}]{0,4}"), "giu"))) {
    const s = { start: m.index, end: m.index + m[0].length };
    // Never join two sentences: "No. Blog is needed" does not contain "no blog".
    const stops = (x: string) => (x.match(/[.!?](?:\s|$)|\n/g) ?? []).length;
    if (stops(m[0]) <= stops(quote) && !inside(text, s.start) && !inside(text, s.end)) return s;
  }
  return null;
}

/** Find a quote in the message, ignoring case and spacing. Returns its place in the original text. */
export function locate(quote: string, text: string): Span | null {
  const t = normalise(text);
  const q = normalise(quote).out.replace(/^[\s"'.,;:!?*-]+|[\s"'.,;:*-]+$/g, "");
  if (!q) return null;
  for (let i = t.out.indexOf(q); i >= 0; i = t.out.indexOf(q, i + 1)) {
    const start = t.map[i], end = t.map[i + q.length - 1] + 1;
    // Do not accept a match that starts or ends inside a longer word.
    if (!inside(text, start) && !inside(text, end)) return { start, end };
  }
  return locateWords(q, text);
}

/** A list the AI joined from separate lines. Every part must be in the message, in the same order. */
export function locateParts(quote: string, text: string): Span[] {
  const parts = quote.split(/\s*[,;•\n]\s*|\s?[-–]\s/).filter((p) => p.replace(/[^\p{L}]/gu, "").length > 3), out: Span[] = [];
  for (const part of parts) {
    const from = out.at(-1)?.end ?? 0, s = locate(part, text.slice(from));
    if (!s) return [];
    out.push({ start: from + s.start, end: from + s.end });
  }
  return out.length > 2 ? out : [];
}

export const slice = (text: string, s: Span) => text.slice(s.start, s.end);
export const overlaps = (a: Span, b: Span) => a.start < b.end && b.start < a.end;

/** Trim spaces, joining words and stray punctuation from both ends of a span. */
export function tidy(text: string, s: Span): Span {
  let { start, end } = s;
  const lead = /^(?:[\s,;:.!?*"'“”‘’()\-–—•]+|(?:and|also|but|so|plus|then|please|pls|kindly|including|includes?)\s+)/i;
  const tail = /(?:[\s,;:.!?*"'“”‘’(\-–—•]+|\s(?:and|or|with|but|so|also|plus|the|a|an))$/i;
  for (let m; (m = text.slice(start, end).match(lead)); ) start += m[0].length;
  for (let m; (m = text.slice(start, end).match(tail)); ) end -= m[0].length;
  return { start, end: Math.max(start, end) };
}

const ENDS = /[.!?]+(?=\s|$)|(?<=[a-z)])[.!?](?=[A-Z][a-z])|\n+|;|(?<=[a-z0-9.)])[-–•]\s+(?=[A-Z0-9])|(?<=[a-z0-9).])\.?[-•*]\s*(?=[A-Z][a-z]+ [a-z])|(?<!\b(?:duration|budget|deadline|timeline|time|pages|price|cost|platform|delivery|colou?rs?))\s[-–—•*]\s|(?:^|\s)\d{1,2}[.)]\s(?=\D)/g;
const SUBJECT = "we|i|i'm|i'll|we'll|we're|you|you'll|it|it's|they|he|she|there|my|our|customers?|users?|visitors?|clients?|people|need|want|must|should|please|pls|maybe|perhaps|ideally|preferably|budget|deadline|no|also";
const BREAKS = new RegExp(
  [
    `,\\s+(?=(?:and |but |so |then |also |plus )?(?:${SUBJECT})\\b)`,
    `\\s(?:but|however|although|though|whereas|because)\\s`,
    `\\sand\\s+(?=(?:we|i|you|it|they|there|please|my|our|customers?|users?|visitors?|no|maybe)\\b)`,
    `\\s+(?=(?:also (?:need|want|we|i|please|add|it)|no|pls|please|budget|deadline|need it|need this|want it)\\b)`,
    // "no login maybe a blog" is two thoughts, but in "iOS maybe later" the doubt belongs to what comes before it.
    `\\s+(?=(?:maybe|perhaps)\\b(?!\\s*(?:(?:later|not|someday|next \\w+|in (?:the )?future)\\s*)?(?:[.,;!?)\\n]|$)))`,
    `(?<!\\b(?:it|this|need|needed|want|done|ready|live|is)\\b)\\s+(?=asap\\b)`,
    // Chat messages often have no full stops: "...blog later need asap".
    `(?<!\\b(?:i|we|you|they|it|he|she|who|that|also|will|would|really|just|only|not|no|don't|dont|may|might|people|users|customers|clients|and|to|urgently|badly|still|now|the)\\b)\\s+(?=need\\b)`,
  ].join("|"), "gi",
);

function split(text: string, pattern: RegExp, from = 0, to = text.length): Span[] {
  const out: Span[] = [];
  let start = from;
  for (const m of text.slice(from, to).matchAll(pattern)) {
    const at = from + m.index;
    if (at > start) out.push({ start, end: at });
    start = at + m[0].length;
  }
  if (start < to) out.push({ start, end: to });
  return out.filter((s) => slice(text, s).trim());
}

export const sentences = (text: string) => split(text, ENDS);
/** Clauses are the reach of a "not" or a "maybe": long enough to cover a list, short enough to stop at the next thought. */
export const clauses = (text: string) => sentences(text).flatMap((s) => split(text, BREAKS, s.start, s.end));

/** The full clause or clauses that a span sits in. */
export function clauseOf(text: string, s: Span, all = clauses(text)): Span {
  const hit = all.filter((c) => overlaps(c, s));
  return hit.length ? { start: Math.min(s.start, hit[0].start), end: Math.max(s.end, hit[hit.length - 1].end) } : s;
}

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const PHONE = /(?<![\d.,])(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}|[6-9]\d{4}[\s-]?\d{5})(?![\d,])/g;

/** Hide contact details before text leaves for the AI. Same length, so every position still lines up. */
export function hideContacts(text: string): string {
  return text
    .replace(EMAIL, (m) => m.replace(/[^@.]/g, "x"))
    .replace(PHONE, (m) => m.replace(/\d/g, "0"));
}
