import { AN_AIM, titleOf } from "./decisions";
import type { Gloss } from "./hindi";
import { clauseOf, overlaps, slice, tidy } from "./text";
import type { Decision, Kind, Point, Span } from "./types";
import { HURRY, QUALITY, VAGUE } from "./words";

// Words that sound like a requirement and settle nothing. Code looks for them every time, whoever read the message.

/** Looks in the message, or in the rough English of a Hindi message, and returns places in the client's own words. */
const all = (re: RegExp, seen: Gloss): Span[] => [...seen.out.matchAll(new RegExp(re.source, "gi"))].map((m) => seen.back(m.index, m.index + m[0].length));
/** "We don't want anything fancy" is already an answer, so words inside a refusal are left alone. */
const outsideRefusals = (points: Point[]) => {
  const no = points.filter((p) => p.excluded).flatMap((p) => p.spans);
  return (s: Span) => !no.some((r) => overlaps(r, s));
};
const unclear = (field: Decision, text: string, spans: Span[], why: string, kind: Kind): Point =>
  ({ id: `${field}-v${spans[0].start}`, field, title: titleOf(field, kind), label: "unclear", spans, quotes: spans.map((s) => slice(text, s)), why, by: "rules" });

/** "Modern", "clean", "user-friendly": one point that lists them all. It replaces the AI's own point on the same words. */
export function vagueStyle(text: string, seen: Gloss, points: Point[], kind: Kind): Point[] {
  const free = outsideRefusals(points), found: { span: Span; why: string }[] = [];
  for (const v of VAGUE) for (const span of all(v.test, seen)) {
    const word = slice(text, span).toLowerCase();
    // "Not too fancy" and "it doesn't have to be fancy" are no wish for it.
    if (/\b(?:not|nothing|no|(?:doesn['’]?t|does not|don['’]?t|do not|need not|needn['’]?t) (?:\w+ ){0,3}?(?:be|look|anything|something))(?: (?:too|very|so|that|really|super))?\s+$/i.test(text.slice(0, span.start))) continue;
    if (free(span) && !found.some((x) => overlaps(x.span, span) || slice(text, x.span).toLowerCase() === word)) found.push({ span, why: v.why });
  }
  if (!found.length) return points;
  const spans = found.slice(0, 6).map((x) => x.span).sort((a, b) => a.start - b.start);
  const same = points.filter((p) => p.field === "look" && p.label === "unclear" && p.spans.some((s) => spans.some((t) => overlaps(s, t))));
  return [...points.filter((p) => !same.includes(p)), { ...unclear("look", text, spans, new Set(found.map((x) => x.why)).size > 1 ? "Mean different things to different people" : found[0].why, kind), by: same[0]?.by ?? "rules" }];
}

/** "Fast", "secure", "scalable": how would anyone check that it is done? */
export function untestable(text: string, seen: Gloss, points: Point[], kind: Kind): Point[] {
  const read = points.filter((p) => p.field === "done" || p.field === "deadline").flatMap((p) => p.spans);
  const spans = all(QUALITY, seen).filter(outsideRefusals(points)).filter((s) => !read.some((r) => overlaps(r, s))).slice(0, 3);
  return spans.length ? [unclear("done", text, spans, "Cannot be checked as written", kind)] : [];
}

/** "Attract customers", "optimise for search engines": shown together as one point, not as ten. */
export function aims(points: Point[]): Point[] {
  const [first, ...rest] = points.filter((p) => p.why === AN_AIM);
  if (!rest.length) return points;
  const all = [first, ...rest].slice(0, 4);
  return points.flatMap((p) => (p === first ? { ...p, spans: all.flatMap((x) => x.spans), quotes: all.flatMap((x) => x.quotes) } : rest.includes(p) ? [] : p));
}

/** "ASAP", "quickly", "soon": only when nothing else in the message speaks about time. */
export function hurry(text: string, seen: Gloss, points: Point[], kind: Kind, clauses: Span[]): Point[] {
  if (points.some((p) => p.field === "deadline")) return [];
  const free = outsideRefusals(points), spans: Span[] = [];
  for (const at of all(HURRY, seen)) {
    const clause = clauseOf(text, at, clauses), words = slice(text, clause);
    // "Can you start soon?" is about the freelancer, not the deadline.
    if (/\b(?:hire|hiring|start|join|apply|grab|catch|available|availability)\b/i.test(words)) continue;
    // Show the whole thought when it is short: "Need it ASAP, the festival rush starts soon".
    const short = words.split(/\s+/).length <= 9 && !points.some((p) => p.label === "confirmed" && p.spans.some((s) => overlaps(s, clause)));
    const span = tidy(text, short ? clause : at);
    if (free(at) && !spans.some((s) => overlaps(s, span))) spans.push(span);
  }
  return spans.length ? [unclear("deadline", text, spans.slice(0, 3), "No date given", kind)] : [];
}
