import { readChat, stampOf } from "./chat";
import type { Draft } from "./draft";
import { gloss } from "./hindi";
import { clock, momentOf } from "./media";
import { sameValue, valueOf } from "./review";
import { clauses, overlaps, sentences, slice, tidy } from "./text";
import type { Field, Point, Span } from "./types";
import { languageOf } from "./words";

/** One place in the earlier conversation that speaks of the same thing. */
export interface Heard { by: "client" | "you"; quote: string; at: Span; /** "12/12/25, 10:14", "voice note, 0:12" or "first message" */ when: string; /** We asked, and this is what they said to it. */ answer?: string; reply?: Span; /** Every word of the claim stands here, not only most of them. */ whole?: boolean }
/** "But we agreed on a blog!" The conversation itself decides, whoever is right. */
export interface Case {
  row?: string; what: string; /** The client says that this was agreed or said before. */ claimed: boolean;
  found: Heard[]; /** Only a part of the words was found. */ near?: boolean;
  /** The line of the agreed brief that speaks of it. */ brief?: string; /** The brief really says it, so they are right. */ agreed?: boolean; /** It was still open when they said yes. */ open?: boolean;
  /** How many messages were searched. */ messages: number;
}

const CLAIM = new RegExp([
  "\\b(?:we|you|u)(?:'d|'ve| had| have| did)? (?:already |both |clearly |definitely |also )?(?:agreed?|said|say|told|tell|promised?|decided?|discuss(?:ed)?|talked|spoke|confirmed?|committed|mention(?:ed)?|offered)\\b",
  "\\b(?:as|like) (?:i|we|you)(?:'ve| had| have)? (?:already )?(?:said|told|discussed|agreed|mentioned|explained|wrote|asked)\\b",
  "\\bi(?:'ve|'d| had| have| did)? (?:already |clearly |also )?(?:said|told you|tell you|mention(?:ed)?|asked (?:you )?(?:for|about)|wrote|written|explained)\\b",
  "\\b(?:was|were|is|are) (?:already |always )?(?:part of|included|in) (?:in )?(?:the|our|your) (?:brief|deal|plan|scope|quote|price|agreement)\\b", "\\bwas (?:already )?(?:agreed|included|promised|decided|discussed)\\b",
  "\\bfrom the (?:very )?(?:start|beginning)\\b", "\\b(?:it|that|this) was always\\b",
  "\\b(?:pehle|pahle|phle)(?: hi| se| bhi)? (?:hi )?(?:bola|bataya|kaha|likha|decide|tay|fix|baat)\\b", "\\b(?:baat|tay|decide|fix|final) (?:hui|hua|ho gay[ai]|kiya|kar liya) (?:thi?|tha)\\b",
  "\\b(?:aapne|apne|tumne|maine|mene|humne|hamne) (?:to |toh )?(?:pehle |pahle )?(?:hi )?(?:bola|kaha|bataya|likha|promise|decide)\\b", "\\b(?:bola|kaha|bataya|likha|promise kiya|decide kiya) (?:tha|thi)\\b",
  "पहले (?:ही |से |भी )?(?:बोला|बताया|कहा|लिखा|तय)", "(?:बात|तय) (?:हुई|हुआ|किया) (?:थी|था)", "(?:आपने|तुमने|मैंने|हमने) (?:तो )?(?:पहले )?(?:ही )?(?:बोला|कहा|बताया|लिखा)",
].join("|"), "gi");
const claims = (s: string) => s.replace(/[‘’]/g, "'").search(CLAIM) >= 0;

/** Words that name the same thing on a site. */
const ALIKE = [["blog", "article", "news"], ["login", "signin", "signup", "account", "register", "registration"], ["pay", "payment", "upi", "razorpay", "checkout"], ["book", "booking", "appointment", "reservation", "reserve"],
  ["whatsapp", "chat"], ["map", "direction", "location"], ["form", "enquiry", "inquiry"], ["shop", "store", "cart"], ["photo", "image", "picture", "pic"], ["order", "ordering"], ["host", "hosting", "server"], ["app", "application"], ["revision", "round"]];
const EMPTY = /^(?:need|want|with|that|this|have|has|had|will|would|like|please|also|maybe|later|should|only|some|site|website|web|page|wanted|option|section|feature|from|your|they|them|then|make|made|just|for|and|the|not|don|dont|yes|now|add|can|our|you|are|but|was|were|about|before|earlier|already|clearly|both|agree|agreed|said|say|told|tell|promise|promised|decide|decided|discuss|discussed|talk|talked|spoke|confirm|confirmed|mention|mentioned|wrote|asked|ask|remember|start|beginning|brief|deal|plan|scope|include|included|part|again|still|even|well|too|one|two|get|got|give|put|use|see|show|new|extra|more|free|whole|thing|did|does|been|when|what|who|how|why|its|his|her|him|she|all|any|really|very|same|clear|point|time|know|think|hope|right|correct|exactly|sure|surely|actually|always|never|last|week|days?|tha|thi|hai|hain|hoga|hogi|honge|bana|banega|banegi|banana|banani|banane|kar|karna|karne|karke|karenge|karo|dena|dene|denge|dunga|dungi|aap|aapne|hum|humne|mujhe|maine|yeh|woh|kuch|kya|nahi|par|aur|bhi|wala|wali|raha|rahi|jayega|jayegi)$/;
const stem = (w: string) => w.replace(/ies$/, "y").replace(/(?<=\p{L}{3})s$/u, "").replace(/(?<=\p{L}{4})(?:ing|ed)$/u, "");
function keys(text: string): Set<string> {
  const said = (languageOf(text) === "hi" ? gloss(text).out : text).toLowerCase().replace(/\b(log|sign)[ -](in|up)\b/g, "$1$2").replace(/\bgift[ -]cards?\b/g, "giftcard");
  const words = (said.match(/[\p{L}\p{M}]{3,}/gu) ?? []).filter((w) => !EMPTY.test(w) && !EMPTY.test(stem(w))).map(stem);
  return new Set(words.map((w) => ALIKE.find((g) => g.some((x) => stem(x) === w))?.[0] ?? w));
}

/** Every message so far: who wrote it, where its words are, and when. */
function messages(d: Draft): { at: Span; when: string }[] {
  const cuts = [0, ...d.replies.map((r) => r.start)];
  return cuts.flatMap((from, i) => {
    const part = d.text.slice(from, cuts[i + 1] ?? d.text.length), chat = readChat(part);
    return chat ? chat.turns.map((t) => ({ at: { start: from + t.start, end: from + t.end }, when: stampOf(part, t) || "in the chat" })) : [{ at: { start: from, end: from + part.trimEnd().length }, when: i ? (d.replies.length > 1 ? `reply ${i}` : "their reply") : "first message" }];
  });
}
/** The day and the time next to the words, the second in a voice note, or the picture they stand on. */
function spotOf(d: Draft, at: Span, when: string): string {
  const spot = momentOf(d.media, at), time = spot?.media.open.pieces[spot.media.pieces.indexOf(spot.piece)]?.time;
  return !spot ? when : spot.piece.sec !== undefined ? `voice note, ${clock(spot.piece.sec)}` : time ? `picture, ${time}` : "picture";
}
export const whenSaid = (d: Draft, at: Span) => spotOf(d, at, messages(d).find((m) => m.at.start < at.end && at.start < m.at.end)?.when ?? "");
const short = (s: string) => { const one = s.replace(/\s+/g, " ").trim(); return one.length > 140 ? `${one.slice(0, 137).replace(/\s+\S*$/, "")}…` : one; };

/** Look for the same thing in everything that was written before. */
export function lookUp(d: Draft, what: string, field?: Field): Pick<Case, "found" | "near" | "brief" | "messages"> {
  const all = messages(d), wanted = [...keys(what)], need = wanted.length <= 2 ? wanted.length : Math.ceil(wanted.length * 0.6);
  const value = field === "pages" || field === "deadline" || field === "budget" ? valueOf(field, [what], what) : "", figure = /\d/.test(value) ? value : "";
  const hits = (text: string) => { if (figure) return sameValue(field!, valueOf(field!, [text], text), figure) ? Infinity : 0; const has = keys(text); return wanted.filter((k) => has.has(k)).length; };
  const out: (Heard & { n: number })[] = [];
  all.forEach((m, i) => {
    for (const c of clauses(slice(d.text, m.at))) {
      const at = tidy(d.text, { start: m.at.start + c.start, end: m.at.start + c.end }), own = slice(d.text, at), n = own.trim() ? hits(own) : 0;
      if (!n) continue;
      // One name out of a list says little alone, so the whole sentence is shown.
      const around = own.split(/\s+/).length < 3 && sentences(slice(d.text, m.at)).find((x) => x.start <= c.start && x.end >= c.end), quote = around ? slice(d.text, tidy(d.text, { start: m.at.start + around.start, end: m.at.start + around.end })) : own;
      const client = slice(d.words, at).trim() !== "", when = spotOf(d, at, m.when);
      // "Do you want a blog?" says little alone. What they said to it says more.
      const next = !client && /\?\s*$/.test(slice(d.text, m.at)) ? all[i + 1] : undefined, answer = next && slice(d.words, next.at).trim();
      out.push({ by: client ? "client" : "you", quote: short(answer ? `${quote}?` : quote), at, when, answer: answer ? short(answer) : undefined, reply: answer ? next!.at : undefined, whole: n >= wanted.length || undefined, n });
    }
  });
  const full = out.filter((h) => h.n >= Math.max(1, need)), best = full.length ? full : out;
  const line = (d.agreed?.text ?? "").split("\n").find((l) => (figure ? hits(l.replace(/^[^:]*: /, "")) : hits(l) >= Math.max(1, need)));
  return { found: best.slice(0, 3).map(({ n: _, ...h }) => h), near: !full.length && out.length > 0 ? true : undefined, brief: line?.replace(/^- /, ""), messages: all.length };
}

/** The words without "as I told you" and "but we agreed on". */
export const withoutClaim = (s: string) => s.replace(/[‘’]/g, "'").replace(CLAIM, " ").replace(/\s+/g, " ").trim();
export const isClaim = (s: string) => claims(s);

/** For every row that is new: was it said before? And when the client says "we agreed on this", the answer to that. */
export function casesOf(d: Draft, message: string, rows: { id: string; kind: string; now: string; was?: string; field?: Field }[], unread: string[]): Case[] {
  const all = clauses(message).map((s) => slice(message, s)), only = (s?: string) => s !== undefined && claims(s) && !keys(withoutClaim(s)).size && !/\d/.test(s);
  const claimed = (q: string) => { const i = all.findIndex((s) => s.includes(q)); return i >= 0 ? claims(all[i]) || only(all[i - 1]) || only(all[i + 1]) : claims(q); };
  const of = (what: string, row?: { id: string; kind: string; was?: string }, field?: Field): Case[] => {
    const own = withoutClaim(what), says = claimed(what);
    if (!keys(own).size && !/\d/.test(own)) return [];
    const c = lookUp(d, own, field), known = row?.kind === "agreed";
    // They are right when all their words lead to a point that the agreed brief holds. A number they add has to stand there too.
    const here = (h: Heard, p: Point) => p.spans.some((x) => overlaps(x, h.at)) || (!!h.reply && (YES.test(h.answer!) || !!p.asked?.includes(h.quote.replace(/\?$/, ""))) && p.spans.some((x) => overlaps(x, h.reply!)));
    const holds = (h: Heard) => h.whole && (own.match(/\d+/g) ?? []).every((n) => `${h.quote} ${h.answer ?? ""}`.includes(n)) && d.review.points.some((p) => p.label === "confirmed" && !p.excluded && p.field !== "project" && here(h, p)) && !d.review.points.some((p) => p.excluded && here(h, p));
    const agreed = known || (says && !["changed", "reopened"].includes(row?.kind ?? "") && c.found.some(holds));
    // "Maybe a blog later" stood in the brief, but as an open point.
    const stood = (h?: Heard) => !!h && d.review.points.some((p) => p.label === "unclear" && here(h, p)) && !d.review.points.some((p) => p.label === "confirmed" && here(h, p));
    if (known ? !says : !says && (!!row?.was || !c.found.length || c.near)) return [];
    return [{ row: row?.id, what: trimmed(own), claimed: says, ...c, brief: c.brief ?? row?.was, agreed: agreed || undefined, open: row?.kind === "settled" || (!agreed && stood(c.found[0])) || undefined }];
  };
  return [...rows.filter((r) => r.kind !== "dropped").flatMap((r) => of(r.now.split("”, “")[0], r, r.field)), ...unread.flatMap((u) => of(u))].sort((a, b) => Number(b.claimed) - Number(a.claimed));
}
/** "Blog ki" and "that we need 10 pages": what is left without the small words around it. */
function trimmed(s: string): string {
  for (let was = ""; was !== s; ) { was = s; s = s.replace(/^(?:(?:but|and|also|so|par|lekin|to|toh|on|that|about|for|tha|thi|ki|ke|ka|ye|wo|तो|कि|था|थी)\s+|[\s,.!?]+)/i, "").replace(/(?:\s+(?:ki|ke|ka|to|toh|tha|thi|about|bhi|hi|तो|की|का|के|था|थी|भी)|[\s,.!?]+)$/i, ""); }
  return s;
}

const YES = /^\W*(?:yes|yeah|yep|haa?n+|ji|sure|ok(?:ay)?|done|right|correct|of course|bilkul|the+k|thik|sahi|हाँ|हां|जी|ठीक|बिल्कुल)(?![\p{L}\p{M}])/iu;
/** The answer in one line, for the person who reads the message. */
export function verdictOf(c: Case): string {
  const first = c.found[0], n = c.messages;
  if (c.agreed) return "They are right. It is in the agreed brief.";
  if (!first) return `${n === 1 ? "The first message does not say this" : `None of the ${n} earlier messages says this`}. Was it on a call? Then ask them when.`;
  if (c.near) return "Nothing says exactly this. These words come closest.";
  return first.by === "client" ? "They did say this before." : first.answer ? (YES.test(first.answer) ? "You asked them about this, and they said yes." : "You asked them about this, and they answered.") : "You wrote this yourself, so they have a point.";
}
const where = (h: Heard, hi: boolean) => (h.when === "first message" ? (hi ? "pehle message me" : "in your first message") : h.when);
/** The same for the client. Polite, and only with words that really stand in the conversation. */
export function claimReply(c: Case, hi: boolean): string {
  const h = c.found[0], t = (en: string, hindi: string) => (hi ? hindi : en);
  if (!c.claimed || c.agreed) return "";
  if (!h || c.near) return t(`I looked through our earlier messages and did not find “${c.what}” there. If I missed it, please send it to me.`, `Hamare purane messages dekhe, “${c.what}” unme nahi mila. Kuch chhoot gaya ho to please bhej dijiye.`);
  const brief = c.open ? t("It was still open when you said yes.", "Jab aapne haan bola, tab ye point khula tha.") : c.brief ? t(`The brief you said yes to says “${c.brief}”.`, `Jis brief par aapne haan bola, usme likha hai: “${c.brief}”.`) : t("It is not in the brief you said yes to.", "Jis brief par aapne haan bola, usme ye nahi hai.");
  if (h.by === "client") return `${t(`You did say this before (${where(h, hi)}): “${h.quote}”.`, `Aapne ye pehle kaha tha (${where(h, hi)}): “${h.quote}”.`)} ${brief}`;
  if (h.answer) return `${t(`I asked you about this (${where(h, hi)}): “${h.quote}” You answered: “${h.answer}”.`, `Ye pehle pucha gaya tha (${where(h, hi)}): “${h.quote}” Aapka jawab tha: “${h.answer}”.`)} ${brief}`;
  return t(`You are right, I did write this (${where(h, hi)}): “${h.quote}”. I will look at it and come back to you.`, `Aap sahi hain, ye pehle likha gaya tha (${where(h, hi)}): “${h.quote}”. Ise dekh kar aapko jawab diya jayega.`);
}
