import { check, isPoint } from "./check";
import { DATE, DELIVER, DONE, IMAGE_PART, INFO, keptPages, LOGIN, LOOK, NO_THING, ONE_PAGE, onlyQuality, PAGE_COUNT, pageNames, PAY, PLATFORM, SELLS, TEXT_PART, titleOf } from "./decisions";
import { askAll, type Lang } from "./questions";
import { gloss } from "./hindi";
import { ATTRIBUTE, comparisons, findProject, guessKind, IN_LANGUAGES, LANGUAGES, names, propose, TONGUE } from "./rules";
import { clauseOf, clauses, locate, overlaps, slice, tidy, view } from "./text";
import { DECISIONS, type Decision, type Field, type Kind, type Point, type Proposal, type Question, type Rejected, type Review, type Source, type Span } from "./types";
import { aims, hurry, untestable, vagueStyle } from "./vague";
import { languageOf, numberForms, numbersIn } from "./words";

/** Decisions where a client can say several things at once. */
const MANY = new Set<Field>(["functions", "content", "payments", "look", "platform", "done", "audience"]);
const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;
/** The same phrase, give or take a word. */
const covers = (a: Span[], b: Span[]) => a.some((x) => b.some((y) => Math.min(x.end, y.end) - Math.max(x.start, y.start) >= 0.6 * Math.max(x.end - x.start, y.end - y.start)));

/** Hindi words in rough English, so that the same patterns fit. */
type English = (s: string) => string;
const reader = (message: string): English => (s) => (languageOf(s, message) === "hi" ? gloss(s).out : s);
/** What a phrase has to mention before it can belong to a decision. */
const TOPIC: Partial<Record<Field, RegExp>> = {
  pages: /\d|\b(?:pages?|screens?|home|about|contact|services|gallery)\b/i, payments: new RegExp(`${PAY.source}|${LOGIN.source}|${SELLS.source}|\\bfees?\\b`, "i"),
  content: new RegExp(`${TEXT_PART.source}|${IMAGE_PART.source}|\\blogos?\\b`, "i"), budget: /\d|budget|money|pay|cheap/i, deadline: /\d|\b(?:by|before|after|asap|rush|today|tomorrow|next|this|on|date|when)\b/i,
};

const SIZE_OF_IT = /\b\d[\d,]*\+? (?:\w+ )?(?:products?|items?|skus?|categories|dishes|photos?|images?|videos?|users?|customers?|students?|members?|listings?|properties|books?|courses?|rooms?|tables?|seats?|doctors?|teachers?|trainers?|branches|shops?|flats?|cars?|bikes?|vendors?)\b/i;
const HAS_PAGES = /\b(?:pages?|screens?|sections?)\b/i;
/** The keyword rules are sure of it, and the AI did not list it. */
export const ONE_READER = "Found by keyword search. Please check";

/** Words from a voice note or a picture. What two readers heard or read differently is nobody's word yet, whatever the check said. */
export function unsettle(points: Point[], from: Source | undefined, kind: Kind, shift = 0): Point[] {
  if (!from) return points;
  const hit = (p: Point, at: Span) => p.spans.some((s) => overlaps(s, { start: at.start + shift, end: at.end + shift }));
  return points.map((p) => {
    if (!p.spans.length) return p;
    const heard = from.spoken.some((s) => hit(p, s)), doubt = p.label === "confirmed" || p.why === ONE_READER ? from.doubts.find((d) => hit(p, d.at)) : undefined;
    return doubt ? { ...p, label: "unclear", why: doubt.why, excluded: undefined, title: p.excluded ? titleOf(p.field, kind) : p.title, ...(heard && { heard }) } : heard ? { ...p, heard } : p;
  });
}

/** Turn proposals into a review. `ai` is null when only the keyword rules could read the message. */
export function review(text: string, ai: { kind?: Kind; proposals: Proposal[] } | null, readable = text, known?: Kind, from?: Source): Review {
  const all = clauses(text), seen = view(text, all), en = reader(text);
  const has = (p: Point, re: RegExp) => p.quotes.some((x) => re.test(en(x)));
  const project = findProject(seen.out);
  const kind: Kind = known ?? ai?.kind ?? project?.kind ?? guessKind(seen.out);
  const rejected: Rejected[] = [];
  let points: Point[] = [];
  let downgraded = 0;

  // "We have photos but no text yet" is one quote and two facts, so each half is checked on its own.
  const halves = (p: Proposal): Proposal[] => {
    const hindi = p.field !== "project" && languageOf(p.quote, text) === "hi";
    const at = MANY.has(p.field) || hindi ? locate(p.quote, readable) : null;
    if (!at) return [p];
    let parts = all.filter((c) => overlaps(c, at)).map((c) => tidy(text, { start: Math.max(c.start, at.start), end: Math.min(c.end, at.end) })).filter((s) => wordCount(slice(text, s)) > 1);
    // "5-6 pages, login nahi chahiye": each half goes to the decision it speaks about.
    const topic = TOPIC[p.field], fits = topic ? parts.filter((s) => topic.test(en(slice(text, s)))) : parts;
    if (hindi && fits.length && fits.length < parts.length) return fits.map((s) => ({ ...p, quote: slice(text, s), value: "", at: s }));
    if (!MANY.has(p.field)) parts = [];
    // "User login, cart, reviews, wishlist" under payments: only the login belongs there.
    if (p.field === "payments" && parts.length < 2) {
      const items = [...slice(text, at).matchAll(/[^,]+/g)].flatMap((m) => m[0].split(/(\s+and\s+)/).reduce<Span[]>((out, x) => { const from = out.at(-1)?.end ?? at.start + m.index; return [...out, { start: from, end: from + x.length }]; }, [])).map((s) => tidy(text, s)).filter((s) => /\w{2,}/.test(slice(text, s)));
      const mine = items.filter((s) => PAY.test(slice(text, s)) || LOGIN.test(slice(text, s)));
      if (items.length > 3 && mine.length && mine.length < items.length - 1) return mine.map((s) => ({ ...p, quote: slice(text, s), value: "", at: s }));
    }
    return parts.length > 1 ? parts.map((s) => ({ ...p, quote: slice(text, s), value: "", at: s })) : [p];
  };

  const take = (p: Proposal, missed: boolean | string = false) => {
    if (p.field !== "project" && !INFO[p.field].kinds.includes(kind)) return;
    const r = check(p, text, kind, readable, all);
    if (!isPoint(r)) return void rejected.push(r);
    if (typeof missed === "string" && r.label !== "confirmed") return; // the day of an event does not clash with a deadline
    if ((missed || !ai) && r.excluded && points.some((q) => q.excluded && covers(q.spans, r.spans))) return; // one "no" is enough
    if (missed && r.field !== "project" && !r.excluded) {
      const read = points.find((q) => q.by === "ai" && q.label === "confirmed" && !q.excluded && q.field !== "project" && covers(q.spans, r.spans));
      // The AI did read this phrase, but filed "pay fees online" as a function. It is about payment.
      if (read?.field === "functions" && r.field === "payments") { read.field = r.field; read.title = r.title; return; }
      // "I need a landing page": the AI filed these words as the project, and they say how many pages there are.
      const onePage = r.field === "pages" && ONE_PAGE.test(r.quotes[0]) && points.some((q) => q.field === "project" && q.spans.some((s) => r.spans.every((t) => s.start <= t.start && t.end <= s.end)));
      if (r.label === "confirmed" && !read && !onePage) {
        // The AI read the message and did not see this. Never call it Missing, and never call it settled.
        r.label = "unclear";
        r.why = missed === true ? ONE_READER : missed;
      }
    }
    if (p.by === "ai" && r.label === "unclear") downgraded++;
    points = join(points, r);
  };

  // Right words, wrong drawer. The AI may file "WooCommerce", "load fast" or "work on mobile" under a neighbouring decision.
  const only = (re: RegExp, q: string) => new RegExp(`^\\W*(?:${re.source})\\W*$`, "i").test(q);
  const refile = (p: Proposal): Proposal => {
    const to = (field: Field) => ({ ...p, field }), q = en(p.quote);
    if (p.field === "functions") return only(PLATFORM, q) ? to("platform") : onlyQuality(q) ? to("done") : p;
    if (p.field === "platform") return PLATFORM.test(q) ? p : ATTRIBUTE.test(q) ? to("functions") : DONE.test(q) ? to("done") : p;
    if (p.field === "look") return onlyQuality(q) ? to("done") : p;
    // "Around 50 products" says how much goes on the site, not how many pages it has.
    if (p.field === "pages" && kind !== "other" && SIZE_OF_IT.test(q) && !HAS_PAGES.test(q)) return to("functions");
    // "In English and Hindi", "Maybe a Hindi version later": something the site must do, and nobody has said who writes the text.
    if ((p.field === "pages" || p.field === "content") && kind !== "other" && !HAS_PAGES.test(q) && (only(IN_LANGUAGES, q) || only(LANGUAGES, q) || new RegExp(`\\b${TONGUE} (?:version|translation|language)\\b`, "i").test(q))) return to("functions");
    if (p.field === "pages" && kind !== "other") return only(/(?:an? |the |new |also )*(?:logos?|business cards?|brochures?|banners?|flyers?|visiting cards?)/, q) ? to("functions") : p;
    if (p.field === "done" && kind === "other") return DELIVER.test(q) && !DONE.test(q) ? to("pages") : p;
    if (p.field === "content") return LOOK.test(q) && !TEXT_PART.test(q) && !IMAGE_PART.test(q) ? to("look") : p;
    return p;
  };
  // "Launching a podcast" is no project when the client also names the landing page.
  const own = ai?.proposals.find((p) => p.field === "project"), unnamed = !!own && !names(en(own.quote));
  const named = project && (project.kind === "other") === (kind === "other"); // "a members area with videos" is no video job
  const drop = own && unnamed && (named || /^\W*(?:something|anything|it|this|that|one|help)\W*$/i.test(own.quote)) ? own : null;
  if (drop) { const r = check(drop, text, kind, readable, all); rejected.push(isPoint(r) ? { field: "project", quote: drop.quote, why: "Does not say what to build" } : r); }
  ai?.proposals.filter((p) => p !== drop).map(refile).flatMap(halves).forEach((p) => take(p));
  const listed = !!ai?.proposals.some((p) => p.field === "functions"), done = new Set(points.map((p) => p.field)), read = points.filter((p) => p.field !== "project").flatMap((p) => p.spans);
  // The keyword rules are written for English, so a Hindi message is read in rough English and every find is mapped back.
  const keywords = propose(seen.out, known).map((p) => { const at = tidy(text, seen.back(p.at!.start, p.at!.end)); return { ...p, at, quote: slice(text, at) }; }).filter((p) => p.quote);
  const PAGE = /\b(?:pages?|sections?|screens?|tabs?|home|about|contact)\b/i;
  for (const p of keywords) {
    if (!ai) take(p);
    // "I want a website to sell pickles": the AI read all of it as the project, so it is not a function as well.
    else if (p.field === "functions" && own && points.some((q) => q.field === "project" && q.spans.some((s) => s.start < p.at!.end && s.end >= p.at!.end && s.start - p.at!.start < 15))) continue;
    // "Photo gallery and admission form": the AI read these words as functions, and nothing in them says "page".
    else if (p.field === "pages" && kind !== "other" && !PAGE.test(en(p.quote)) && read.some((s) => overlaps(s, p.at!))) continue;
    else if (!done.has(p.field)) take(p, true);
    // A second language is a lot of work, and it is easily overlooked at the end of a list.
    else if (p.field === "functions" && (only(IN_LANGUAGES, en(p.quote)) || only(LANGUAGES, en(p.quote))) && !read.some((s) => overlaps(s, p.at!))) take(p, true);
    // The AI listed no function at all, only "50 products" as pages, and that was moved here. So there may be more of them.
    else if (p.field === "functions" && !listed && !read.some((s) => overlaps(s, p.at!))) take(p, true);
    // The AI gave one date and the message has another one: a clash that nobody should miss.
    else if (read.some((s) => overlaps(s, p.at!))) continue;
    // "Guests pay when they arrive, so no online payment": the AI listed only the no. The other half counts too.
    else if (MANY.has(p.field) && points.filter((q) => q.field === p.field).every((q) => q.excluded)) take(p, true);
    else if (p.field === "deadline" && DATE.test(p.quote)) take(p, "Another date in the message");
    // "Maybe an app later" must not vanish because the AI did not list it.
    else if (/\b(?:maybe|perhaps|might)\b/i.test(en(p.quote))) take(p);
  }

  // Vague words and a site to copy are found by code every time, whoever read the message.
  points = vagueStyle(text, seen, aims(points), kind);
  for (const s of comparisons(seen.out).map((x) => seen.back(x.start, x.end))) if (!points.some((p) => p.field !== "project" && p.spans.some((x) => overlaps(x, s))))
    take({ field: kind === "app" ? "functions" : "look", quote: slice(text, s), at: s, by: "rules" });
  points.push(...untestable(text, seen, points, kind), ...hurry(text, seen, points, kind, all));

  // The AI may guess that "something nice for our restaurant" is a website. The client did not say so.
  const about = points.find((p) => p.field === "project" && p.label === "confirmed");
  if (about && !project && !/\b(?:android|ios|iphone|(?:play|app) ?store)\b/i.test(seen.out) && !names(en(about.quotes.join(" "))) && (kind !== "other" || /\b(?:something|anything|stuff|help|it|this)\b/i.test(about.quotes.join(" ")))) { about.label = "unclear"; about.why = NO_THING; }

  points = corrected(points, text, all);
  conflicts(points, text);
  // "Fees online bhar sake" is about paying. Once is enough.
  points = points.filter((p) => !(p.field === "functions" && p.label === "confirmed" && points.some((q) => q.field === "payments" && q.label === "confirmed" && !q.excluded === !p.excluded && covers(p.spans, q.spans))));

  const { points: full, questions } = complete(unsettle(points, from, kind), text, kind);
  return { kind, engine: ai ? "ai" : "rules", points: full, questions, suggested: ai?.proposals.length ?? 0, raw: ai?.proposals.map(({ field, quote, value, stance }) => ({ field, quote, value, stance })), rejected, downgraded };
}

/** The client's words without what they refused: "No online booking" must not lead to a question about payments. */
function wanted(points: Point[], text: string): string {
  const left = points.filter((p) => p.excluded).flatMap((p) => p.spans).reduce((t, s) => t.slice(0, s.start) + " ".repeat(s.end - s.start) + t.slice(s.end), text);
  return languageOf(text) === "en" ? left : view(left).out;
}
export const writesHindi = (text: string) => languageOf(text) === "hi";
export const questionsFor = (points: Point[], text: string, kind: Kind, lang: Lang) => askAll(points, wanted(points, text), kind, lang);

/** The gap check: every decision is accounted for, every time. Runs on the first message and again after each reply. */
export function complete(found: Point[], text: string, kind: Kind): { points: Point[]; questions: Question[] } {
  const points = found.filter((p) => p.label !== "missing"), en = reader(text), left = wanted(points, text);
  const has = (p: Point, re: RegExp) => p.quotes.some((x) => re.test(en(x)));
  if (!points.some((p) => p.field === "project")) points.push({ id: "project-missing", field: "project", title: "Project", label: "missing", spans: [], quotes: [], why: "", by: "gap" });
  for (const d of DECISIONS) if (INFO[d].kinds.includes(kind)) for (const title of gaps(d, points, left, kind, has, en))
    points.push({ id: `${d}-missing${title === titleOf(d, kind) ? "" : `-${title}`}`, field: d, title, label: "missing", spans: [], quotes: [], why: "", by: "gap" });

  for (const p of points) if (p.field === "content" && p.label !== "missing" && !p.asked && !p.excluded && kind !== "other") {
    const t = has(p, TEXT_PART), i = pictures(p, has);
    p.title = t === i ? "Text and images" : t ? "Page text" : "Images";
  }
  const order = (p: Point) => (p.field === "project" ? -1 : p.excluded ? 99 : DECISIONS.indexOf(p.field as Decision));
  points.sort((a, b) => order(a) - order(b) || (a.spans[0]?.start ?? 1e9) - (b.spans[0]?.start ?? 1e9));
  return { points, questions: askAll(points, left, kind, writesHindi(text) ? "hi" : "en") };
}

type Has = (p: Point, re: RegExp) => boolean;
/** "Content" can mean the text and the photos, but nobody writes a photo. */
const pictures = (p: Point, has: Has) => has(p, IMAGE_PART) && (!has(p, /\bwrit(?:e|es|ten|ing)\b/i) || has(p, /\b(?:images?|photos?|pictures?|pics|logos?|graphics|videos?)\b/i));
const STRICT = { unclear: 2, confirmed: 1, missing: 0 };
/** Two readings of the same words: keep the stricter label, and the longer quote when the labels agree. */
function join(points: Point[], n: Point): Point[] {
  const clash = points.find((p) => p.field === n.field && p.spans.some((a) => n.spans.some((b) => overlaps(a, b))));
  if (!clash) return n.field === "project" && points.some((p) => p.field === "project") ? points : [...points, n];
  const size = (p: Point) => p.quotes.join("").length;
  const keepNew = STRICT[n.label] > STRICT[clash.label] || (n.label === clash.label && !clash.excluded && (n.excluded || size(n) > size(clash)) && size(n) < 200);
  return keepNew ? points.map((p) => (p === clash ? n : p)) : points;
}

/** What a phrase comes to, so that "Rs 25,000" and "25k" are the same answer and "10 Feb" and "20 Feb" are not. */
export function valueOf(field: Field, quotes: string[], text: string): string {
  const words = reader(text)(quotes.join(" "));
  if (field === "pages") return [...(words.match(/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[\s-]*(?:\w+\s){0,2}?(?:pages?|screens?)\b/i) ?? [])].flatMap(numbersIn).join();
  if (field === "budget") return numberForms(words).map((x) => x.at(-1)).join();
  // "15 February 2027", "Feb 15" and "15/2/2027" are one day.
  const M = "jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec", day = words.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?(${M})[a-z]*\\.?,?\\s*(20\\d\\d)?`, "i")), turned = words.match(new RegExp(`\\b(${M})[a-z]*\\.?\\s*(\\d{1,2})(?:st|nd|rd|th)?\\b,?\\s*(20\\d\\d)?`, "i"));
  const [, d, m, y] = day ?? (turned ? ["", turned[2], turned[1], turned[3]] : []), figures = words.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d\d|\d\d)\b/);
  if (d && !/\d\s*(?:-|–|to)\s*\d/.test(words)) return `${Number(d)}${m.toLowerCase()}${y ?? ""}`;
  if (figures && Number(figures[2]) <= 12) return `${Number(figures[1])}${M.split("|")[Number(figures[2]) - 1]}${figures[3].length === 2 ? "20" : ""}${figures[3]}`;
  return words.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/^.*?(?=\d)/, "");
}
/** "15 February" says the same as "15 February 2027". The other answer only left the year out. */
export const sameValue = (field: Field, a: string, b: string) => a === b || (field === "deadline" && a !== "" && b !== "" && (a.replace(/20\d\d$/, "") === b || b.replace(/20\d\d$/, "") === a));
const CORRECTS = /\b(?:actually|sorry|no,? wait|i mean|correction|instead|on second thought|make (?:it|that)|change (?:it|that|this))\b/i;
/** "5 pages. Actually make it 7 pages": the last words count, and the old ones stay visible beside them. */
function corrected(points: Point[], text: string, all: Span[]): Point[] {
  for (const field of ["pages", "deadline", "budget"] as const) {
    const value = (p: Point) => valueOf(field, p.quotes, text);
    const said = points.filter((p) => p.field === field && p.label !== "missing" && !p.excluded && value(p)).sort((a, b) => a.spans[0].start - b.spans[0].start), last = said.at(-1);
    if (!last || !CORRECTS.test(slice(text, clauseOf(text, last.spans[0], all)))) continue;
    const old = said.filter((p) => !sameValue(field, value(p), value(last)));
    if (!old.length) continue;
    last.was = old.flatMap((p) => p.quotes);
    points = points.filter((p) => !old.includes(p));
  }
  return points;
}
export const CLASH = "Two different answers in the message";
/** Two different answers to a question that can only have one. */
function conflicts(points: Point[], text: string) {
  for (const field of ["pages", "deadline", "budget"] as const) {
    const said = points.filter((p) => p.field === field && p.label === "confirmed" && !p.excluded), value = (p: Point) => valueOf(field, p.quotes, text);
    if (said.some((p) => value(p) && said.some((q) => value(q) && !sameValue(field, value(p), value(q))))) for (const p of said) if (value(p)) { p.label = "unclear"; p.why = CLASH; }
  }
}

/** Which parts of a decision are still open. */
function gaps(d: Decision, points: Point[], text: string, kind: Kind, has: Has, en: English): string[] {
  const mine = points.filter((p) => p.field === d), full = titleOf(d, kind);
  if (d === "content") {
    if (mine.some((p) => p.label === "unclear")) return [];
    // For an answer such as "me", the question says whether it is about the text or the images.
    const about = (p: Point, name: RegExp, said: boolean) => (p.asked && !p.agreed ? name.test(p.title) : said);
    const words = mine.some((p) => about(p, /text/i, has(p, TEXT_PART))), images = mine.some((p) => about(p, /images/i, pictures(p, has)));
    if (kind === "other") return mine.length ? [] : [full];
    return words && images ? [] : words ? ["Images"] : images ? ["Page text"] : [full];
  }
  if (d === "payments") {
    if (mine.some((p) => p.asked && p.label === "confirmed")) return [];
    const pay = mine.some((p) => has(p, PAY)), login = mine.some((p) => has(p, LOGIN));
    if (pay || (login && !SELLS.test(text))) return [];
    return [SELLS.test(text) ? "Payment" : full];
  }
  if (d === "functions" && mine.length && mine.every((p) => p.label === "confirmed" && (p.excluded || has(p, ATTRIBUTE) && p.quotes.every((x) => x.length < 40))))
    return ["What it must do"]; // "responsive" or "no blog" does not say what the site is for
  if (d === "pages" && kind === "site" && mine.length && !mine.some((p) => p.label === "unclear")) {
    // "5 pages" says how many, but not which ones.
    const said = mine.flatMap((p) => p.quotes).join(" ");
    if (mine.some((p) => p.was?.some((w) => pageNames(en(w)).length > 1)) && PAGE_COUNT.test(en(said))) return keptPages(mine).length ? [] : ["Page names"];
    const only = mine.some((p) => p.asked && /^\D*\d{1,2}\D*$/.test(p.quotes.join(" ")));
    return (PAGE_COUNT.test(en(said)) || only) && !ONE_PAGE.test(said) && !pageNames(en(said)).length ? ["Page names"] : [];
  }
  return mine.length ? [] : [d === "functions" ? "What it must do" : full];
}
