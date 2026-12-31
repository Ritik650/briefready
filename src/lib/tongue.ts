import type { Lang } from "./questions";

/** The languages of the client's page: our code, its own name, its English name, and the code for a browser. */
export const TONGUES = [
  ["en", "English", "English", "en"], ["hi", "Hinglish", "Hinglish", "hi-Latn"], ["hin", "हिन्दी", "Hindi", "hi"], ["mr", "मराठी", "Marathi", "mr"],
  ["bn", "বাংলা", "Bengali", "bn"], ["ta", "தமிழ்", "Tamil", "ta"], ["te", "తెలుగు", "Telugu", "te"], ["gu", "ગુજરાતી", "Gujarati", "gu"],
] as const;
export type Tongue = (typeof TONGUES)[number][0];
export const isTongue = (x: unknown): x is Tongue => TONGUES.some(([code]) => code === x);
export const tongueName = (x: Tongue) => TONGUES.find(([code]) => code === x)![2];
/** The words in six more languages. They are only loaded when somebody picks one. */
export interface Table { ROWS: Record<string, readonly string[]>; HINGLISH: Record<string, string> }
type Put = Record<string, string | number>;

const column = (to: Tongue) => TONGUES.findIndex(([code]) => code === to) - 2;
export const fill = (s: string, put: Put = {}) => s.replace(/\{(\w+)\}/g, (all, k: string) => (k in put ? String(put[k]) : all));

/** Our own questions with numbers in them. */
const COUNTED: [RegExp, string, string[]][] = [
  [/^(\d+) pages$/, "{n} pages", ["n"]],
  [/^That says (\d+) pages but lists (\d+)\. Which is right\?$/, "That says {a} pages but lists {b}. Which is right?", ["a", "b"]],
  [/^Isme (\d+) pages likhe hain par naam (\d+) ke hain\. Sahi kya hai\?$/, "That says {a} pages but lists {b}. Which is right?", ["a", "b"]],
];
/** One of our own sentences, found again in English. Null for words that a person wrote. */
function ours(table: Table, text: string): { key: string; put?: Put } | null {
  if (text in table.ROWS) return { key: text };
  for (const [pattern, key, names] of COUNTED) { const m = text.match(pattern); if (m) return { key, put: Object.fromEntries(names.map((n, i) => [n, m[i + 1]])) }; }
  const key = Object.keys(table.HINGLISH).find((en) => table.HINGLISH[en] === text);
  return key ? { key } : null;
}
/** A question, a ready answer or a title in the client's language. What the freelancer or the client wrote stays as it is. */
export function translate(table: Table | null, to: Tongue, text: string): string {
  const found = table && ours(table, text);
  if (!found) return text;
  return fill(to === "en" ? found.key : to === "hi" ? table.HINGLISH[found.key] ?? text : table.ROWS[found.key]?.[column(to)] ?? text, found.put);
}
/** A sentence of the page itself. English and Hinglish stand next to it in the code. */
export const speak = (table: Table | null, to: Tongue, en: string, hi: string, put?: Put): string => fill(to === "en" ? en : to === "hi" ? hi : table?.ROWS[en]?.[column(to)] ?? en, put);

/** "You wrote “ASAP”." in the client's language: the frame is ours, the words stay theirs. */
export function leadIn(table: Table | null, from: Lang, to: Tongue, lead: string): string {
  if (!lead || from === to || !table) return lead;
  const q = (lead.match(/“[^”]*”/g) ?? []).join(", ");
  if (!q) return lead;
  return /^You said|kaha hai\.$/.test(lead) ? speak(table, to, "You said: {q}", "Aapne kaha hai: {q}", { q }) : speak(table, to, "You wrote: {q}", "Aapne likha hai: {q}", { q });
}
