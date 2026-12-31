import { type Gloss, gloss, plain } from "./hindi";
import type { Span } from "./types";
import { HEDGE, languageOf } from "./words";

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

/**
 * "Finish the dashboard" for "finish the login and the dashboard": the AI repeated the verb and left out the first item.
 * The end of its quote must be in the message as it stands, and the words before it must open the same list.
 */
export function locateRest(quote: string, text: string, all: Span[]): Span[] {
  const words = [...quote.matchAll(/\S+/g)];
  for (let i = 1; i < 3 && words.length > i && words.length < 9; i++) {
    const lead = quote.slice(0, words[i].index).trim().toLowerCase(), rest = quote.slice(words[i].index);
    const at = rest.replace(/^(?:the|an?|my|our)\s+/i, "").replace(/[^\p{L}]/gu, "").length > 3 ? locate(rest, text) : null;
    if (!at || !/^[a-z' ]+$/.test(lead)) continue;
    const before = text.slice(clauseOf(text, at, all).start, at.start).toLowerCase();
    if (new RegExp(`\\b${lead}\\s+(?:(?!\\b(?:no|not|maybe|perhaps|but|or)\\b)[^.!?;\\n]){2,60}(?:,|\\band\\b|&)\\s*$`).test(before)) return [at];
  }
  return [];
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

const ENDS = /(?<!\b(?:Mrs?|Ms|Dr|Prof|Rs|Pvt|vs|approx|incl|excl|e\.g|i\.e))(?<!\bNo(?=\.\s?\d))[.!?]+(?=\s|$)|[।॥]+|(?<=[a-z)])[.!?](?=[A-Z][a-z])|\n+|;|(?<=[a-z0-9.)])[-–•]\s+(?=[A-Z0-9])|(?<=[a-z0-9).])\.?[-•*]\s*(?=[A-Z][a-z]+ [a-z])|(?<!\b(?:duration|budget|deadline|timeline|time|pages|price|cost|platform|delivery|colou?rs?))\s[-–—•*]\s|(?:^|\s)(?:(?<!\b(?:[Jj]an|[Ff]eb|[Mm]ar|[Aa]pr|[Mm]ay|[Jj]un|[Jj]ul|[Aa]ug|[Ss]ep|[Oo]ct|[Nn]ov|[Dd]ec)[a-z]*\s)1[.)]|(?<=(?:^|\s)1[.)]\s[\s\S]{1,800}\s)\d{1,2}[.)]|(?<=\n\s*)\d{1,2}[.)])\s(?=\D)/g;
const SUBJECT = "we|i|i'm|i'll|we'll|we're|you|you'll|it|it's|they|he|she|there|my|our|customers?|users?|visitors?|clients?|people|need|want|must|should|please|pls|maybe|perhaps|ideally|preferably|budget|deadline|no|also";
const BREAKS = new RegExp(
  [
    `,\\s+(?=(?:and |but |so |then |also |plus )?(?:${SUBJECT})\\b)`,
    // "Texts are ready, photos not yet": two things, and only one of them is there.
    `,\\s+(?=(?:and |but )?(?:the )?(?:photos?|images?|pictures?|texts?|content|copy|logo) (?:are |is |will )?(?:not|still|come|coming|follow|later|next|pending|ready)\\b)`,
    `\\s(?:but|however|although|though|whereas|because)\\s`,
    `\\sand\\s+(?=(?:we|i|you|it|they|there|please|my|our|customers?|users?|visitors?|no|maybe)\\b)`,
    // "Remove the About page and add a Team page": one goes and one comes.
    `\\sand\\s+(?=(?:instead )?(?:add|include|use|put)\\b)(?<=\\b(?:remove|delete|drop|take out|skip|leave out)\\b[^.!?\\n]{2,60}\\sand\\s+)`,
    // "We have no content" stays in one piece.
    `\\s+(?=(?:also (?:need|want|we|i|please|add|it)|(?<!\\b(?:have|has|had|got|is|are|was|be|there['’]s|with|say|says|of|to|a|the)\\s+)no|pls|please|need it|need this|want it)\\b)`,
    // "No ads, works offline": a "no" with its thing ends at the comma when a verb follows.
    `(?<=(?:^|[\\s,(])no (?:[\\w-]+ ){0,2}[\\w-]+),\\s+(?=(?:works?|runs?|loads?|only|just|should|must|can|make|keep|show|add|include|use|give|send|(?:guests?|members?|patients?|students?|parents?|staff|buyers?|everyone) (?:pay|can|will|should|book|order|get|see))\\b)`,
    // "Not a blog, a news section", "no online payment, cash only": the first one goes and the second one comes.
    `(?<=\\b(?:not (?:an?|the)|no) (?:[\\w-]+ )?[\\w-]+),\\s+(?=(?:an?|just|only|rather|instead)\\s|[^,.!?;\\n]{2,40}\\s(?:only|instead|is (?:enough|fine|ok(?:ay)?))\\s*(?:[.,!?;\\n]|$))`,
    // "No budget fixed yet" and "our deadline is" stay in one piece.
    // So does "1 lakh budget", but in "need it in 3 weeks budget 20k" the budget is a new thought.
    `(?<!\\b(?:no|not|any|a|an|the|my|our|your|fixed|specific|tight|low|small|total|of|to|within|in|on|and|or|for|is)\\b)(?:(?<!(?:\\d|\\b(?:k|lakhs?|lacs?|thousand|crores?|rs|rupees|inr|usd|dollars|days?|weeks?|months?))\\.?)|(?=\\s+(?:budget|deadline)\\W*(?:is|will|can|of|around|about|under|max|approx|up ?to|rs|inr|by|\\d)))\\s+(?=(?:budget|deadline)\\b)`,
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

// In Hindi the verb closes a thought. So a new one starts after "chahiye" or "hai", and after most commas.
const VERB = "(?:chahi?ye?|chaiy?e|chahie|chiye|hai+n?|h|denge|dung[ai]|karenge|kareg[ai]|lenge|lung[ai]|hog[ai]|honge|sake|saken|sakein|dikhe|dena|चाहिए|चाहिये|है|हैं|देंगे|दूंगा|दूंगी|करेंगे|होगा|होगी|सकें|सके|देना)";
const GOES_ON = "(?:nahi+n?|nahee|nhi+n?|mat|chahi?ye?|chaiy?e|chiye|padeg[ai]|parega|hota|hog[ai]|नहीं|मत|चाहिए|पड़ेगा|to|toh|kya|na|ki|ya|kyunki|abhi|hamare|humare|mere|mujhe|hame|hume|bas|sirf|jisme|jisse|jis|jo|jahan|yaar|bhai|sir|ji|bhi|hi|hai+n?|h|तो|क्या|कि|या|अभी|हमारे|मेरे|मुझे|बस|जिसमें|जिससे|जो|भी|ही|है|हैं)(?![\\p{L}\\p{M}])";
/** "Tracking chahiye drivers ki": a few words that hang behind the verb still belong to it. */
const HANGS_ON = "(?:[\\p{L}\\p{M}]+ ){0,3}(?:ka|ki|ke|ko|me|mein|se|pe|par|ke liye|का|की|के|को|में|से|पर|के लिए)\\s*(?:$|[.,;!?।\\n])";
/** "Website chahiye 5 page ki": the size hangs behind the verb, and the next thought starts after it. */
const SIZE = "(?:\\d+|ek|do|teen|char|chaar|paa?nch)(?:\\s*(?:-|se|to)\\s*\\d+)?\\s+pages?\\s+(?:ki|ka|ke|wali|wala)";
const HINDI_BREAKS = new RegExp(
  [
    `(?<=\\s${VERB}\\s+${SIZE})\\s+`,
    // "5 pages login nahi chahiye": the size is one thought and the "no" is the next one.
    `(?<=\\b\\d{1,2}\\s+pages?)\\s+(?=[\\p{L}\\p{M}]+\\s+(?:nahi+n?|nhi+n?|mat|नहीं|मत)(?![\\p{L}\\p{M}]))`,
    "\\s*,\\s+",
    "\\s+(?:lekin|magar|kintu|but|kyunki|kyuki|kyonki|isliye|isiliye|लेकिन|मगर|क्योंकि|इसलिए)\\s+",
    `(?<=\\s${VERB})\\s+(?:par|pr|aur|and|पर|और)\\s+`,
    `(?<=\\s${VERB})\\s+(?![^\\p{L}\\p{N}]|${GOES_ON}|${HANGS_ON}|${SIZE})`,
    "\\s+(?:aur|and|और)\\s+(?=(?:main|mai|hum|aap|customers?|log|koi|agar|मैं|हम|आप|ग्राहक|लोग)(?![\\p{L}\\p{M}]))",
  ].join("|"), "giu",
);
const read = (s: string, message = ""): Gloss => (languageOf(s, message) === "hi" ? gloss(s) : plain(s));
/** "…, maybe later" and "…, shayad baad me" say nothing alone. They belong to the thought before them. */
const DOUBT_ONLY = /\b(?:maybe|perhaps|later|on|not|decided|sure|possible|if|possibly|nice|would|be|optional|you|decide|or|now|only|it|is|we|i|will|see|some|also|must|needed|make|first|next|year|month|week|time|for|the|a|in|to|and|do|that)\b/gi;
function onlyDoubt(s: string, message: string): boolean {
  const { out } = read(s, message);
  return HEDGE.test(out) && !/[\p{L}\p{M}]{3,}|\d/u.test(out.replace(DOUBT_ONLY, " "));
}

export const sentences = (text: string) => split(text, ENDS);
/** Clauses are the reach of a "not" or a "maybe": long enough to cover a list, short enough to stop at the next thought. */
export const clauses = (text: string) => sentences(text).flatMap((s) =>
  split(text, languageOf(slice(text, s), text) === "hi" ? HINDI_BREAKS : BREAKS, s.start, s.end).reduce<Span[]>((done, c) => {
    if (done.length && onlyDoubt(slice(text, c), text)) done[done.length - 1] = { ...done[done.length - 1], end: c.end };
    else done.push(c);
    return done;
  }, []));

/** The message as the English rules can read it: Hindi clauses in rough English, the rest untouched. Positions map both ways. */
export function view(text: string, all = clauses(text)): Gloss {
  if (languageOf(text) === "en") return plain(text);
  const parts: { at: number; x: number; end: number; y: number; g: Gloss }[] = [];
  let out = "", at = 0;
  const put = (end: number, g: Gloss) => { if (end > at) { parts.push({ at, x: out.length, end, y: out.length + g.out.length, g }); out += g.out; at = end; } };
  const glossed = all.map((c) => read(slice(text, c), text));
  const SAYS = /\b(?:needed|not|will|is|must|have|don't|can|make)\b/i;
  // Between two thoughts the English rules need a full stop, or they would mix them. A list of names keeps its commas.
  const gap = (from: number, to: number, i: number): Gloss => {
    const own = text.slice(from, to), two = i > 0 && i < all.length && (SAYS.test(glossed[i - 1].out) || SAYS.test(glossed[i].out));
    const say = two && !/[.!?;:\n।॥]/.test(own) ? "; " : own.replace(/[।॥]/g, ".");
    return say === own ? plain(own) : { out: say, to: (_, end) => (end ? say.length : 0), back: () => ({ start: 0, end: own.length }) };
  };
  all.forEach((c, i) => { put(c.start, gap(at, c.start, i)); put(c.end, glossed[i]); });
  put(text.length, gap(at, text.length, all.length));
  return {
    out,
    to: (pos, end) => { const p = parts.find((q) => (end ? pos > q.at && pos <= q.end : pos >= q.at && pos < q.end)); return p ? p.x + p.g.to(pos - p.at, end) : end || pos ? out.length : 0; },
    back: (start, end) => {
      const hit = parts.filter((q) => q.x < end && q.y > start), a = hit[0], b = hit.at(-1);
      return a && b ? { start: a.at + a.g.back(Math.max(0, start - a.x), Math.min(a.y, end) - a.x).start, end: b.at + b.g.back(Math.max(0, start - b.x), Math.min(b.y, end) - b.x).end } : { start: 0, end: 0 };
    },
  };
}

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
