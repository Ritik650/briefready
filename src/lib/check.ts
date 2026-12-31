import { DATE, DAY_OF, EVENT_DAY, FIRST_LOOK, gapIn, HINDI_EVENT, HOW_OFTEN, pageNames, SELF_EDIT, titleOf } from "./decisions";
import { gloss, plain } from "./hindi";
import { clauseOf, clauses, locate, locateParts, locateRest, sentences, slice, tidy } from "./text";
import type { Field, Kind, Point, Proposal, Rejected, Span } from "./types";
import { BRANDS, daysIn, HAVE_NOT, HEDGE, languageOf, NEGATE, NOT_A_NO, NUM, numberForms, numbersIn, REFUSE, REMOVE, VAGUE } from "./words";

/** "Don't know if website or Instagram is better". */
export const UNSURE_WHAT = /\b(?:(?:not|un)(?: \w+)? ?sure|don['’]?t (?:\w+ )?know|do not know|no idea|confused|can['’]?t decide|undecided) (?:exactly |about )?(?:if|whether|what|which|between)\b/i;
export const TAKEN_BACK = "Taken back later in the message";
export const NOT_READ = "Not in English or Hindi, so please check this one yourself";
/** Decisions where the sentence around a short quote may hold the answer. */
const WIDEN = new Set<Field>(["content", "deadline", "done", "payments", "budget", "hosting", "aftercare"]);
const AFTER_ONLY = /^(?:not (?:\w+ )?(?:need|want|requir|necess|import|includ)|isn'?t|is not|aren'?t|are not)/i;
/** "Around 50 products", "Rs 40,000 or so": an estimate of a number, which is no doubt about the thing. */
const ESTIMATE = new RegExp(`\\b(?:around|about|roughly|approx(?:imately)?)\\b(?=\\.?\\s*(?:(?:rs\\.?|inr|₹|\\$|usd|€|£|a|the|max(?:imum)?)\\s*)?(?:\\d|${NUM}\\b))|(?<=\\d\\S*\\s+(?:\\w+\\s+)?)or so\\b`, "i");
/** "Maybe 20 products, a cart": the "maybe" is about the 20, and not about the cart. */
const MAYBE_N = /\b(?:maybe|perhaps|possibly|probably)\b(?=\s+(?:about |around )?\d)/gi;
/** "Not now, maybe later": the client has decided about now. */
const LATER = /^(?:maybe|perhaps|possibly|probably|might|later|eventually|someday|in (?:the )?future|not decided)/i;
/** Fields where a bare word in a list may still be refused at the end of it: "login, blog kuch nahi chahiye". */
const REFUSABLE = new Set<Field>(["functions", "payments", "platform", "look", "content", "aftercare", "hosting"]);

/** "Our current site is on Wix". */
const NOW = /\b(?:current(?:ly)?|existing|old|present|right now|at the moment)\b[^.!?\n]*$/i;

/** Words that may stand between a thing and its "nahi": "login ka option bhi abhi nahi chahiye". */
const LINK = /^(?:of|also|now|some|only|for|to|the|a|it|that|option|system|feature|features?|button|page|section|and|such|very|is|all|sab|dono|both|type|jais[aie]|part|thing|jhanjhat|chakkar|tension|must|be|have|can|do|on|in|with|must)$/i;

/** "For 3 months": how long a service runs. */
const RUNS = new RegExp(`^for (?:the (?:next|first) |about |around )?(?:${NUM}|an?|a few|some)[\\s-]+(?:\\w+ )?(?:weeks?|months?|years?)$`, "i");
/** "He will send it in 3 days" is about the text or the photos. */
const THEY_SEND = /\b(?:i|we|he|she|they|(?:my|our|the) \w+)(?: will|['’]ll| can| shall| is going to| are going to) (?:\w+ )?(?:send|share|give|provide|bring|e?mail|whats ?app|upload|supply)\b/i;
const BEFORE = /\b(?:before|by|until|till|in time for|ahead of) (?:(?:the|our|my|this) )?(?:\w+ ){0,2}?(?:on|of|from) (?:the )?\d/i;
/** "Add dark mode to our existing React app": the new part is built where the old one is. */
const EXTENDS = /\b(?:add|put|integrate|build|finish|complete|fix|extend|improve|update|connect)\w*\b[^.!?\n]{0,70}\b(?:to|into|in|on|for|of|with) (?:our|my|the|an?) (?:\w+ )?(?:existing|current)\b/i;
/** "It runs on WordPress and we want to keep it." */
const STAYS = /\b(?:keep(?:ing)? (?:it|this|that|using)|stay(?:ing)? (?:on|with)|stick(?:ing)? (?:with|to)|leave it (?:there|on))\b/i;

interface Hit { word: string; start: number; end: number }
/** Does a "not" or "maybe" in the clause reach the quote? Before it: yes. After it: only "X is not needed". */
function reach(re: RegExp, clause: string, from: number, to: number, after: RegExp | "any", far = 3): Hit | null {
  for (const m of clause.matchAll(new RegExp(re.source, "gi"))) {
    const a = m.index, b = a + m[0].length, hit = { word: m[0], start: a, end: b };
    const gap = (x: number, y: number) => clause.slice(x, y).split(/\s+/).filter(Boolean).length;
    if (a < to && (b > from || gap(b, from) <= 7)) return hit;
    if (a >= to && gap(to, a) <= far && !/[,;:]/.test(clause.slice(to, a)) && (after === "any" || after.test(m[0]))) return hit;
  }
  return null;
}

/** "Make my website better" is the whole job. "Website better" would be no English. */
const BETTER = /^\W*(?:please |pls |can you )?(?:make|get) (?:my|our|the|this) [^.!?\n]{2,40}? (?:better|faster|nicer|prettier|modern|new again|responsive|professional|look [^.!?\n]{3,20}|work[^.!?\n]{0,20})\W*$/i;

/** "Our website is slow and crashes": the client says what is wrong, and that is the job. */
export const BROKEN = /\b(?:(?:web ?site|site|page|app|store|shop|checkout|form|login|it) (?:is|are|keeps?|does(?: not|n['’]?t)|has|gets|got|was|crashes|breaks|hangs|stopped)|(?:fix|repair|solve|debug)\w* .{0,40}\b(?:bugs?|errors?|issues?|problems?|crash\w*))\b/i;
const HAS_ONE = /^\W*(?:i|we)(?:['’]ve)? (?:already |currently |now )?(?:have|got|own|run) (?:already )?(?:an?|our|my|one|the) (?:\w+ ){0,2}(?:web ?site|site|app|store|shop|blog|page)\b/i;

/** "Build a modern website for our bakery, like X" is a "website for our bakery". The rest belongs to other decisions. */
function trimProject(text: string, s: Span): Span {
  const said = slice(text, s);
  if (BETTER.test(said) || /^\W*(?:my|our) (?:\w+ )?\w+ (?:set up|fixed|repaired|redesigned|redone|updated|rebuilt|moved|migrated)\W*$|^\W*(?:my|our|the) (?:\w+ ){1,3}(?:wants?|needs?|requires?|is looking for)\b/i.test(said)) return s;
  // "Our website is slow and crashes. Please fix it.", "I have a website but I want to add a blog": the job is in the words that follow.
  const line = sentences(text).find((x) => x.start <= s.start && x.end >= s.end);
  // The keyword rules find "website" alone, and the rest of the line says what is wrong with it.
  const broken = !!line && (BROKEN.test(said) || (/^\W*(?:my|our|the) (?:\w+ )?$/i.test(text.slice(line.start, s.start)) && BROKEN.test(slice(text, line))));
  if (line && (broken || HAS_ONE.test(said))) {
    const next = broken ? sentences(text).find((x) => x.start >= line.end && /^\W*(?:please |pls |can you |could you |kindly )*(?:fix|repair|solve|help|sort|look into)\b/i.test(slice(text, x)) && slice(text, x).split(/\s+/).length < 9) : undefined;
    const wide = { start: line.start, end: (next && text.slice(line.end, next.start).trim().length < 3 ? next : line).end };
    if (slice(text, wide).split(/\s+/).length <= 24) return wide;
  }
  let { start, end } = s;
  const cut = slice(text, s).search(/,\s|(?<!\bwould|['’]d)\s(?:like|similar to|but)\s/i);
  if (cut > 0) end = start + cut;
  // "Mujhe apne boutique ke liye website chahiye": who asks and the "chahiye" say nothing about the project.
  start += text.slice(start, end).match(/^(?:(?:hi|hello|bhai|sir|mujhe|mujhko|muje|meko|mereko|hame|hume|humein|hamein|hum|main|mai|मुझे|हमें|मैं|हम)[\s,]+)+/iu)?.[0].length ?? 0;
  end -= text.slice(start, end).match(/\s+(?:chahi?y?en?|chaiy?e|chiye|banw?an[aie](?: (?:hai|h|he))?|चाहिए|चाहिये|बनवान[ीाे](?: है)?|बनान[ीाे](?: है)?)[\s.!।]*$/iu)?.[0].length ?? 0;
  end -= text.slice(start, end).match(/[\s,]+(?:please|pls|plz|thanks?|thank you|sir|ji)[\s.!]*$/i)?.[0].length ?? 0;
  for (let again = true; again; ) {
    again = false;
    const rest = text.slice(start, end), vague = VAGUE.map((v) => rest.match(v.test)).find((m) => m?.index === 0);
    // "professional website" is vague, but "website" has to stay.
    const noun = vague?.[0].search(/\b(?:web ?site|site|page|store|landing|design)/i) ?? -1;
    const skip = rest.match(/^(?:(?:(?:(?:i|we)(?:['’]d like| would like| am looking for| are looking for)?|turn (?:it|this|them) into|looking for|(?:need|want|build|make|create)(?: (?:me|us))?)(?= (?:to )?(?:an?|the|our|my|need|want|build|make|create)\b)|to(?= (?:create|build|make|design|develop|have|get)\b)|(?:have|get)(?= an?\b)|(?:need|want|build|make|create)(?: (?:me|us))?|(?:design|develop)(?= (?:an?|the|our|my)\b)|an?|ek|एक|the|our|my|very|and|really|looking|s[ia](?= (?:web|site|app)))\s+|[\s,]+)/i)?.[0].length ?? (noun >= 0 ? noun : vague?.[0].length) ?? 0;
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
  // "Finish the dashboard" from "finish the login and the dashboard": the thing itself is in the message, and so is the verb before it.
  if (!found.length && p.field !== "project") found.push(...locateRest(p.quote, readable, all));
  const joined = found.length || p.field === "project" ? [] : locateParts(p.quote, readable);
  const spans = (found.length ? found : joined).map((s) => tidy(text, p.field === "project" ? trimProject(text, s) : s)).filter((s) => s.end > s.start);
  if (!spans.length) return { field: p.field, quote: p.quote, why: "These words are not in the message" };

  const whole = clauseOf(text, spans[0], all);
  // "link it" means nothing on its own, so show the thought it belongs to.
  if (spans.length === 1 && /^(?:[\w']+ ){0,2}(?:it|this|that|them|these|those)$/i.test(slice(text, spans[0]))) spans[0] = tidy(text, whole);
  // "That I can change myself" belongs to the page it is about: "an offers page that I can change myself".
  if (spans.length === 1 && p.field === "functions" && /^(?:that|which|where|whose|on|with)\s/i.test(slice(text, spans[0])) && slice(text, whole).split(/\s+/).length <= 14) spans[0] = tidy(text, { start: whole.start, end: Math.max(spans[0].end, whole.start) });
  const point = (label: Point["label"], why: string, over: Partial<Point> = {}): Point => {
    const at = over.spans ?? spans;
    return { id: `${p.field}-${at[0].start}`, field: p.field, title: titleOf(p.field, kind), label, spans: at, quotes: at.map((s) => slice(text, s)), why, by: p.by, ...over };
  };

  if (joined.length) return point("unclear", "Put together from separate lines, so please check");

  // The whole thought around the quote, unless the text has no full stops and the "thought" is half the message.
  const thought = (): Span[] => { const x = tidy(text, whole); return x.end - x.start > 280 ? spans : [x]; };

  // Hindi is read through the phrase book: "login nahi chahiye" is checked as "login not needed".
  const own = slice(text, whole), language = languageOf(own, text), hindi = language === "hi", book = hindi ? gloss(own) : plain(own);
  const words = (at: Span[]) => at.map((x) => (x.start < whole.start || x.end > whole.end ? slice(text, x) : book.out.slice(book.to(x.start - whole.start), book.to(x.end - whole.start, true)))).join(" ");
  const theirs = (h: Hit): Span => { const x = book.back(h.start, h.end); return { start: whole.start + x.start, end: whole.start + x.end }; };

  // 2 and 3. Read the whole clause around the quote for a hidden "maybe" or a lost "not".
  const blank = (m: string) => "_".repeat(m.length);
  let clause = book.out.replace(NOT_A_NO, blank);
  // "So I can update it myself in the future" is a wish without a doubt.
  clause = clause.replace(new RegExp(`\\bsomething(?= (?:like|similar to) (?:${BRANDS})\\b)`, "gi"), blank); // "Something like Airbnb" names a model, it is no doubt
  if (SELF_EDIT.test(clause)) clause = clause.replace(/\b(?:in (?:the )?future|later(?: on)?)\b/gi, blank);
  const from = book.to(spans[0].start - whole.start), to = book.to(spans[0].end - whole.start, true);
  // "Around 50 products, payment gateway": the "around" is about the number behind it, and about nothing else on the list. It leaves a number of pages or a date open, but 50 products are clear enough.
  const loose = p.field === "pages" || p.field === "deadline", before = clause;
  clause = clause.replace(new RegExp(ESTIMATE.source, "gi"), (m, at: number) => (loose && !/[,;]/.test(at < from ? before.slice(at, from) : before.slice(to, at)) ? m : blank(m)));
  clause = clause.replace(MAYBE_N, (m, at: number) => (at < from && /[,;]/.test(before.slice(at, from))) || (!loose && /^\s+(?:about |around )?\d{2}/.test(before.slice(at + m.length))) ? blank(m) : m);
  // In Hindi the "no" stands at the end: "login aur payment nahi chahiye".
  const far = hindi ? 6 : 3, hedge = p.field === "project" ? null : reach(HEDGE, clause, from, to, "any", far);
  const refused = p.field === "project" ? null : reach(REFUSE, clause, from, to, hindi ? "any" : AFTER_ONLY, far);
  // "5 page ki login nahi chahiye": the "nahi" is about the login, the word right before it. Then the pages are not refused, but not safe either.
  const near = !hindi || !refused || refused.start < to || clause.slice(to, refused.start).split(/\s+/).every((w, i) => !w || LINK.test(w) || (i < 4 && /^\s*(?:,|and\b|or\b)/i.test(clause.slice(to))));
  const no = near ? refused : null;
  if (no && LATER.test(clause.slice(no.end).match(HEDGE)?.[0] ?? "")) return point("confirmed", "Not now, maybe later", { excluded: true, title: "Not now", spans: thought() });
  if (hedge) {
    const at = theirs(hedge);
    return point("unclear", `The client is not sure (“${slice(text, at).toLowerCase()}”)`, { spans: [tidy(text, { start: Math.min(spans[0].start, at.start), end: Math.max(spans[0].end, at.end) })] });
  }
  // "We have the copy, design is up to you" leaves the design to you, and not the copy.
  const free = clause.match(/[^,;]*\b(?:up to you|your call)\b/i), theirCall = !!free && free.index! < to && free.index! + free[0].length > from && (p.field === "look" || !/\b(?:design|look|style|theme|colou?rs?|layout)\b/i.test(free[0]));
  if (p.field !== "platform" && p.field !== "project" && (theirCall || /\byou decide\b/i.test(clause))) return point("unclear", "The client leaves this to you, so agree on it first", { spans: thought() });
  if (reach(HAVE_NOT, clause, from, to, hindi ? "any" : /^$/, far) && !/\bneed|\bwant/i.test(clause)) return point("unclear", p.field === "budget" ? "No figure given" : "The client does not have this yet", { spans: thought() });
  if (no && hindi && !REFUSABLE.has(p.field) && p.field !== "pages") return point("unclear", gapIn(p.field, words(spans), kind, hindi) ?? "This may be a no, so please check", { spans: thought() });
  if (no) return hindi && p.stance === "wants"
    ? point("unclear", "This may be a no, so please check", { spans: thought() })
    : point("confirmed", "The client said no to this", { excluded: true, title: "Not needed", spans: thought() });
  // "Serious, not flashy": the AI took "not flashy" as a no, and the words say so themselves.
  if (p.stance === "refuses" && p.field !== "project" && !hindi && /^(?:not|nothing|never)\s+(?:\S+\s*){1,5}$/i.test(slice(text, spans[0]))) {
    // "Not for images" alone does not say what: "You may use AI for writing but not for images" does.
    const line = /^not (?:for|in|on|with|to|by|from|as)\b/i.test(slice(text, spans[0])) ? sentences(text).find((x) => x.start <= whole.start && x.end >= whole.end) : undefined;
    if (line && slice(text, line).trim().split(/\s+/).length <= 18) return point("confirmed", "The client said no to this", { excluded: true, title: "Not needed", spans: [tidy(text, line)] });
    return point("confirmed", "The client said no to this", { excluded: true, title: "Not needed", ...(!/[,;]/.test(own) && own.trim().split(/\s+/).length < 9 && { spans: thought() }) });
  }
  const not = p.field === "project" ? null : refused ?? reach(NEGATE, clause, from, to, hindi ? "any" : /^$/, far);
  if (not) return point("unclear", gapIn(p.field, words(spans), kind, hindi) ?? `The sentence around it says “${hindi ? slice(text, theirs(not)).toLowerCase() : "not"}”`, { spans: thought() });
  // "The blog" from "Remove the blog" would say the opposite, so the whole thought is shown.
  const gone = p.field === "project" ? null : reach(REMOVE, clause, from, to, hindi ? "any" : /^$/, far);
  if (gone && hindi && kind !== "other") return point("confirmed", "The client said no to this", { excluded: true, title: "Not needed", spans: thought() });
  if (gone && (gone.end <= from || gone.start >= to)) {
    // "Fix the header, change the phone number and remove the team page": only the last part is about the page.
    const [full] = thought(), wide = !hindi && gone.end <= from && full !== spans[0] ? tidy(text, { start: whole.start + gone.start, end: spans[0].end }) : full;
    return wide === spans[0] ? point("unclear", `The sentence around it says “${gone.word.toLowerCase()}”`) : check({ ...p, quote: own, at: wide, value: "" }, text, kind, readable, all);
  }
  if (REFUSABLE.has(p.field) && refusedAfter(text, whole)) return point("unclear", "The “no” after it may mean this too");

  // The checks above read English and Hindi. In another language a "no" could hide in plain sight.
  if (p.field !== "project" && language === "other") return point("unclear", NOT_READ, own.split(/\s+/).length <= 8 ? { spans: thought() } : {});

  const day = p.field === "deadline" && clause.match(DAY_OF);
  if (day) return point("unclear", "The day of the event, not the day you need this", { spans: [tidy(text, theirs({ word: day[0], start: day.index!, end: day.index! + day[0].length }))] });
  // "Before the camp on 2 February" does say when.
  if (p.field === "deadline" && !BEFORE.test(clause) && (EVENT_DAY.test(clause) || (hindi && eventDay(clause, from, to)))) return point("unclear", "The day of the event, not the day you need this", { spans: thought() });

  if (p.field === "deadline" && THEY_SEND.test(clause)) return point("unclear", "The day they send you something, not the day it is due", { spans: thought() });
  if (p.field === "deadline" && FIRST_LOOK.test(clause)) return point("unclear", "The day of a first look, not the day it must be finished", { spans: thought() });
  if (p.field === "deadline" && RUNS.test(slice(text, spans[0]))) return point("unclear", "Says how long it runs, not when it is due");
  if (p.field === "deadline" && HOW_OFTEN.test(clause) && !DATE.test(clause)) return point("unclear", "Says how often, not when it is due", { spans: thought() });

  // 4. The words must answer the decision they are filed under, and not only with a vague word.
  let said = words(spans);
  // "WordPress pe hai abhi" is where the site is now.
  let gap = p.listed ? null : gapIn(p.field, said, kind, hindi) ?? (p.field === "platform" && (hindi ? /\bon is\b/i.test(clause) : NOW.test(clause.slice(0, from)) && !/\b(?:to|into)\s+$/i.test(clause.slice(0, from))) ? "Says what is there now, not what to use" : null);
  if (p.field === "platform" && /there now/.test(gap ?? "")) {
    const line = sentences(text).find((x) => x.start <= whole.start && x.end >= whole.end);
    if (EXTENDS.test(clause)) gap = null;
    else if (line && STAYS.test(text.slice(whole.end, line.end))) { gap = null; spans.splice(0, spans.length, tidy(text, { start: whole.start, end: line.end })); }
  }
  // "Website for customers" from "app for delivery boys, website for customers to track parcels": the rest of the item says what it does.
  if (gap && p.field === "functions" && !hindi && /^(?:an? |the )?(?:\w+ )?(?:app|web ?site|portal|dashboard|panel)\b/i.test(slice(text, spans[0]))) {
    const before = text.slice(whole.start, spans[0].start), after = text.slice(spans[0].end, whole.end), item = tidy(text, { start: whole.start + Math.max(before.lastIndexOf(","), before.lastIndexOf(";")) + 1, end: spans[0].end + (after.search(/[,;]/) < 0 ? after.length : after.search(/[,;]/)) });
    if (item.start < spans[0].start !== item.end > spans[0].end && slice(text, item).split(/\s+/).length < 11 && !gapIn("functions", slice(text, item), kind)) { gap = null; spans.splice(0, spans.length, item); said = slice(text, item); }
  }
  // "Fast" alone says little. "We want to launch fast" is what the client wrote.
  if (gap && p.field === "deadline" && !/\s/.test(slice(text, spans[0])) && own.trim().split(/\s+/).length <= 8) return point("unclear", gap, { spans: thought() });
  if (gap) {
    // The quote may be too short: "product photos" from "I will send product photos". Then show the whole thought.
    const wider = tidy(text, whole), sentence = words([wider]);
    if (!WIDEN.has(p.field) || sentence.split(/\s+/).length > 20 || gapIn(p.field, sentence, kind, hindi)) return point("unclear", gap);
    spans.splice(0, spans.length, wider);
    said = sentence;
  }

  // 5. No number may be added. The AI's own wording is never shown, but a wrong number means it misread the phrase.
  // A year from another line is fine: "1 February" in a message that also says "10 February 2027".
  const seen = `${said} ; ${spans.map((x) => slice(text, x)).join(" ")}`, known = [...numberForms(seen).flat(), ...daysIn(seen), ...(p.field === "pages" ? [String(pageNames(said).length)] : [])];
  // "40k now and 20k after launch" is 60k together.
  if (p.field === "budget") { const sums = numberForms(said).map((f) => Number(f.at(-1))), total = sums.reduce((a, b) => a + b, 0); if (sums.length === 2) known.push(String(total), String(total / 1000)); }
  const added = numberForms(p.value ?? "").find((forms) => !forms.some((n) => known.includes(n) || (/^20\d\d$/.test(n) && numbersIn(text).includes(n))));
  if (added) return point("unclear", `The AI read “${added[0]}” here, but the client did not write it`);

  if (p.field === "project" && (p.stance === "unsure" || UNSURE_WHAT.test(said))) return point("unclear", "The client is not sure what they need");
  // 6. The AI also says if the client wants this, refuses it or is unsure. When the two readings differ, a person decides.
  if (p.field !== "project" && p.stance === "refuses") return point("unclear", "This may be a no, so please check");
  // "Can you do it for 8000?" is an offer.
  if (p.field === "budget" && /\b(?:can|could|would|will) (?:you|u|it|this|we|someone|anyone)\b[^.!?\n]{0,40}\b(?:for|in|under|within|at)\s+\D{0,4}\d/i.test(clause)) return point("confirmed", "The client’s exact words");
  if (p.field !== "project" && p.stance === "unsure" && (clause === before || p.field === "budget")) return point("unclear", "The client may not be sure, so please check");
  return point("confirmed", "The client’s exact words");
}

/** "Shaadi 20 February ko hai": the date right after an event is the day of the event. */
function eventDay(clause: string, from: number, to: number): boolean {
  const date = clause.slice(from, to).match(DATE);
  if (!date) return false;
  const at = from + date.index!;
  return HINDI_EVENT.test(clause.slice(0, at)) && /^\s*(?:to |of |on )?is\b/i.test(clause.slice(at + date[0].length));
}

/** "Login, blog kuch nahi chahiye": the bare word before the comma may be refused as well. */
function refusedAfter(text: string, whole: Span): boolean {
  const own = slice(text, whole), all = sentences(text).find((x) => x.start <= whole.start && x.end >= whole.end);
  const rest = all ? text.slice(whole.end, all.end) : "";
  if (!/^\s*,/.test(rest) || own.trim().split(/\s+/).length > 3 || /\d/.test(own) || languageOf(slice(text, all!), text) !== "hi") return false;
  if (/\b(?:must|have|needed|can|is|make|want|will)\b/i.test(gloss(own).out)) return false; // it has a verb of its own
  const next = gloss(rest).out;
  return new RegExp(REFUSE.source, "i").test(next) && next.trim().split(/\s+/).length <= 7;
}

export const isPoint = (x: Point | Rejected): x is Point => "label" in x;
