import { check, isPoint } from "./check";
import { DONE, keptPages, pageNames } from "./decisions";
import { gloss } from "./hindi";
import { bare, type Lang } from "./questions";
import type { Field, Point, Question, Review } from "./types";
import { languageOf } from "./words";

/** Where a line of the brief came from. This is not a label: "you" can never become "client". */
export type From = "client" | "open" | "you";
export interface Line {
  id: string; field: Field | "extra"; title: string; text: string; from: From; quote: string; why: string; note: string; start: { text: string; from: From };
  /** The question this answers, the client's "yes" to it, and what they had said before. */
  asked?: string; yes?: string; was?: string;
}
export interface Item { id: string; text: string; from: From; start: From; quote: string; done: boolean; /** The client checked the finished work, and this is what they still miss. */ lacks?: string }
export interface Ask extends Question { on: boolean }

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const squash = (s: string) => s.replace(/\s+/g, " ").trim();
const plain = (s: string) => squash(s).toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/** The words that name the thing. A "yes" or a "now" after them is the client's answer, not part of the name. */
const named = (p: Point) => (p.asked && p.quotes.length > 1 && !p.list ? p.quotes.slice(0, -1) : p.quotes);

/** Confirmed points become text in the client's own words. Everything else starts empty. */
export function draftBrief(r: Review): Line[] {
  const clash = (p: Point) => /^Two different/.test(p.why);
  // Two answers to one question are one open line, not two.
  const points = r.points.filter((p, i, all) => !clash(p) || all.findIndex((x) => x.field === p.field && clash(x)) === i);
  return points.map((p) => {
    const quotes = clash(p) ? r.points.filter((x) => x.field === p.field && clash(x)).flatMap((x) => x.quotes) : p.label === "confirmed" ? named(p) : p.quotes;
    const said = squash(quotes.join(p.label === "unclear" ? "”, “" : ", "));
    const from: From = p.label === "confirmed" ? "client" : "open", text = from === "client" ? said : "";
    return { id: p.id, field: p.field, title: p.title, text, from, quote: said, why: p.why, note: "", start: { text, from }, asked: p.asked, yes: named(p) === p.quotes ? undefined : p.quotes.at(-1), was: p.was?.join("”, “") };
  });
}

/** Runs after every edit. The same quote check decides whether the words are still the client's. */
export function editLine(line: Line, text: string, message: string): Line {
  if (!text.trim()) return { ...line, text, from: line.start.from === "you" ? "you" : "open" };
  if (line.start.from === "client" && line.field !== "extra") {
    if (squash(text) === squash(line.start.text)) return { ...line, text, from: "client" };
    const again = check({ field: line.field, quote: text, by: "rules" }, message);
    // If the check had to put back a "not" or a "maybe", the edited words are no longer what the client meant.
    if (isPoint(again) && again.label === "confirmed" && plain(again.quotes.join(" ")) === plain(text)) return { ...line, text, from: "client" };
  }
  return { ...line, text, from: "you" };
}

const LEAD = /^(?:(?:we|i|they|it|the (?:site|website|app)|this (?:site|website))\s+(?:also\s+)?(?:will |would |should |must )?(?:need|want|require|like|have|has|include|be)(?:s)?(?: to)?(?: have)?\s+|(?:need|want|must have|should have|include|have|add)\s+|(?:the\s+)?(?:customers?|users?|visitors?|people|clients?|they|members?|students?|patients?|guests?)\s+(?:should|must|can|could|will|may|need to|want to)\s+(?:be able to\s+)?(?:also\s+)?)/i;
/** "Can we also add a gift card page?" asks for a gift card page. */
const PLEASE = /^(?:(?:can|could|would|will) (?:we|you|u)\s+|(?:please|pls|also|and)\s+)+(?:also\s+|please\s+)?(?:add|have|make|include|put(?: in)?|create|get|design|build|do)\s+/i;
export const wishOf = (s: string) => trimLead(squash(s).replace(PLEASE, "").replace(/\s*\?+$/, ""));
/** A tick-list item is the client's phrase without the run-up: "order cakes online". */
const trimLead = (s: string) => cap(squash(s).replace(LEAD, "").replace(/^(?:a|an|the)\s+/i, ""));

/** "a gift card page" is listed as "Gift card page". */
const pageItem = (n: string) => `${cap(n.replace(/^(?:a|an|the)\s+(?=\S+\s)/i, "").replace(/\s+page$/i, "").replace(/\bfaqs?\b/i, "FAQ"))} page`;
/** Deliverables from confirmed details only. What is still open is listed separately. */
export function draftChecklist(r: Review): Item[] {
  const items: Item[] = [];
  const add = (text: string, from: From, quote = "") => { if (text && !items.some((i) => i.text.toLowerCase() === text.toLowerCase())) items.push({ id: `i${items.length}`, text, from, start: from, quote, done: false }); };
  const live = r.points.filter((p) => !p.excluded).map((p) => ({ ...p, quotes: named(p) }));
  // Hinglish has its own ways to list pages: "4 pages chahiye home classes fees or contact". The names stay the client's own words.
  const hindi = r.points.some((p) => p.quotes.some((q) => languageOf(q) === "hi"));
  const pagesIn = (q: string) => { const names = pageNames(q), more = hindi ? pageNames(gloss(q).out) : []; return more.length > names.length && more.every((n) => q.toLowerCase().includes(n.toLowerCase())) ? more : names; };
  const yes = (f: Field) => live.filter((p) => p.field === f && p.label === "confirmed");
  // "We do not need the About page any more" takes one page off the list and leaves the others.
  const off = r.points.filter((p) => p.excluded).flatMap((p) => p.quotes), stays = (n: string) => {
    const name = n.toLowerCase().replace(/\s+pages?$/, "").replace(/[^\p{L}\p{N}\s]/gu, "");
    return !off.some((q) => new RegExp(`(?<![\\p{L}])${name}(?: us| me)?(?:\\s+(?:page|section|tab)|$)`, "iu").test(q.trim()) && (/\bpages?\b/i.test(q) || q.split(/\s+/).length <= 4));
  };
  // "Make it 6 pages, add an FAQ page" after "Five pages: Home, Menu…": the five old names and the new one make six.
  const kept = r.kind === "other" ? [] : keptPages(yes("pages"));
  kept.filter(stays).forEach((n) => add(pageItem(n), "client", yes("pages").flatMap((p) => [...(p.was ?? []), ...p.quotes]).find((q) => q.toLowerCase().includes(n.toLowerCase()))));
  if (!kept.length) for (const p of yes("pages")) {
    const names = r.kind === "other" ? [] : p.quotes.flatMap(pagesIn);
    if (names.length) names.filter(stays).forEach((n) => add(pageItem(n), "client", p.quotes.join(" ")));
    else p.quotes.forEach((x) => add(cap(squash(x).replace(/^(?:a|an|the)\s+/i, "")), "client", x));
  }
  for (const f of ["functions", "payments"] as const) for (const p of yes(f)) p.quotes.forEach((x) => add(trimLead(x), "client", x));
  for (const p of yes("done")) p.quotes.filter((x) => /source|figma|files?|documentation|training|hand/i.test(x) && DONE.test(x)).forEach((x) => add(trimLead(x), "client", x));
  if (!items.length || r.kind === "other") yes("project").forEach((p) => add(cap(p.quotes[0]), "client", p.quotes[0]));
  for (const p of live) if (p.label !== "confirmed" && ["pages", "functions", "content", "payments"].includes(p.field))
    add(p.label === "unclear" ? `${p.title}: ${squash(p.quotes.join(", "))}` : p.title, "open", p.quotes.join(" "));
  return items;
}

/** What the client says yes to: the lines and the deliverables. Ticking something off does not change it. */
export const agreedText = (d: { lines: Line[]; items: Item[] }) =>
  [...d.lines.filter((l) => l.text.trim()).map((l) => `${l.title}: ${l.text}`), ...d.items.filter((i) => i.from !== "open" && i.text.trim()).map((i) => `- ${i.text}`)].join("\n").replace(/[ \t]+/g, " ");

export const SHOWN = 5;
export const draftQuestions = (r: Review): Ask[] => r.questions.map((x, i) => ({ ...x, on: i < SHOWN }));

// ---------- Text for the clipboard. Plain, so it pastes cleanly into WhatsApp, Gmail or a document.
const list = (name: string, rows: string[]) => (rows.length ? `${name}\n${rows.join("\n")}` : "");
const deliver = (items: Item[]) => items.filter((i) => i.from !== "open" && i.text.trim()).map((i) => `[${i.done ? "x" : " "}] ${squash(i.text)}${i.from === "you" ? " (added by us, please confirm)" : ""}`);
const later = (items: Item[]) => items.filter((i) => i.from === "open" && i.text.trim()).map((i) => `[ ] ${squash(i.text)}`);
const chosen = (asks: Ask[]) => asks.filter((a) => a.on && a.text.trim()).map((a, i) => `${i + 1}. ${squash(a.text)}`);

export function checklistText(items: Item[]): string {
  return [list("DELIVERABLES", deliver(items).length ? deliver(items) : ["None confirmed yet"]), list("NOT AGREED YET", later(items))].filter(Boolean).join("\n\n");
}

/** How we know, for words that say little alone: “me” needs its question, and “yes” belongs to what was asked. */
export function because(l: Pick<Line, "asked" | "yes" | "was">): string {
  return [
    l.asked && (l.yes ? `asked “${short(bare(l.asked))}”, the client said “${squash(l.yes)}”` : `answer to “${short(bare(l.asked))}”`),
    l.was && `before: “${short(squash(l.was))}”`,
  ].filter(Boolean).join("; ");
}
const short = (s: string) => (s.length > 90 ? s.slice(0, 87).replace(/\s+\S*$/, "") + "…" : s);

/** The whole document: what is confirmed, what we added, what is open, the checklist, the questions and the original words. */
export function briefText({ text, lines, items, asks, replies = [], agreed }: { text: string; lines: Line[]; items: Item[]; asks: Ask[]; replies?: { start: number; end: number }[]; agreed?: { on: string; text: string; by?: string; code?: string } }): string {
  const filled = lines.filter((l) => l.text.trim()), open = lines.filter((l) => !l.text.trim() && l.title.trim());
  const ours = (l: Line) => {
    const note = [l.note.trim() && squash(l.note), l.quote && `client wrote “${l.quote}”`].filter(Boolean).join("; ");
    return `- ${squash(l.title) || "Note"}: ${squash(l.text)}${note ? ` (${note})` : ""}`;
  };
  return [
    agreed?.text === agreedText({ lines, items }) ? `PROJECT BRIEF (AGREED WITH THE CLIENT ON ${agreed.on.toUpperCase()})${agreed.code ? `\n${agreed.by} said yes on their own phone. Check code of their message: ${agreed.code}` : ""}` : "PROJECT BRIEF (DRAFT)",
    list("CONFIRMED (the client’s own words)", filled.filter((l) => l.from === "client").map((l) => `- ${l.title}: ${squash(l.text)}${because(l) && ` (${because(l)})`}`)),
    list("ADDED BY US (please confirm)", filled.filter((l) => l.from === "you").map(ours)),
    list("UNCLEAR (to be confirmed)", open.filter((l) => l.quote).map((l) => `- ${l.title}: “${l.quote}”. ${l.why}.`)),
    list("MISSING (to be confirmed)", open.filter((l) => !l.quote).map((l) => `- ${l.title}`)),
    checklistText(items),
    list("QUESTIONS FOR THE CLIENT", chosen(asks)),
    `ORIGINAL MESSAGE\n${text.slice(0, replies[0]?.start).trim()}`,
    ...replies.map((r, i) => `REPLY${replies.length > 1 ? ` ${i + 1}` : ""}\n${text.slice(r.start, r.end).trim()}`),
  ].filter(Boolean).join("\n\n");
}

/**
 * One message for the client: what we understood in their own words, what is left out, and the questions that are still open.
 * They can answer it in one go, and the numbers let us match the reply.
 */
export function confirmText({ lines, items, asks }: { lines: Line[]; items: Item[]; asks: Ask[] }, lang: Lang = "en"): string {
  const t = (en: string, hi: string) => (lang === "hi" ? hi : en), said = lines.filter((l) => l.text.trim() && l.field !== "project");
  const no = said.filter((l) => l.from === "client" && /^Not (?:needed|now)$/.test(l.title)), listed = new Set<string>(["pages", "functions", "payments"]);
  // In a chat these can be your own words, so the client's answer stands next to them.
  const quote = (l: Line) => `“${squash(l.text)}”${l.yes && l.from === "client" ? t(`, you said “${squash(l.yes)}”`, `, aapne kaha “${squash(l.yes)}”`) : ""}`;
  // “me” and “5” say nothing without the question.
  const row = (l: Line) => `- ${l.asked && !l.yes && l.text.trim().split(/\s+/).length < 4 && !/\d/.test(l.text) ? `${bare(l.asked)} ` : `${squash(l.title)}: `}${quote(l)}`;
  return [
    t("Hi! This is what I understood. Please reply “yes” if it is right, or tell me what to change.", "Hi! Maine ye samjha hai. Sahi ho to “yes” bhej dijiye, warna bata dijiye kya badalna hai."),
    list(t("What I will make:", "Isme ye banega:"), items.filter((i) => i.from !== "open" && i.text.trim()).map((i) => `- ${squash(i.text)}`)),
    list(t("In your words:", "Aapke shabdon me:"), said.filter((l) => l.from === "client" && !no.includes(l) && !listed.has(l.field)).map(row)),
    list(t("Not included:", "Isme shamil nahi:"), no.map((l) => `- ${quote(l)}`)),
    list(t("I added this, please check:", "Ye maine joda hai, please check kijiye:"), said.filter((l) => l.from === "you").map((l) => `- ${squash(l.title) || t("Note", "Note")}: ${squash(l.text)}`)),
    list(t("Still open, please answer:", "Abhi tay nahi hua, please jawab dijiye:"), chosen(asks)),
  ].filter(Boolean).join("\n\n");
}

export function questionsText(asks: Ask[], as: "chat" | "email", lang: Lang = "en"): string {
  const rows = chosen(asks), n = rows.length, body = rows.join("\n");
  if (lang === "hi") return as === "chat"
    ? `Hi! Kaam shuru karne se pehle ${n === 1 ? "ek chhota sawaal" : `${n} chhote sawaal`}:\n\n${body}\n\nChhote jawab bhi chalenge. Thank you!`
    : `Subject: Shuru karne se pehle ${n === 1 ? "ek sawaal" : `${n} sawaal`}\n\nNamaste,\n\nAapke message ke liye dhanyavaad. Sahi cheez bane, isliye please ${n === 1 ? "is sawaal" : `in ${n} sawaalon`} ka jawab de dijiye:\n\n${body}\n\nJawab milte hi aapko confirm karne ke liye brief mil jayega.\n\nThank you`;
  const count = n === 1 ? "one quick question" : `${n} quick questions`;
  return as === "chat"
    ? `Hi! Before I start, I have ${count}:\n\n${body}\n\nShort answers are fine. Thank you!`
    : `Subject: ${n === 1 ? "A question" : `${n} questions`} before we start\n\nHello,\n\nThank you for your message. So that I build the right thing, please could you answer ${count}:\n\n${body}\n\nOnce I have your answers, I will send you the brief to confirm.\n\nThank you`;
}
