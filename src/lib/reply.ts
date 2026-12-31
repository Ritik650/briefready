import { answerPoint, type Asked, chatAnswers, onlyYesOrNo, SENDS, speaksOf, splitAnswers, tapPoints } from "./answers";
import { type Chat, clientIn, clientOnly, readChat } from "./chat";
import { withoutClaim } from "./claim";
import { IMAGE_PART, PAY, pageNames, TEXT_PART, titleOf } from "./decisions";
import { gloss } from "./hindi";
import type { Given } from "./link";
import { bare } from "./questions";
import { CLASH, complete, ONE_READER, review, sameValue, unsettle, valueOf } from "./review";
import { findProject } from "./rules";
import { clauseOf, hideContacts, locate, overlaps, sentences, slice, tidy } from "./text";
import { DECISIONS } from "./types";
import type { Change, Field, Kind, Point, Proposal, Question, Rejected, Review, Source, Span } from "./types";
import { languageOf, REMOVE, SAME_PRICE } from "./words";

/** Decisions with one answer. A newer answer replaces the older one. */
const ONE = new Set<Field>(["pages", "deadline", "budget", "hosting", "audience", "aftercare", "platform"]);
const COMMON = /^(?:need|want|with|that|this|have|will|would|like|please|also|maybe|later|online|should|only|some|site|website|page|pages|needed|wanted|option|system|button|section|feature|from|your|they|them|then|make|just|for|and|the|not|don|dont|yes|now|add|can|our|you|are|but)$/;
/** The words that say what a point is about: "blog" in "no blog for now". */
function keys(p: Point): Set<string> {
  const said = p.quotes.map((q) => (languageOf(q) === "hi" ? gloss(q).out : q)).join(" ").toLowerCase();
  return new Set((said.match(/[\p{L}\p{M}]{3,}/gu) ?? []).map((w) => w.replace(/s$/, "")).filter((w) => !COMMON.test(w)));
}
const alike = (a: Point, b: Point) => { const k = keys(b); return [...keys(a)].some((w) => k.has(w)); };
/** A login can be filed as a function, a payment or a page, so a no to it is looked for in all three. Any other no stays within its own decision. */
const PART = new Set<Field>(["pages", "functions", "payments"]);
const against = (no: Point, n: Point) => (no.field === n.field || (PART.has(no.field) && PART.has(n.field))) && alike(no, n);
const stem = (w: string) => w.replace(/^payments?$/, "pay").replace(/ies$/, "y").replace(/(?<=\w{4})(?:ing|ed)$/, "");
const WHO = /^(?:too|includ|part|come|get|go|receive|see|view|visible|show|shown|display|customer|user|visitor|client|people|guest|member|student|patient|parent|buyer|everyone|able|also|still|just|check|checking|right|okay|thing|please|the?y|he|she|bas?|jaa?ye|aa?ye|jayeg[ai]|sake|saken|hona|bhi|dena|lena|rahe|raha|told|tell|said|say|agre|agree|promis|promise|discuss|mention|decid|decide|talk|already|earlier|before|about|remember|wrote|ask)$/;
/** "Pay online" and "pay when they collect it" share a word, and they are two ways to pay. */
const ONLINE = /\bonline\b|\bupi\b|\bcards?\b|\brazorpay\b|\bpaytm\b|\bg ?pay\b|\bgoogle pay\b|\bphone ?pe\b|\bnet ?banking\b|\bgateway\b|\bstripe\b|\bpaypal\b|ऑनलाइन|यूपीआई/i;
const BY_HAND = /\bcash\b|\bcod\b|\bnagad\b|\bon (?:the )?(?:delivery|arrival|spot|pick[ -]?up|collection)\b|\b(?:receives?|collects?|arrives?|picks? (?:\w+ )?up)\b|\b(?:milne|delivery|aane|pahunchne) (?:par|pe|ke baad)\b|\b(?:shop|store|dukaa?n|counter|clinic|studio|office|desk) (?:par|pe|me|mein)\b|\b(?:at|in) (?:the|our|my) (?:shop|store|counter|clinic|studio|office|desk)\b|नकद|कैश/i;
function payWay(p: Point): "online" | "by hand" | "both" | "" {
  const said = p.quotes.map((q) => `${q} ${languageOf(q) === "hi" ? gloss(q).out : ""}`).join(" ");
  if (p.field !== "payments" && !PAY.test(said)) return "";
  const online = ONLINE.test(said), hand = BY_HAND.test(said);
  return (online && hand) || (/\bboth\b|\bdono\b|दोनों/i.test(said) && PAY.test(p.asked ?? "")) ? "both" : online ? "online" : hand ? "by hand" : "";
}
const PAY_WORDS = /^(?:pay|cash|cod|delivery|collect|receive|arrive|arrival|pick|when|order|milne|take|accept|too)$/;
/** "Customers can order cakes online, right?" asks for nothing that "customers should be able to order cakes online" does not say already. */
export function covers(p: Point, n: Point): boolean {
  const mine = new Set([...keys(p)].map(stem)), asked = [...keys(n)].map(stem).filter((w) => !WHO.test(w)), has = payWay(p), wants = payWay(n);
  if (has && wants && has !== wants) return has === "both" && asked.every((w) => PAY_WORDS.test(w));
  return asked.length > 0 && asked.every((w) => mine.has(w));
}
const words = (p: Point[]) => p.flatMap((x) => x.quotes);
/** In "I said Sameer will send the photos" it is Sameer who sends them. */
const inEnglish = (q: string) => { const own = withoutClaim(q); return languageOf(q) === "hi" ? gloss(own).out : own; };
/** Who sends the text, who gives the yes: "I will write it" and "text main likh dungi" name the same person. "I will send the photos, you write the text" names one for each half. */
function person(p: Point, part = ""): string {
  const bits = part ? p.quotes.flatMap((q) => q.split(/\s*[,;]\s*/)).map(inEnglish) : [], own = bits.filter((b) => (part === "Images" ? IMAGE_PART : TEXT_PART).test(b));
  const said = (own.length ? own : p.quotes.map(inEnglish)).join(" ").toLowerCase(), other = said.match(/\b(?:my|our) (?!own\b|side\b|end\b)(\w+)/)?.[1];
  return other ?? (/\b(?:i|we|me|us|my|our)\b/.test(said) ? "client" : /\byou\b/.test(said) ? "you" : "");
}
/** "Home, Menu, About": a list of pages. Saying no to one of them leaves the others. */
const isList = (p: Point) => p.field === "pages" && p.quotes.flatMap((q) => pageNames(q)).length > 1;
/** "Looks great, thank you!" is kind, and asks for nothing. */
export const PRAISE = /^\W*(?:(?:hi+|hey|hello|wow|ok(?:ay)?|yes|haa?n|thanks?|thank you)[\s,!.]+)*(?:(?:it|this|that|everything|all|the (?:design|site|website|app|brief|page))(?:'s| is| are)? ?)?(?:(?:really|very|so|all) )*(?:looks?|sounds?|seems?|is|are)? ?(?:(?:really|very|so|absolutely|all) )*(?:great|good|nice|perfect|amazing|awesome|lovely|beautiful|excellent|fine|wonderful|cool|badhiya|badiya|mast|sahi)\b(?:[\s,]*(?:thanks?|thank you|work|job|so far|now|to me|yaar|bhai|sir|hai|laga|lag raha hai))*\W*$/i;
/** Which half of the content a point is about. Empty when it speaks of both, like "I will send the photos, you write the text". */
const half = (p: Point) => { const s = p.quotes.map(inEnglish).join(" "); return /^(?:Page text|Images)$/.test(p.title) ? p.title : p.asked || (TEXT_PART.test(s) && IMAGE_PART.test(s)) ? "" : TEXT_PART.test(s) ? "Page text" : "Images"; };

/** "When will you send the first design?" is for you to answer. It asks for no new work. */
const ASKS_YOU = /^\W*(?:(?:hi|hello|hey|ok(?:ay)?|and|so|also|thanks?|thank you|bhai|sir)[\s,.!]+)*(?:when|how (?:long|soon|is|are|was|did)|where|why|who|what(?:'s| is| about| time)|kab|kahan?|kyu?n|kaisa|kaisi)\b/i;
/** "Can you send me the hosting password?" and "the logo is attached" pass something on. They are no part of the site. */
const PASSES_ON = /\b(?:send|share|give|tell|call|show|e?mail|forward) (?:me|us)\b|\b(?:is|are|find) attached\b|\battached (?:is|are|here|the)\b/i;
/** What kind of thing it is. "The site" and "website for our bakery" are the same thing, an app is another one. */
function thing(p: Point): string {
  const said = p.quotes.join(" ").toLowerCase().match(/\b(?:web ?site|web ?page|site|store|shop|portal|page|app|application|logo|brochure|poster|flyer|banner|video|reel|presentation|catalog(?:ue)?|chatbot|bot|software)s?\b/)?.[0].replace(/s$/, "") ?? "";
  return /site|page|store|shop|portal/.test(said) ? "site" : said.startsWith("app") ? "app" : said || "?";
}
const clauseAround = (text: string, p: Point) => slice(text, clauseOf(text, p.spans[0]));
/** "Can we get the source code?" is about the finish line too, and not about who says yes. */
const HANDS_OVER = /\b(?:source|code|repo\w*|figma|files?|documentation|docs?|training|hand\w*[\s-]?over|access|passwords?)\b/i;

/** Put one new point into the brief. The newest words win, and the old ones stay visible beside them. */
function settle(points: Point[], n: Point, text: string, changes: Change[], about?: Point, fresh = new Set<string>(), afterYes = false): Point[] {
  const drop = (gone: Point[], kind: Change["kind"]) => {
    const was = words(gone).filter((w) => !n.quotes.includes(w)), now = { ...n, was: was.length ? was : undefined };
    const said = n.quotes.filter((q) => !(about?.quotes.includes(q))).join("”, “") || n.quotes.join("”, “");
    changes.push({ id: n.id, kind, title: n.title, now: said, was: (was.length ? was : about?.quotes ?? []).join("”, “") || undefined, asked: n.asked });
    return [...points.filter((p) => !gone.includes(p)), now];
  };
  // Two lines of one reply never replace each other: "make it 6 pages, add an FAQ page".
  const same = points.filter((p) => p.field === n.field && !p.excluded && !fresh.has(p.id)), sure = same.filter((p) => p.label === "confirmed"), open = same.filter((p) => p.label === "unclear");
  // "1 Feb is right" answers a question about two dates, so both of them are history now.
  const both = about?.why === CLASH ? points.filter((p) => p.field === about.field && p.why === CLASH) : about ? [about] : [];
  if (about && points.includes(about) && n.label === "confirmed") return drop(both, n.excluded ? "dropped" : "settled");

  if (n.excluded) {
    if (points.some((p) => p.excluded && against(p, n))) return points;
    const near = points.filter((p) => !p.excluded && p.field !== "project" && p.field !== "deadline" && p.field !== "budget" && against(n, p)), gone = near.filter((p) => !isList(p));
    return drop(n.asked && !n.agreed && !near.length ? open : gone, near.length ? "dropped" : "settled");
  }
  if (n.label === "unclear") {
    // "Remove the Gallery page", seen by one reader only: the pages you agreed stay, and this is listed beside them.
    if (afterYes && n.field === "pages" && !valueOf("pages", n.quotes, text)) return [...points, n];
    if (ONE.has(n.field) && sure.length) return sameValue(n.field, valueOf(n.field, words(sure), text), valueOf(n.field, n.quotes, text)) ? points : drop(sure, "reopened");
    // "We'll see" is an answer too. It is listed, so nobody has to wonder where it went.
    if (n.asked && !n.agreed) changes.push({ id: n.id, kind: "open", title: n.title, now: n.quotes.join("”, “"), why: n.why, asked: n.asked });
    if (ONE.has(n.field) || n.asked) return [...points.filter((p) => !open.includes(p)), { ...n, was: words(open).length ? words(open) : undefined }];
    const near = points.filter((p) => p.field === n.field && alike(p, n)), before = [...near.filter((p) => !p.excluded), ...points.filter((p) => p.excluded && against(p, n))];
    // "No login" and now "add a login", but only one reader saw it. The two do not fit together, so a person has to look.
    if (n.why === ONE_READER && before.length && !near.some((p) => p.label === "confirmed" && !p.excluded && covers(p, n))) {
      const old = near.filter((p) => p.label === "unclear");
      changes.push({ id: n.id, kind: "open", title: n.title, now: n.quotes.join("”, “"), was: words(before).join("”, “"), why: n.why });
      return [...points.filter((p) => !old.includes(p)), { ...n, was: words(old).length ? words(old) : undefined }];
    }
    return near.length ? points : [...points, n];
  }
  if (ONE.has(n.field)) {
    const now = valueOf(n.field, n.quotes, text);
    // Seven agreed names are seven pages, so "make it 10" changes them.
    const listed = afterYes && n.field === "pages" ? new Set(sure.flatMap((p) => p.quotes.flatMap((q) => pageNames(q))).map((x) => x.toLowerCase())).size : 0;
    const before = (sure.length ? valueOf(n.field, words(sure), text) : "") || (listed ? String(listed) : "");
    // "Add an FAQ page" comes on top of the pages that are already agreed.
    const agreed = points.filter((p) => p.field === n.field && !p.excluded && p.label === "confirmed");
    if (n.field === "pages" && !now && agreed.some((p) => covers(p, n))) return points;
    if (n.field === "pages" && !now && agreed.some(isList) && !isList(n)) return drop([], "new"); // a page that is not on the list
    if (n.field === "pages" && !now && agreed.length && /\b(?:add|also|extra|plus|another|more|bhi)\b/i.test(clauseAround(text, n))) return drop([], "new");
    // "5 pages" and then "Home, Menu, About…" belong together.
    const names = (p: Point[]) => [...new Set(p.flatMap((x) => x.quotes.flatMap((q) => pageNames(q))).map((x) => x.toLowerCase()))].sort();
    const lists = n.field === "pages" && names(sure).length > 1 && names([n]).length > 1; // two lists of names
    const equal = sameValue(n.field, now, before);
    if (now && equal && !lists && !open.length) return points;
    if (lists && names(sure).join() === names([n]).join() && (!now || !before || equal)) return open.length ? drop(open, "settled") : points;
    if (n.field === "pages" && sure.length && (!now || !before || equal) && !lists) return drop(open, "settled");
    if (sure.length) return equal && (!lists || names(sure).join() === names([n]).join()) ? points : drop([...sure, ...open], "changed");
    return drop(open, "settled");
  }
  const back = points.filter((p) => p.excluded && against(p, n)); // "no login" and then "add a login for staff"
  if (back.length) return drop(back, "changed");
  if (n.field === "content") {
    const part = half(n), mine = same.filter((p) => !half(p) || !part || half(p) === part), settled = mine.filter((p) => p.label === "confirmed");
    if (settled.some((p) => p.quotes.join() === n.quotes.join() || (person(n) !== "" ? person(p, part) === person(n) : covers(p, n)))) return points;
    // "I will send both", and now "please find the photos": the text is still theirs.
    const rest = part ? settled.filter((p) => !half(p)).map((p) => ({ ...p, id: `${p.id}-rest`, title: part === "Images" ? "Page text" : "Images" })) : [];
    return [...drop(mine, settled.length ? "changed" : "settled"), ...rest];
  }
  // Who gives the final yes. The keyword rules find "final yes" and nothing more, so whose yes it is stands around it.
  const yes = n.field === "done" ? (n.by === "rules" ? clauseAround(text, n) : n.quotes.join(" ")) : "", theirs = sure.filter((p) => person(p) === "client");
  if (yes && theirs.length && !HANDS_OVER.test(yes)) {
    const whose = person({ ...n, quotes: [yes] });
    if (whose === "client") return points;
    if (whose && n.by === "rules") { const at = tidy(text, clauseOf(text, n.spans[0])); n = { ...n, spans: [at], quotes: [slice(text, at)] }; }
    if (whose) return drop([], "new");
  }
  if (points.some((p) => p.label === "confirmed" && !p.excluded && !fresh.has(p.id) && covers(p, n))) return points;
  if (sure.some((p) => p.quotes.some((q) => n.quotes.some((m) => q.toLowerCase().includes(m.toLowerCase()))))) return points;
  const near = open.filter((p) => alike(p, n));
  if ((n.asked && !n.agreed) || near.length) return drop(n.asked && !n.agreed ? open : near, "settled");
  return drop([], points.some((p) => p.field === n.field) || n.field === "functions" ? "new" : "settled");
}

export interface Talk { text: string; words: string; kind: Kind; points: Point[] }
export interface Updated {
  kind: Kind; text: string; words: string; points: Point[]; questions: Question[]; changes: Change[]; start: number; rejected: Rejected[]; downgraded: number;
  /** Points in the reply that the brief already had, word for word or in other words. */
  known: Point[];
}

/** The same text with our own questions blanked out. A client who copies the question above the answer did not write it. */
function theirs(text: string, keep: Span[]): string {
  let out = "", at = 0;
  for (const s of [...keep].sort((a, b) => a.start - b.start)) { out += text.slice(at, s.start).replace(/[^\n]/g, " ") + slice(text, s); at = s.end; }
  return out + text.slice(at).replace(/[^\n]/g, " ");
}
function withoutQuestions(text: string, asked: string[]): string {
  let out = text;
  for (const q of [...asked, ...asked.map(bare)]) {
    const s = q.length > 12 ? locate(q, out) : null;
    if (s) out = out.slice(0, s.start) + slice(out, s).replace(/[^\n]/g, " ") + out.slice(s.end);
  }
  return out;
}

/**
 * The client answered. Every answer is checked like the first message: only words from the reply count,
 * and a short answer such as "me" or "yes" is read together with the question it belongs to.
 * The reply can be a piece of the chat as well. Then `client` says whose lines count.
 */
export function followUp(before: Talk, pasted: string, asked: Asked[], ai: Proposal[] | null, client?: string, link?: { given: Given[]; also?: Span }, afterYes = false, from?: Source): Updated {
  const chat = link ? null : readChat(pasted), who = chat ? clientIn(chat, client) : "";
  const reply = link ? theirs(pasted, [...link.given.map((g) => g.at), ...(link.also ? [link.also] : [])]) : chat ? clientOnly(pasted, chat, who) : withoutQuestions(pasted, asked.map((a) => a.text));
  const start = before.text.length + 2, text = `${before.text}\n\n${pasted}`, all = `${before.words}\n\n${reply}`;
  const changes: Change[] = [], known: Point[] = [];
  let points = before.points.filter((p) => p.label !== "missing");
  const move = (p: Point): Point => ({ ...p, id: `${p.field}-${p.spans[0].start + start}`, spans: p.spans.map((s) => ({ start: s.start + start, end: s.end + start })) });

  const fresh = new Set<string>();
  const add = (read: Point, about?: Point) => {
    const was = points, [p] = unsettle([read], from, before.kind, start);
    points = settle(points, p, all, changes, about, fresh, afterYes);
    if (points === was) known.push(p); else fresh.add(p.id);
  };
  const tapped = (link?.given ?? []).filter((g) => g.taps.length), taps = tapped.flatMap((g) => [...g.taps.map((t) => t.at), ...(g.many && g.own ? [g.own] : [])]);
  const given = (link ? link.given.filter((g) => !g.taps.length).map(({ n, at }) => ({ n, at, sure: true })) : splitAnswers(chat ? reply : pasted, asked.map((a) => a.text))).filter(({ n }) => !asked[n].custom);
  const read = (n: number, at: Span) => answerPoint(asked[n], all, { start: at.start + start, end: at.end + start }, before.kind, reply);
  // Five lines and five questions can be a coincidence. "Login nahi chahiye" is no answer to "who sends the photos?".
  const elsewhere = (n: number, at: Span) => { const line = slice(reply, at), own = asked[n].field; return own !== "project" && !speaksOf(own, line, before.kind, reply) && DECISIONS.some((f) => f !== own && speaksOf(f, line, before.kind, reply)); };
  // By number first. But people skip a question or lose count, so words that clearly speak of another question go there.
  const fits = given.flatMap(({ n: own, at, sure }) => asked.flatMap((q, n) => {
    const p = n !== own && (link || q.field === "project") ? null : read(n, at), clear = !!p && speaksOf(q.field, slice(reply, at), before.kind, reply);
    if (p?.label !== "confirmed" || (n !== own && (!clear || p.excluded)) || (n === own && !sure && !clear && elsewhere(n, at))) return [];
    return [{ own, n, at, p, score: (clear ? 4 : 2) + (n !== own ? 0 : sure ? 3 : 1) }];
  })).sort((a, b) => b.score - a.score);
  const answers: { n: number; at: Span; p: Point }[] = [];
  for (const f of fits) if (!answers.some((a) => a.n === f.n || a.at === f.at)) answers.push(f);
  // The whole reply, read the same way as a first message.
  const { points: seen, rejected, downgraded } = review(reply, ai && { kind: before.kind, proposals: ai }, hideContacts(reply), before.kind);
  const things = before.points.filter((p) => p.field === "project").map(thing);
  const rest = seen.filter((p) => p.label !== "missing" && (p.field !== "project" || (afterYes && !things.includes(thing(p)))));
  for (const { n, at, sure } of given) if (!answers.some((a) => a.n === n || a.at === at) && (sure || !elsewhere(n, at))) {
    const p = read(n, at), off = p && /^(?:Does not|Names a site|Not clear if|No figure|Too general)/.test(p.why);
    // "We'll see" is an answer, only an open one. "Ramesh" is shown for a person to judge. "Blue" behind the wrong number is read below.
    if (p && (!off || (sure && !asked[n].about && !rest.some((r) => r.spans.some((s) => overlaps(s, at)))))) answers.push({ n, at, p });
  }
  const shift = (s: Span): Span => ({ start: s.start + start, end: s.end + start });
  for (const g of tapped) for (const p of tapPoints(asked[g.n], all, { many: g.many, own: g.own && shift(g.own), taps: g.taps.map((t) => ({ ...t, at: shift(t.at) })) }, before.kind)) answers.push({ n: g.n, at: g.at, p });
  answers.sort((a, b) => a.at.start - b.at.start);
  for (const [i, { n, p }] of answers.entries()) {
    // The client opened the link again. A new answer takes the place of the old one, and the same answer changes nothing.
    const old = link ? points.filter((x) => x.asked === p.asked && !fresh.has(x.id)) : [];
    if (!old.length) { add(p, asked[n].about && points.find((x) => x.id === asked[n].about!.id)); continue; }
    const says = (x: Point, y: Point) => x.label === y.label && x.quotes.at(-1) === y.quotes.at(-1) && (!(x.list || y.list) || x.quotes.join() === y.quotes.join());
    if (old.some((x) => says(x, p))) { known.push(p); continue; }
    const now = answers.filter((a) => a.n === n).map((a) => a.p), gone = i === answers.findIndex((a) => a.n === n && !old.some((x) => says(x, a.p))) ? old.filter((x) => !now.some((y) => says(x, y))) : [];
    const own = (x: Point) => (x.list ? x.quotes : x.quotes.slice(-1)), was = gone.flatMap(own);
    changes.push({ id: p.id, kind: p.label === "unclear" ? "open" : gone.length ? "changed" : "settled", title: p.title, now: own(p).join("”, “"), was: was.join("”, “") || undefined, asked: p.asked, why: p.label === "unclear" ? p.why : undefined });
    points = [...points.filter((x) => !gone.includes(x)), { ...p, was: was.length ? was : undefined }];
    fresh.add(p.id);
  }

  if (chat) for (const a of chatAnswers(pasted, reply, chat, who, before.kind)) if (a.label === "confirmed" && !answers.some((x) => overlaps(x.at, a.spans.at(-1)!))) add(move(a));

  // Everything else the reply says. "Same budget please" is not a budget, and "no extra cost" refuses nothing.
  const price = [...reply.matchAll(new RegExp(SAME_PRICE.source, "gi"))].map((m) => ({ start: m.index, end: m.index + m[0].length }));
  for (let r of rest) {
    const around = r.spans.map((s) => slice(reply, clauseOf(reply, s)));
    // "Perfect, go ahead!" is praise, and "perfect" is no wish for the design.
    const kind = (x: string) => PRAISE.test(x) || x.split(/\s*[,!]\s*/).some((b) => PRAISE.test(b) && r.quotes.every((q) => b.includes(q)));
    if ((r.label === "unclear" && around.every(kind)) || r.quotes.every((x) => /^\W*(?:no|koi) (?:more |other |further )?(?:changes?|issues?|worries|badlav)(?: nahi)?\W*$/i.test(x))) continue;
    if (sentences(reply).some((s) => r.spans.every((x) => overlaps(s, x)) && ASKS_YOU.test(slice(reply, s)) && reply[s.end] === "?")) continue;
    if (afterYes && !["deadline", "budget"].includes(r.field) && around.every((x) => PASSES_ON.test(x))) continue;
    // "I will send it by tomorrow" is about the text, not about the day the site must be live.
    if (r.field === "deadline" && r.label === "unclear" && around.every((x) => SENDS.test(languageOf(x, reply) === "hi" ? gloss(x).out : x))) continue;
    // "Remove the Gallery page" after the page was agreed takes it out again.
    if (!r.excluded && r.label === "confirmed" && around.some((x) => REMOVE.test(x)) && points.some((p) => !p.excluded && p.field !== "project" && alike(p, r))) r = { ...r, excluded: true, title: "Not needed", why: "The client said no to this" };
    // "She wants an app too": a second thing to make. The whole thought says more than the one word.
    if (r.field === "project") r = { ...r, spans: [tidy(reply, clauseOf(reply, r.spans[0]))], quotes: [slice(reply, tidy(reply, clauseOf(reply, r.spans[0])))] };
    if ((r.excluded || (r.field === "budget" && r.label === "unclear")) && r.spans.some((s) => price.some((x) => overlaps(s, x)))) continue;
    if (r.spans.some((s) => taps.some((t) => overlaps(s, t)))) continue; // a tapped answer has one meaning, and it is already in
    const p = move(r), inside = answers.find((a) => r.spans.some((s) => overlaps(s, a.at)));
    // An answer was already read together with its question. Only something extra in it still counts.
    if (inside && (asked[inside.n].field === p.field || slice(reply, inside.at).split(/\s+/).length <= 4 || p.label !== "confirmed")) continue;
    add(p);
  }
  // "Should it be a website or an app?" "An app": from here on the app questions count.
  const told = answers.find(({ n, p }) => asked[n].field === "project" && p.label === "confirmed"), kind = (told && findProject(gloss(told.p.quotes.join(" ")).out)?.kind) || before.kind;
  if (kind !== before.kind) points = points.map((p) => (p.asked || p.excluded ? p : { ...p, title: titleOf(p.field, kind) }));
  const done = complete(points, all, kind);
  return { kind, text, words: all, start, rejected, downgraded, known, changes: changes.filter((c) => done.points.some((p) => p.id === c.id)), ...done };
}

/** A chat: the client's own words are read as one message, then the short answers are matched with what was asked. */
export function reviewChat(text: string, chat: Chat, client: string, ai: { kind?: Kind; proposals: Proposal[] } | null, from?: Source): Review {
  const own = clientOnly(text, chat, client), r = review(own, ai, hideContacts(own));
  let points = r.points.filter((p) => p.label !== "missing" && !(p.quotes.length > 0 && p.quotes.every(onlyYesOrNo)));
  // "No login" and, ten messages later, "actually login chahiye": a chat has an order, so the newer words win.
  const turn = (p: Point) => chat.turns.findIndex((t) => t.start <= p.spans[0].start && t.end >= p.spans[0].start);
  for (const p of [...points]) for (const n of points) if (p.label === "confirmed" && n.label === "confirmed" && !p.excluded !== !n.excluded && turn(p) < turn(n) && ![p, n].some((x) => x.field === "project") && alike(p, n)) {
    n.was = [...(p.was ?? []), ...p.quotes];
    points = points.filter((x) => x !== p);
  }
  for (const a of chatAnswers(text, own, chat, client, r.kind)) {
    // "Not now" was read on its own first. Next to its question it says more, so the lonely one goes.
    const last = a.spans.at(-1)!;
    if (a.spans.length > 1) points = points.filter((p) => p.asked || p.field === "project" || !(p.excluded || p.label === "unclear") || !p.spans.every((s) => s.start >= last.start && s.end <= last.end));
    const same = points.filter((p) => p.field === a.field && !p.excluded);
    if (points.some((p) => p.field === a.field && p.excluded === a.excluded && p.spans.some((s) => a.spans.some((t) => overlaps(s, t))) && p.label === "confirmed")) continue;
    if (a.label === "unclear") { if (!same.length) points.push(a); continue; }
    const other = same.filter((p) => p.label === "confirmed" && ["pages", "deadline", "budget"].includes(a.field));
    const now = valueOf(a.field, a.quotes, text);
    if (other.some((p) => now && valueOf(p.field, p.quotes, text) && valueOf(p.field, p.quotes, text) !== now)) {
      for (const p of [...other, a]) { p.label = "unclear"; p.why = CLASH; }
      points.push(a);
    } else if (!other.some((p) => now && valueOf(p.field, p.quotes, text) === now)) points = settle(points, a, text, []);
  }
  // The AI saw both sides of the chat. If it quoted the wrong one, say so.
  const rejected = r.rejected.map((x) => (locate(x.quote, text) ? { ...x, why: "The client did not write this" } : x));
  return { ...r, rejected, ...complete(unsettle(points, from, r.kind), own, r.kind) };
}
