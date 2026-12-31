import type { Ask } from "./brief";
import type { Draft } from "./draft";
import { choices, type Means, type Way, WAYS } from "./options";
import { bare, type Lang } from "./questions";
import { questionsFor } from "./review";
import { twoWays } from "./twoways";
import { isTongue, type Tongue } from "./tongue";
import type { Field, Span } from "./types";
import { daysFor } from "./when";

/*
 * The client's link. Everything the page needs is inside the link, after the "#". Browsers never send that part
 * to a server, so there is no account, no database, and nothing about the project is stored anywhere.
 */

/** One question on the client's page. `more` holds answers made for this question, such as the days that "by Friday" can mean. */
export interface Sent { id: string; field: Field; way: Way; text: string; more?: string[]; because?: string }
export interface Sheet { id: string; lang: Lang; name: string; phone: string; asks: Pick<Sent, "way" | "text" | "more">[]; /** Locks the answers when they come back by themselves. */ key?: string }
/** What the client tapped, by number, and what they typed. */
export interface Answer { taps: number[]; own: string }
export interface Answers { id: string; list: Answer[]; also: string; /** The language of the page, when it was one that we translated. */ in?: Tongue }
/** Kept in the draft, so the answers find the right brief and the right question, even when the questions have changed since. */
export interface Link { id: string; lang: Lang; asks: Sent[]; got?: string; key?: string; in?: Tongue }

// ---------- Short links. Our own sentences are the same in every link, so each one becomes a single sign.
// Links that were already sent must keep working, so new lines go at the end.
const PHRASES = [
  "You wrote “", "”. ", "”, “", "” and “", "Aapne “", "” likha hai. ", "” aur “", "” dono likha hai. ", "Which one is right?", "Sahi kaun sa hai?",
  "Could you say this in English or Hindi for me?", "Kya aap ye Hindi ya English me likh sakte hain?", "Shall I suggest something for you to approve?", "Kya main kuch suggest karun jise aap approve karen?",
  "Do you want this now, later, or not at all?", "Ye abhi chahiye, baad me, ya bilkul nahi?",
  "What exactly should I deliver? For example how many, in what size and in which format?", "Mujhe exactly kya banana hai? Jaise kitne, kis size me aur kis format me?",
  "Which pages are they?", "Wo pages kaun kaun se hain?", "Is that one page, or a site with several pages?", "Ye ek hi page hai, ya kai pages ki site?",
  "Which screens do you need in the first version?", "Pehle version me kaun kaun si screens chahiye?",
  "Which pages exactly should the site have?", "Site me exactly kaun kaun se pages chahiye?", "Which pages do you need? For example Home, About, Services and Contact.", "Kaun kaun se pages chahiye? Jaise Home, About, Services aur Contact.",
  "What exactly should it do?", "Ye exactly kya kare?", "What should people be able to do on the site? For example contact you, book or buy.", "Log site par kya kya kar saken? Jaise aapse contact karna, booking karna ya khareedna.",
  "What should people be able to do on the app? For example contact you, book or buy.", "Log app par kya kya kar saken? Jaise aapse contact karna, booking karna ya khareedna.",
  "Besides buying, what should people be able to do on the site? For example track an order or leave a review.", "Khareedne ke alawa log site par aur kya kar saken? Jaise order track karna ya review dena.",
  "Are the final text and photos in it, or will you send them?", "Kya final text aur photos usi me hain, ya aap alag se bhejenge?",
  "Who will write the text for the pages?", "Pages ka text kaun likhega?", "Who will supply the photos and images?", "Photos aur images kaun dega?",
  "Who will supply the text and the images, and when will they be ready?", "Text aur photos kaun dega, aur wo kab tak ready honge?",
  "On which date must the site be live?", "Site kis date tak live honi chahiye?", "On which date must the app be live?", "App kis date tak live honi chahiye?", "On which date do you need it?", "Ye kis date tak chahiye?",
  "Who gives the final yes, and what must be working for you to call it finished?", "Final haan kaun karega, aur kya kya chalna chahiye tab kaam poora maana jaye?",
  "Who gives the final yes, and how many rounds of changes do you expect?", "Final haan kaun karega, aur changes kitni baar honge?",
  "Should customers pay online, or when they receive or collect the order?", "Customer online payment karen, ya order milne par?",
  "Will anyone need to pay or log in on the site?", "Kya site par kisi ko payment ya login karna hoga?", "Will anyone need to pay or log in on the app?", "Kya app par kisi ko payment ya login karna hoga?",
  "Can you send two or three examples that look right to you?", "Aise 2-3 examples bhej sakte hain jo aapko sahi lagte hain?",
  "Do you have a logo, brand colours, or two or three examples you like?", "Kya aapke paas logo, brand colours ya pasand ke 2-3 examples hain?",
  "Who will use the site most?", "Site sabse zyada kaun use karega?", "Who will use the app most?", "App sabse zyada kaun use karega?",
  "Should it run on Android, iPhone, the web, or all three?", "App Android, iPhone, web, ya teeno par chalni chahiye?",
  "Do you need a certain platform, such as WordPress, or can I choose?", "Koi khaas platform chahiye, jaise WordPress, ya main chun loon?",
  "What is your budget for this project?", "Is kaam ke liye aapka budget kitna hai?", "Do you already have a domain name and hosting?", "Kya domain name aur hosting pehle se hai?",
  "After launch, who will update the site?", "Launch ke baad site ko kaun update karega?", "After launch, who will update the app?", "Launch ke baad app ko kaun update karega?",
  "Should it be a website, an app or something else?", "Website chahiye, app chahiye, ya kuch aur?", "What do you need me to make, and who is it for?", "Aapko kya banwana hai, aur kiske liye?",
  "You said “", "” kaha hai. ", "” dono kaha hai. ",
];
const SIGN = 0xe000, longest = PHRASES.map((p, i) => ({ p, sign: String.fromCharCode(SIGN + i) })).sort((a, b) => b.p.length - a.p.length);
const shrink = (s: string) => longest.reduce((out, { p, sign }) => out.split(p).join(sign), s.replace(/[\ue000-\uf8ff]/g, ""));
const grow = (s: string) => s.replace(/[\ue000-\uf8ff]/g, (c) => PHRASES[c.charCodeAt(0) - SIGN] ?? "");

export const encode = (data: unknown): string => btoa(String.fromCharCode(...new TextEncoder().encode(shrink(JSON.stringify(data))))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export function decode(code: string): unknown {
  const bytes = Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  return JSON.parse(grow(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
}

const LIMIT = 400;
export const text = (x: unknown, max = LIMIT) => (typeof x === "string" ? x.slice(0, max) : "");
export const newId = () => [...crypto.getRandomValues(new Uint8Array(6))].map((n) => (n % 36).toString(36)).join("");

// ---------- The freelancer makes the link
/** The questions that are ticked. Ready answers go with our own questions only: a question that was edited gets an empty box. */
export function makeLink(d: Draft, today = new Date()): Link {
  const ours = new Map([...questionsFor(d.review.points, d.words, d.review.kind, d.lang), ...twoWays(d.review.points, d.words, d.lang)].map((q) => [q.id, q]));
  const one = (a: Ask): Sent => {
    const words = a.text.replace(/\s+/g, " ").trim(), q = ours.get(a.id), way = (q?.text === a.text && q.way) || "text";
    const more = way === "date" && a.because ? daysFor(a.because, today) : [];
    return { id: a.id, field: a.field, way, text: words, because: a.because, ...(more.length ? { more } : {}) };
  };
  return { id: newId(), lang: d.lang, asks: d.asks.filter((a) => a.on && a.text.trim()).map(one) };
}
export const sheetUrl = (site: string, l: Link, me: { name: string; phone: string }) =>
  `${site}/answer#${encode([1, l.id, l.lang, me.name.trim().slice(0, 60), dial(me.phone), l.asks.map((a) => [WAYS.indexOf(a.way), a.text, ...(a.more ? [a.more] : [])]), ...(l.key ? [l.key] : [])])}`;

/** Ten digits are an Indian number, and WhatsApp needs the country code. */
export function dial(phone: string): string {
  const n = phone.replace(/\D/g, "").replace(/^0+/, "");
  return n.length === 10 && /^[6-9]/.test(n) ? `91${n}` : n.length >= 8 && n.length <= 15 ? n : "";
}

export function readSheet(hash: string): Sheet | null {
  try {
    const [v, id, lang, name, phone, asks, key] = decode(hash.replace(/^#/, "")) as [number, string, Lang, string, string, [number, string, string[]?][], string?];
    if (v !== 1 || !text(id) || !Array.isArray(asks) || !asks.length) return null;
    return { id: text(id, 12), lang: lang === "hi" ? "hi" : "en", name: text(name, 60), phone: text(phone, 15).replace(/\D/g, ""), asks: asks.slice(0, 20).map(([way, words, more]) => ({ way: WAYS[way] ?? "text", text: text(words), more: Array.isArray(more) ? more.slice(0, 4).map((m) => text(m, 60)) : undefined })), key: text(key, 22) || undefined };
  } catch { return null; }
}

// ---------- The client answers
export const answered = (a: Answer) => a.taps.length > 0 || !!a.own.trim();
const said = (a: Answer, ask: Pick<Sent, "way" | "text" | "more">, lang: Lang) => {
  const c = choices(ask, lang);
  return { taps: a.taps.map((n) => c.options[n]).filter(Boolean), own: a.own.replace(/\s+/g, " ").trim(), many: c.many };
};

/** An answer from the link: the question it belongs to, where it stands in the text, and what was tapped. The rest was typed. */
export interface Given { n: number; at: Span; taps: { at: Span; means: Means }[]; own?: Span; many: boolean }

/** The answers as plain text, for a person to read, and where each answer stands in it. */
export function layOut(asks: Pick<Sent, "way" | "text" | "more">[], list: Answer[], also: string, lang: Lang): { text: string; given: Given[]; also?: Span } {
  let out = "";
  const given: Given[] = [];
  asks.forEach((ask, n) => {
    const a = list[n];
    if (!a || !answered(a)) return;
    const { taps, own, many } = said(a, ask, lang);
    if (!taps.length && !own) return;
    out += `${out ? "\n\n" : ""}${given.length + 1}. ${bare(ask.text)}\n`;
    const start = out.length, at: { at: Span; means: Means }[] = [];
    taps.forEach((t, i) => { if (i) out += ", "; at.push({ at: { start: out.length, end: out.length + t.text.length }, means: t.means }); out += t.text; });
    if (own) out += `${taps.length ? (many ? ", " : ". ") : ""}${own}`;
    given.push({ n, at: { start, end: out.length }, taps: at, own: own ? { start: out.length - own.length, end: out.length } : undefined, many });
  });
  if (!also.trim()) return { text: out, given };
  if (out) out += "\n\n";
  return { text: out + also.trim(), given, also: { start: out.length, end: out.length + also.trim().length } };
}

export const answersUrl = (site: string, a: Answers) => `${site}/#a=${encode([1, a.id, a.list.map((x) => (answered(x) ? [x.taps.map((n) => n.toString(36)).join(""), x.own.trim()] : 0)), a.also.trim(), ...(a.in ? [a.in] : [])])}`;

/** The message that goes back. A person can read it, and the link in it puts the answers into the brief. */
export function answersMessage(site: string, sheet: Sheet, a: Answers): string {
  const hi = sheet.lang === "hi", to = sheet.name ? ` ${sheet.name}` : "";
  return `${hi ? `Hi${to}! Ye rahe jawab:` : `Hi${to}! Here are the answers:`}\n\n${layOut(sheet.asks, a.list, a.also, sheet.lang).text}\n\n${hi ? "Brief me jodne ke liye ise kholiye:" : "To add them to your brief, open:"} ${answersUrl(site, a)}`;
}

/** Works on the address of the page and on a whole message that was pasted. */
export function readAnswers(from: string): Answers | null {
  const code = from.match(/#a=([\w-]+)/)?.[1];
  if (!code) return null;
  try {
    const [v, id, list, also, tongue] = decode(code) as [number, string, ([string, string] | 0)[], string, string?];
    if (v !== 1 || !Array.isArray(list)) return null;
    return { id: text(id, 12), list: list.slice(0, 20).map((x) => (Array.isArray(x) ? { taps: [...text(x[0], 20)].map((c) => parseInt(c, 36)), own: text(x[1], 1000) } : { taps: [], own: "" })), also: text(also, 1500), ...(isTongue(tongue) ? { in: tongue } : {}) };
  } catch { return null; }
}
