import { check, isPoint } from "./check";
import { DONE, pageNames } from "./decisions";
import type { Field, Point, Question, Review } from "./types";

/** Where a line of the brief came from. This is not a label: "you" can never become "client". */
export type From = "client" | "open" | "you";
export interface Line { id: string; field: Field | "extra"; title: string; text: string; from: From; quote: string; why: string; note: string; start: { text: string; from: From } }
export interface Item { id: string; text: string; from: From; start: From; quote: string; done: boolean }
export interface Ask extends Question { on: boolean }

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const squash = (s: string) => s.replace(/\s+/g, " ").trim();
const plain = (s: string) => squash(s).toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/** Confirmed points become text in the client's own words. Everything else starts empty. */
export function draftBrief(r: Review): Line[] {
  const clash = (p: Point) => /^Two different/.test(p.why);
  // Two answers to one question are one open line, not two.
  const points = r.points.filter((p, i, all) => !clash(p) || all.findIndex((x) => x.field === p.field && clash(x)) === i);
  return points.map((p) => {
    const quotes = clash(p) ? r.points.filter((x) => x.field === p.field && clash(x)).flatMap((x) => x.quotes) : p.quotes;
    const said = squash(quotes.join(p.label === "unclear" ? "”, “" : ", "));
    const from: From = p.label === "confirmed" ? "client" : "open", text = from === "client" ? said : "";
    return { id: p.id, field: p.field, title: p.title, text, from, quote: said, why: p.why, note: "", start: { text, from } };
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
/** A tick-list item is the client's phrase without the run-up: "order cakes online". */
const trimLead = (s: string) => cap(squash(s).replace(LEAD, "").replace(/^(?:a|an|the)\s+/i, ""));

/** Deliverables from confirmed details only. What is still open is listed separately. */
export function draftChecklist(r: Review): Item[] {
  const items: Item[] = [];
  const add = (text: string, from: From, quote = "") => { if (text && !items.some((i) => i.text.toLowerCase() === text.toLowerCase())) items.push({ id: `i${items.length}`, text, from, start: from, quote, done: false }); };
  const live = r.points.filter((p) => !p.excluded);
  const yes = (f: Field) => live.filter((p) => p.field === f && p.label === "confirmed");
  for (const p of yes("pages")) {
    const names = r.kind === "other" ? [] : p.quotes.flatMap(pageNames);
    if (names.length) names.forEach((n) => add(`${cap(n.replace(/\s+page$/i, "").replace(/\bfaqs?\b/i, "FAQ"))} page`, "client", p.quotes.join(" ")));
    else p.quotes.forEach((x) => add(cap(squash(x)), "client", x));
  }
  for (const f of ["functions", "payments"] as const) for (const p of yes(f)) p.quotes.forEach((x) => add(trimLead(x), "client", x));
  for (const p of yes("done")) p.quotes.filter((x) => /source|figma|files?|documentation|training|hand/i.test(x) && DONE.test(x)).forEach((x) => add(trimLead(x), "client", x));
  if (!items.length || r.kind === "other") yes("project").forEach((p) => add(cap(p.quotes[0]), "client", p.quotes[0]));
  for (const p of live) if (p.label !== "confirmed" && ["pages", "functions", "content", "payments"].includes(p.field))
    add(p.label === "unclear" ? `${p.title}: ${squash(p.quotes.join(", "))}` : p.title, "open", p.quotes.join(" "));
  return items;
}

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

/** The whole document: what is confirmed, what we added, what is open, the checklist, the questions and the original words. */
export function briefText({ text, lines, items, asks }: { text: string; lines: Line[]; items: Item[]; asks: Ask[] }): string {
  const filled = lines.filter((l) => l.text.trim()), open = lines.filter((l) => !l.text.trim() && l.title.trim());
  const ours = (l: Line) => {
    const note = [l.note.trim() && squash(l.note), l.quote && `client wrote “${l.quote}”`].filter(Boolean).join("; ");
    return `- ${squash(l.title) || "Note"}: ${squash(l.text)}${note ? ` (${note})` : ""}`;
  };
  return [
    "PROJECT BRIEF (DRAFT)",
    list("CONFIRMED (the client’s own words)", filled.filter((l) => l.from === "client").map((l) => `- ${l.title}: ${squash(l.text)}`)),
    list("ADDED BY US (please confirm)", filled.filter((l) => l.from === "you").map(ours)),
    list("UNCLEAR (to be confirmed)", open.filter((l) => l.quote).map((l) => `- ${l.title}: “${l.quote}”. ${l.why}.`)),
    list("MISSING (to be confirmed)", open.filter((l) => !l.quote).map((l) => `- ${l.title}`)),
    checklistText(items),
    list("QUESTIONS FOR THE CLIENT", chosen(asks)),
    `ORIGINAL MESSAGE\n${text.trim()}`,
  ].filter(Boolean).join("\n\n");
}

export function questionsText(asks: Ask[], as: "chat" | "email"): string {
  const rows = chosen(asks), n = rows.length, body = rows.join("\n");
  const count = n === 1 ? "one quick question" : `${n} quick questions`;
  return as === "chat"
    ? `Hi! Before I start, I have ${count}:\n\n${body}\n\nShort answers are fine. Thank you!`
    : `Subject: ${n === 1 ? "A question" : `${n} questions`} before we start\n\nHello,\n\nThank you for your message. So that I build the right thing, please could you answer ${count}:\n\n${body}\n\nOnce I have your answers, I will send you the brief to confirm.\n\nThank you`;
}
