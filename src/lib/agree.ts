import { agreedText, type Item, type Line, wishOf } from "./brief";
import { codeOf } from "./code";
import type { Draft } from "./draft";
import { isExtra, type Later, wasOpen } from "./later";
import { decode, dial, encode, newId, text } from "./link";
import type { Lang } from "./questions";
import type { Field } from "./types";
import { DECISIONS } from "./types";
import { dayText } from "./when";

/*
 * The client's own yes. A link opens the brief on their phone. They change a line or say yes, and both sides keep the same
 * dated copy with a code that is worked out from its words. As with the questions, everything travels inside the link.
 */
export const PARTS = ["make", "words", "no", "added", "open", "new"] as const;
type Part = (typeof PARTS)[number];
export interface PactRow { part: Part; title: string; text: string; field: Field | "extra"; /** When this point counts as finished. */ test?: string }
/** More work after the first yes, with your price and your new date. */
export interface Extra { price: string; date: string }
/** Sent to the client, and kept in the draft, so that their yes finds the exact text it belongs to. */
export interface Pact { id: string; lang: Lang; rows: PactRow[]; text: string; /** Your brief when this was sent. */ base?: string; extra?: Extra; /** The brief as it will be when the client says yes to the extra work. */ next?: Draft; got?: string; /** Locks the answer when it comes back by itself. */ key?: string; /** The finished work, for the last yes. */ final?: boolean }
/** What the client's page needs. */
export interface Offer { id: string; lang: Lang; name: string; phone: string; rows: PactRow[]; extra?: Extra; key?: string; final?: boolean }
export interface Verdict { id: string; by: string; on: string; yes: boolean; /** By row number. */ changes: { n: number; text: string }[]; also: string; code: string }

const squash = (s: string) => s.replace(/\s+/g, " ").trim();
const tested = (i: Item) => (i.test?.trim() ? { test: squash(i.test) } : {});
const NOT = /^Not (?:needed|now)$/;

/** The brief as rows a client can read: what is made, their words, what is left out, what you added, and what is still open. */
export function rowsOf({ lines, items }: Pick<Draft, "lines" | "items">): PactRow[] {
  const said = lines.filter((l) => l.text.trim() && l.field !== "project"), listed = new Set<string>(["pages", "functions", "payments"]);
  const row = (part: Part) => (l: Line): PactRow => ({ part, field: l.field, title: squash(l.title), text: squash(l.text) });
  const no = said.filter((l) => l.from === "client" && NOT.test(l.title));
  const near = (quote: string) => lines.find((l) => quote && l.text.includes(quote.slice(0, 40)))?.field ?? "functions";
  return [
    ...items.filter((i) => i.from !== "open" && i.text.trim()).map((i): PactRow => ({ part: "make", field: / page$/i.test(i.text) ? "pages" : near(i.quote), title: "", text: squash(i.text), ...tested(i) })),
    ...said.filter((l) => l.from === "client" && !no.includes(l) && !listed.has(l.field)).map(row("words")),
    ...no.map(row("no")),
    ...said.filter((l) => l.from === "you").map(row("added")),
    ...lines.filter((l) => !l.text.trim() && l.title.trim() && l.field !== "extra").map((l): PactRow => ({ part: "open", field: l.field, title: squash(l.title), text: squash(l.quote) })),
  ];
}
export const makePact = (d: Draft): Pact => ({ id: newId(), lang: d.lang, rows: rowsOf(d), text: agreedText(d) });
/** Everything on the checklist, for the client to check when the work is done. */
export const makeFinal = (d: Draft): Pact => ({ id: newId(), lang: d.lang, final: true, text: agreedText(d), rows: d.items.filter((i) => i.from !== "open" && i.text.trim()).map((i) => ({ part: "make", field: "extra", title: "", text: squash(i.text), ...tested(i) })) });
/** The extra work in a later message, with a price and a date, for a yes or a no. */
export function makeExtra(d: Draft, later: Later, extra: Extra): Pact {
  const { before: _, pacts: __, links: ___, ...then } = later.next, id = newId(), price = squash(extra.price), date = squash(extra.date);
  const line: Line = { id: `extra-${id}`, field: "extra", title: "Extra work", text: [...later.unread.map((u) => `“${u}”`), price && `price ${price}`, date && `new date ${date}`].filter(Boolean).join(", ") || "agreed", from: "you", quote: "", why: "", note: "", start: { text: "", from: "you" } };
  // What was paid for is on the list as well, or nobody would check it at the end.
  const wishes = later.unread.map((u, n): Item => ({ id: `extra-${id}-${n}`, text: wishOf(u), from: "client", start: "you", quote: u, done: false })).filter((w) => !then.items.some((i) => i.text.toLowerCase() === w.text.toLowerCase()));
  const next: Draft = { ...then, lines: [...then.lines, line], items: [...then.items, ...wishes] };
  return { id, lang: d.lang, extra: { price, date }, base: agreedText(d), text: agreedText(next), next, rows: [
    ...later.rows.filter((r) => isExtra(r) || wasOpen(r)).map((r): PactRow => ({ part: "new", field: "functions", title: squash(r.title), text: squash(r.now) })),
    // Nothing we check for, but you read it and it is work.
    ...later.unread.map((u): PactRow => ({ part: "new", field: "extra", title: "", text: squash(u) })),
  ] };
}

export const offerUrl = (site: string, p: Pact, me: { name: string; phone: string }) =>
  `${site}/agree#${encode([1, p.id, p.lang, me.name.trim().slice(0, 60), dial(me.phone), p.rows.map((r) => [PARTS.indexOf(r.part), r.title, r.text, ...(r.test ? [r.test] : [])]), p.extra ? [p.extra.price, p.extra.date] : p.final ? 1 : 0, ...(p.key ? [p.key] : [])])}`;
export function readOffer(hash: string): Offer | null {
  try {
    const [v, id, lang, name, phone, rows, extra, key] = decode(hash.replace(/^#/, "")) as [number, string, Lang, string, string, [number, string, string, string?][], [string, string] | 0 | 1, string?];
    if (v !== 1 || !text(id) || !Array.isArray(rows) || !rows.length) return null;
    return {
      id: text(id, 12), lang: lang === "hi" ? "hi" : "en", name: text(name, 60), phone: text(phone, 15).replace(/\D/g, ""), key: text(key, 22) || undefined,
      rows: rows.slice(0, 60).map(([part, title, words, test]) => ({ part: PARTS[part] ?? "words", field: "extra", title: text(title, 80), text: text(words), ...(text(test) ? { test: text(test, 120) } : {}) })), ...(Array.isArray(extra) ? { extra: { price: text(extra[0], 80), date: text(extra[1], 80) } } : extra === 1 ? { final: true } : {}),
    };
  } catch { return null; }
}

/** The agreed copy, word for word the same on both sides. The code is worked out from this text. */
export function copyOf(o: Pick<Offer, "rows" | "extra" | "lang" | "final">, by: string, on: string): string {
  const t = (en: string, hi: string) => (o.lang === "hi" ? hi : en), of = (p: Part) => o.rows.filter((r) => r.part === p);
  const part = (name: string, p: Part, named = true) => (of(p).length ? `${name}\n${of(p).map((r) => `- ${named && r.title ? `${r.title}: ` : ""}${p === "make" || p === "added" ? r.text : `“${r.text}”`}${r.test ? `. ${t("Done when", "Poora tab, jab")}: ${r.test}` : ""}`).join("\n")}` : "");
  if (o.final) return [t("FINISHED WORK, CHECKED", "KAAM POORA, CHECK HO GAYA"), part(t("I checked these points, and they work:", "Ye points check kiye, sab chal rahe hain:"), "make", false), t(`Accepted by ${by} on ${on}`, `${by} ne ${on} ko accept kiya`)].filter(Boolean).join("\n\n");
  return [
    o.extra ? t("EXTRA WORK, ON TOP OF OUR BRIEF", "EXTRA KAAM, HAMARE BRIEF KE ALAWA") : t("AGREED BRIEF", "FINAL BRIEF"),
    part(t("What is new:", "Naya kaam:"), "new"),
    o.extra && [o.extra.price && `${t("Price", "Price")}: ${o.extra.price}`, o.extra.date && `${t("New date", "Nayi date")}: ${o.extra.date}`].filter(Boolean).join("\n"),
    part(t("What will be made:", "Ye banega:"), "make", false),
    part(t("In my words:", "Mere shabdon me:"), "words"),
    part(t("Not included:", "Isme shamil nahi:"), "no", false),
    part(t("Added by the maker, and fine with me:", "Banane wale ne joda, aur mujhe theek hai:"), "added"),
    part(t("Still open, and not part of this yes:", "Abhi tay nahi, is haan me shamil nahi:"), "open") && [
      t("Still open, and not part of this yes:", "Abhi tay nahi, is haan me shamil nahi:"),
      ...of("open").filter((r) => r.text).map((r) => `- ${r.title}: “${r.text}”`),
      of("open").some((r) => !r.text) && `- ${t("Not mentioned yet", "Abhi bataya nahi")}: ${of("open").filter((r) => !r.text).map((r) => r.title).join(", ")}`,
    ].filter(Boolean).join("\n"),
    t(`Agreed by ${by} on ${on}`, `${by} ne ${on} ko haan kaha`),
  ].filter(Boolean).join("\n\n");
}
const CODE = /(?:Check code|Check code \(milane ke liye\)): ([0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4})/;

export const verdictUrl = (site: string, v: Verdict) => `${site}/#y=${encode([1, v.id, v.by, v.on, v.yes ? 1 : 0, v.changes.map((c) => [c.n, c.text]), v.also, v.code])}`;
/** The message that goes back. It is also the client's own copy, because it stays in their chat. */
export function verdictMessage(site: string, o: Offer, v: Verdict): string {
  const t = (en: string, hi: string) => (o.lang === "hi" ? hi : en), to = o.name ? ` ${o.name}` : "", url = verdictUrl(site, v);
  if (!v.yes) return `${t(`Hi${to}! Please leave this out:`, `Hi${to}! Ye mat kijiye:`)}\n\n${o.rows.map((r) => `- “${r.text}”`).join("\n")}\n\n${t("To add my answer to your brief, open:", "Mera jawab brief me jodne ke liye ise kholiye:")} ${url}`;
  if (v.changes.length || v.also) return `${o.final ? t(`Hi${to}! Almost finished. This is still missing:`, `Hi${to}! Bas thoda baaki hai:`) : t(`Hi${to}! Almost. Please change this:`, `Hi${to}! Bas ye badal dijiye:`)}\n\n${[...v.changes.map((c) => { const r = o.rows[c.n]; return `- ${r.title ? `${r.title}: ` : ""}“${r.text}”\n  ${o.final ? t("Missing", "Baaki") : t("Now", "Ab")}: ${c.text}`; }), ...(v.also ? [`- ${v.also}`] : [])].join("\n")}\n\n${t("To add it to your brief, open:", "Brief me jodne ke liye ise kholiye:")} ${url}`;
  return `${o.final ? t(`Hi${to}! Yes, everything works.`, `Hi${to}! Haan, sab chal raha hai.`) : t(`Hi${to}! Yes, this is right.`, `Hi${to}! Haan, ye sahi hai.`)}\n\n${copyOf(o, v.by, v.on)}\nCheck code: ${v.code}\n\n${t("To mark it in your brief, open:", "Brief me mark karne ke liye ise kholiye:")} ${url}`;
}
export function readVerdict(from: string): Verdict | null {
  const code = from.match(/#y=([\w-]+)/)?.[1];
  if (!code) return null;
  try {
    const [v, id, by, on, yes, changes, also, sign] = decode(code) as [number, string, string, string, number, [number, string][], string, string];
    if (v !== 1 || !text(id) || !Array.isArray(changes)) return null;
    return { id: text(id, 12), by: text(by, 60), on: text(on, 30), yes: yes === 1, changes: changes.slice(0, 60).filter((c) => Array.isArray(c) && typeof c[0] === "number").map(([n, x]) => ({ n, text: text(x, 600) })), also: text(also, 1500), code: text(sign, 14) };
  } catch { return null; }
}

/** Does the code in the client's message fit the text that you sent? It cannot, if either side changed a word. */
export const holds = (p: Pact, v: Verdict) => v.yes && !v.changes.length && !v.also && v.code === codeOf(copyOf(p, v.by, v.on));

/** Paste a whole message, or the copy from it. Has a word been changed since the yes? */
export function checkCopy(pasted: string): { ok: boolean; line: string } | null {
  const sign = pasted.match(CODE), from = pasted.search(/(?:EXTRA WORK, ON TOP OF OUR BRIEF|EXTRA KAAM, HAMARE BRIEF KE ALAWA|AGREED BRIEF|FINAL BRIEF|FINISHED WORK, CHECKED|KAAM POORA, CHECK HO GAYA)/);
  if (!sign || from < 0 || sign.index! < from) return null;
  const copy = pasted.slice(from, sign.index).trim();
  return { ok: codeOf(copy) === sign[1], line: copy.split("\n").at(-1)!.trim() };
}

export const today = () => dayText(new Date());
/** In a link, only the words travel. The field comes back from the pact in your own browser. */
export const isField = (f: string): f is Field => f === "project" || (DECISIONS as readonly string[]).includes(f);
