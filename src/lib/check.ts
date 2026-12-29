import { EVENT_DAY, gapIn, titleOf } from "./decisions";
import { clauseOf, clauses, locate, locateParts, slice, tidy } from "./text";
import type { Field, Kind, Point, Proposal, Rejected, Span } from "./types";
import { HAVE_NOT, HEDGE, NEGATE, NOT_A_NO, notEnglish, numbersIn, REFUSE, VAGUE } from "./words";

export const NOT_READ = "Not in English, so please check this one yourself";
/** Decisions where the sentence around a short quote may hold the answer. */
const WIDEN = new Set<Field>(["content", "deadline", "done", "payments", "budget", "hosting", "aftercare"]);
const AFTER_ONLY = /^(?:not (?:\w+ )?(?:need|want|requir|necess|import|includ)|isn'?t|is not|aren'?t|are not)/i;
const APPROX = /^(?:around|about|roughly|approx\w*|or so)$/i;

/** Does a "not" or "maybe" in the clause reach the quote? Before it: yes. After it: only "X is not needed". */
function reach(re: RegExp, clause: string, from: number, to: number, after: RegExp | "any"): string | null {
  for (const m of clause.matchAll(new RegExp(re.source, "gi"))) {
    const a = m.index, b = a + m[0].length;
    const gap = (x: number, y: number) => clause.slice(x, y).split(/\s+/).filter(Boolean).length;
    if (a < to && (b > from || gap(b, from) <= 7)) return m[0];
    if (a >= to && gap(to, a) <= 3 && !/[,;:]/.test(clause.slice(to, a)) && (after === "any" || after.test(m[0]))) return m[0];
  }
  return null;
}

/** "Build a modern website for our bakery, like X" is a "website for our bakery". The rest belongs to other decisions. */
function trimProject(text: string, s: Span): Span {
  let { start, end } = s;
  const cut = slice(text, s).search(/,\s|\s(?:like|similar to|but)\s/i);
  if (cut > 0) end = start + cut;
  for (let again = true; again; ) {
    again = false;
    const rest = text.slice(start, end), vague = VAGUE.map((v) => rest.match(v.test)).find((m) => m?.index === 0);
    // "professional website" is vague, but "website" has to stay.
    const noun = vague?.[0].search(/\b(?:web ?site|site|page|store|landing|design)/i) ?? -1;
    const skip = rest.match(/^(?:(?:(?:need|want|build|make|create)(?: (?:me|us))?|(?:design|develop)(?= (?:an?|the|our|my)\b)|an?|the|our|my|very|and|really|looking)\s+|[\s,]+)/i)?.[0].length ?? (noun >= 0 ? noun : vague?.[0].length) ?? 0;
    if (skip && skip < rest.length) { start += skip; again = true; }
  }
  return { start, end };
}

/**
 * The quote check. The AI (or a keyword rule) proposes; this code decides the label.
 * No quote, no claim: nothing is Confirmed unless the client's exact words support it.
 */
export function check(p: Proposal, text: string, kind: Kind = "site", readable = text, all = clauses(text)): Point | Rejected {
  // 1. The words must be in the message.
  const found: Span[] = p.at ? [p.at] : p.quote.split(/\s*(?:\.\.\.|…)\s*/).filter(Boolean).map((q) => locate(q, readable)).filter((s) => s !== null);
  const joined = found.length || p.field === "project" ? [] : locateParts(p.quote, readable);
  const spans = (found.length ? found : joined).map((s) => tidy(text, p.field === "project" ? trimProject(text, s) : s)).filter((s) => s.end > s.start);
  if (!spans.length) return { field: p.field, quote: p.quote, why: "These words are not in the message" };

  const whole = clauseOf(text, spans[0], all);
  // "link it" means nothing on its own, so show the thought it belongs to.
  if (spans.length === 1 && /^(?:[\w']+ ){0,2}(?:it|this|that|them|these|those)$/i.test(slice(text, spans[0]))) spans[0] = tidy(text, whole);
  let said = spans.map((s) => slice(text, s)).join(" ");
  const point = (label: Point["label"], why: string, over: Partial<Point> = {}): Point => {
    const at = over.spans ?? spans;
    return { id: `${p.field}-${at[0].start}`, field: p.field, title: titleOf(p.field, kind), label, spans: at, quotes: at.map((s) => slice(text, s)), why, by: p.by, ...over };
  };

  if (joined.length) return point("unclear", "Put together from separate lines, so please check");

  // 2 and 3. Read the whole clause around the quote for a hidden "maybe" or a lost "not".
  const clause = slice(text, whole).replace(NOT_A_NO, (m) => "_".repeat(m.length));
  const from = spans[0].start - whole.start, to = spans[0].end - whole.start;
  const hedge = reach(HEDGE, clause, from, to, "any");
  if (hedge && !(p.field === "budget" && APPROX.test(hedge)) && p.field !== "project")
    return point("unclear", `The client is not sure (“${hedge.toLowerCase()}”)`, { spans: [tidy(text, { start: Math.min(spans[0].start, whole.start + clause.toLowerCase().indexOf(hedge.toLowerCase())), end: Math.max(spans[0].end, whole.start + clause.toLowerCase().indexOf(hedge.toLowerCase()) + hedge.length) })] });
  if (reach(HAVE_NOT, clause, from, to, /^$/) && !/\bneed|\bwant/i.test(clause)) return point("unclear", "The client does not have this yet", { spans: [tidy(text, whole)] });
  if (reach(REFUSE, clause, from, to, AFTER_ONLY) && p.field !== "project")
    return point("confirmed", "The client said no to this", { excluded: true, title: "Not needed", spans: [tidy(text, whole)] });
  if (p.field !== "project" && reach(NEGATE, clause, from, to, /^$/)) return point("unclear", gapIn(p.field, said, kind) ?? "The sentence around it says “not”", { spans: [tidy(text, whole)] });

  // The checks above read English. In another language a "no" could hide in plain sight.
  if (p.field !== "project" && notEnglish(clause)) return point("unclear", NOT_READ, slice(text, whole).split(/\s+/).length <= 8 ? { spans: [tidy(text, whole)] } : {});

  if (p.field === "deadline" && EVENT_DAY.test(clause)) return point("unclear", "The day of the event, not the day you need this", { spans: [tidy(text, whole)] });

  // 4. The words must answer the decision they are filed under, and not only with a vague word.
  const gap = gapIn(p.field, said, kind);
  if (gap) {
    // The quote may be too short: "product photos" from "I will send product photos". Then show the whole thought.
    const wider = tidy(text, whole), sentence = slice(text, wider);
    if (!WIDEN.has(p.field) || sentence.split(/\s+/).length > 20 || gapIn(p.field, sentence, kind)) return point("unclear", gap);
    spans.splice(0, spans.length, wider);
    said = sentence;
  }

  // 5. No number may be added. The AI's own wording is never shown, but a wrong number means it misread the phrase.
  // A year from another line is fine: "1 February" in a message that also says "10 February 2027".
  const added = numbersIn(p.value ?? "").find((n) => !numbersIn(said).includes(n) && !(/^20\d\d$/.test(n) && numbersIn(text).includes(n)));
  return added ? point("unclear", `The AI read “${added}” here, but the client did not write it`) : point("confirmed", "The client’s exact words");
}

export const isPoint = (x: Point | Rejected): x is Point => "label" in x;
