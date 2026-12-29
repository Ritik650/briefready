import { check, isPoint } from "./check";
import { IMAGE_PART, INFO, LOGIN, ONE_PAGE, PAGE_COUNT, pageNames, PAY, SELLS, TEXT_PART, titleOf } from "./decisions";
import { askAll } from "./questions";
import { ATTRIBUTE, comparisons, findProject, guessKind, propose } from "./rules";
import { clauseOf, clauses, locate, overlaps, slice, tidy } from "./text";
import { DECISIONS, type Decision, type Field, type Kind, type Point, type Proposal, type Rejected, type Review, type Span } from "./types";
import { HURRY, numbersIn, QUALITY, VAGUE } from "./words";

/** Decisions where a client can say several things at once. */
const MANY = new Set<Field>(["functions", "content", "payments", "look", "platform", "done", "audience"]);
const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;
const covers = (a: Span[], b: Span[]) => a.some((x) => b.some((y) => Math.min(x.end, y.end) - Math.max(x.start, y.start) >= 0.6 * Math.min(x.end - x.start, y.end - y.start)));

const has = (p: Point, re: RegExp) => p.quotes.some((x) => re.test(x));

/** Turn proposals into a review. `ai` is null when only the keyword rules could read the message. */
export function review(text: string, ai: { kind?: Kind; proposals: Proposal[] } | null, readable = text): Review {
  const project = findProject(text);
  const kind: Kind = ai?.kind ?? project?.kind ?? guessKind(text);
  const all = clauses(text);
  const rejected: Rejected[] = [];
  let points: Point[] = [];
  let downgraded = 0;

  // "We have photos but no text yet" is one quote and two facts, so each half is checked on its own.
  const halves = (p: Proposal): Proposal[] => {
    const at = MANY.has(p.field) ? locate(p.quote, readable) : null;
    if (!at) return [p];
    const parts = all.filter((c) => overlaps(c, at)).map((c) => tidy(text, { start: Math.max(c.start, at.start), end: Math.min(c.end, at.end) })).filter((s) => wordCount(slice(text, s)) > 1);
    return parts.length > 1 ? parts.map((s) => ({ ...p, quote: slice(text, s), value: "", at: s })) : [p];
  };

  const take = (p: Proposal, onlyIfNew = false) => {
    if (p.field !== "project" && !INFO[p.field].kinds.includes(kind)) return;
    const r = check(p, text, kind, readable, all);
    if (!isPoint(r)) return void rejected.push(r);
    if (onlyIfNew && r.field !== "project" && !r.excluded) {
      const read = points.find((q) => q.by === "ai" && q.label === "confirmed" && !q.excluded && q.field !== "project" && covers(q.spans, r.spans));
      if (read && r.label === "confirmed") {
        // The AI did read this phrase, but filed "pay fees online" as a function. It is about payment.
        if (read.field === "functions" && r.field === "payments") { read.field = r.field; read.title = r.title; return; }
      } else {
        // The AI read the message and did not see this. Never call it Missing, and never call it settled.
        r.label = "unclear";
        r.why = "Found by keyword search. Please check";
      }
    }
    if (p.by === "ai" && r.label === "unclear") downgraded++;
    points = join(points, r);
  };

  ai?.proposals.flatMap(halves).forEach((p) => take(p));
  const seen = new Set(points.map((p) => p.field));
  for (const p of propose(text)) if (!ai) take(p); else if (!seen.has(p.field)) take(p, true);

  // A site to copy and vague words are found by code every time, whoever read the message.
  for (const s of comparisons(text)) if (!points.some((p) => p.field !== "project" && p.spans.some((x) => overlaps(x, s))))
    take({ field: kind === "app" ? "functions" : "look", quote: slice(text, s), at: s, by: "rules" });

  const refused = points.filter((p) => p.excluded).flatMap((p) => p.spans);
  const free = (s: Span) => !refused.some((r) => overlaps(r, s));
  const style: { span: Span; why: string }[] = [];
  for (const v of VAGUE) for (const m of text.matchAll(new RegExp(v.test.source, "gi"))) {
    const span = { start: m.index, end: m.index + m[0].length };
    if (free(span) && !style.some((x) => overlaps(x.span, span) || slice(text, x.span).toLowerCase() === m[0].toLowerCase())) style.push({ span, why: v.why });
  }
  if (style.length) {
    const top = style.slice(0, 6).sort((a, b) => a.span.start - b.span.start);
    const old = points.find((p) => p.field === "look" && p.label === "unclear" && top.some((t) => p.spans.some((s) => overlaps(s, t.span))));
    if (old) points = points.filter((p) => p !== old);
    points.push({ id: `look-v${top[0].span.start}`, field: "look", title: titleOf("look", kind), label: "unclear", spans: top.map((t) => t.span), quotes: top.map((t) => slice(text, t.span)), why: style[0].why, by: old?.by ?? "rules" });
  }
  const tested: Span[] = [...text.matchAll(new RegExp(QUALITY.source, "gi"))].map((m) => ({ start: m.index, end: m.index + m[0].length })).filter(free).slice(0, 3);
  if (tested.length && !points.some((p) => p.field === "done" && p.label !== "missing"))
    points.push({ id: `done-v${tested[0].start}`, field: "done", title: titleOf("done", kind), label: "unclear", spans: tested, quotes: tested.map((s) => slice(text, s)), why: "Cannot be checked as written", by: "rules" });
  if (!points.some((p) => p.field === "deadline" && p.label === "confirmed")) {
    const rush: Span[] = [];
    for (const m of text.matchAll(new RegExp(HURRY.source, "gi"))) {
      const at = { start: m.index, end: m.index + m[0].length }, c = clauseOf(text, at, all);
      // Show the whole thought when it is short: "Need it ASAP, the festival rush starts soon".
      const span = tidy(text, slice(text, c).split(/\s+/).length <= 9 && !points.some((p) => p.label === "confirmed" && p.spans.some((s) => overlaps(s, c))) ? c : at);
      if (/\b(?:hire|hiring|start|join|apply|grab|catch|available|availability)\b/i.test(slice(text, c))) continue;
      if (free(at) && !rush.some((r) => overlaps(r, span))) rush.push(span);
    }
    if (rush.length && !points.some((p) => p.field === "deadline")) points.push({ id: `deadline-v${rush[0].start}`, field: "deadline", title: titleOf("deadline", kind), label: "unclear", spans: rush.slice(0, 3), quotes: rush.slice(0, 3).map((s) => slice(text, s)), why: "No date given", by: "rules" });
  }

  conflicts(points);

  // The gap check: every decision is accounted for, every time.
  if (!points.some((p) => p.field === "project")) points.push({ id: "project-missing", field: "project", title: "Project", label: "missing", spans: [], quotes: [], why: "", by: "gap" });
  for (const d of DECISIONS) if (INFO[d].kinds.includes(kind)) for (const title of gaps(d, points, text, kind))
    points.push({ id: `${d}-missing${title === titleOf(d, kind) ? "" : `-${title}`}`, field: d, title, label: "missing", spans: [], quotes: [], why: "", by: "gap" });

  for (const p of points) if (p.field === "content" && p.label !== "missing" && kind !== "other") {
    const t = has(p, TEXT_PART), i = has(p, IMAGE_PART);
    p.title = t === i ? "Text and images" : t ? "Page text" : "Images";
  }
  const order = (p: Point) => (p.field === "project" ? -1 : p.excluded ? 99 : DECISIONS.indexOf(p.field as Decision));
  points.sort((a, b) => order(a) - order(b) || (a.spans[0]?.start ?? 1e9) - (b.spans[0]?.start ?? 1e9));
  return { kind, engine: ai ? "ai" : "rules", points, questions: askAll(points, text, kind), suggested: ai?.proposals.length ?? 0, raw: ai?.proposals.map(({ field, quote, value }) => ({ field, quote, value })), rejected, downgraded };
}

const STRICT = { unclear: 2, confirmed: 1, missing: 0 };
/** Two readings of the same words: keep the stricter label, and the longer quote when the labels agree. */
function join(points: Point[], n: Point): Point[] {
  const clash = points.find((p) => p.field === n.field && p.spans.some((a) => n.spans.some((b) => overlaps(a, b))));
  if (!clash) return n.field === "project" && points.some((p) => p.field === "project") ? points : [...points, n];
  const size = (p: Point) => p.quotes.join("").length;
  const keepNew = STRICT[n.label] > STRICT[clash.label] || (n.label === clash.label && !clash.excluded && (n.excluded || size(n) > size(clash)) && size(n) < 200);
  return keepNew ? points.map((p) => (p === clash ? n : p)) : points;
}

/** Two different answers to a question that can only have one. */
function conflicts(points: Point[]) {
  for (const field of ["pages", "deadline", "budget"] as const) {
    const said = points.filter((p) => p.field === field && p.label === "confirmed" && !p.excluded);
    const value = (p: Point) => (field === "pages" ? [...(p.quotes.join(" ").match(/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[\s-]*(?:\w+\s){0,2}?(?:pages?|screens?)\b/i) ?? [])].flatMap(numbersIn).join() : p.quotes.join(" ").toLowerCase().replace(/[^a-z0-9]/g, "").replace(/^.*?(?=\d)/, ""));
    const values = new Set(said.map(value).filter(Boolean));
    if (values.size > 1) for (const p of said) if (value(p)) { p.label = "unclear"; p.why = "Two different answers in the message"; }
  }
}

/** Which parts of a decision are still open. */
function gaps(d: Decision, points: Point[], text: string, kind: Kind): string[] {
  const mine = points.filter((p) => p.field === d), full = titleOf(d, kind);
  if (d === "content") {
    if (mine.some((p) => p.label === "unclear")) return [];
    const words = mine.some((p) => has(p, TEXT_PART)), images = mine.some((p) => has(p, IMAGE_PART));
    if (kind === "other") return mine.length ? [] : [full];
    return words && images ? [] : words ? ["Images"] : images ? ["Page text"] : [full];
  }
  if (d === "payments") {
    const pay = mine.some((p) => has(p, PAY)), login = mine.some((p) => has(p, LOGIN));
    if (pay || (login && !SELLS.test(text))) return [];
    return [SELLS.test(text) ? "Payment" : full];
  }
  if (d === "functions" && mine.length && mine.every((p) => p.label === "confirmed" && (p.excluded || p.quotes.every((x) => ATTRIBUTE.test(x) && x.length < 40))))
    return ["What it must do"]; // "responsive" or "no blog" does not say what the site is for
  if (d === "pages" && kind === "site" && mine.length && !mine.some((p) => p.label === "unclear")) {
    // "5 pages" says how many, but not which ones.
    const said = mine.flatMap((p) => p.quotes).join(" ");
    return PAGE_COUNT.test(said) && !ONE_PAGE.test(said) && !pageNames(said).length ? ["Page names"] : [];
  }
  return mine.length ? [] : [d === "functions" ? "What it must do" : full];
}
