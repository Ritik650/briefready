import { type Case, claimReply, isClaim, withoutClaim } from "./claim";
import type { Draft } from "./draft";
import type { Lang } from "./questions";
import { covers, PRAISE, type Updated } from "./reply";
import { sameValue, valueOf } from "./review";
import { clauses, overlaps, slice } from "./text";
import type { Change, Field, Point, Span } from "./types";
import { SAME_PRICE } from "./words";

/** What a later message means for a brief the client has already agreed to. */
export interface Row { id: string; kind: Change["kind"] | "agreed"; title: string; now: string; was?: string; why?: string; field?: Field }
export interface Later {
  rows: Row[]; next: Draft; notice?: string;
  /** Parts of the message that match nothing we know. A person has to read them, because extra work can hide there. */
  unread: string[];
  /** "Same budget please": the client's words that ask for more work at the old price. */
  price?: string;
  /** "But we agreed on a blog!": what the earlier messages and the brief say about it. */
  cases?: Case[];
}

const SMALL = /\b(?:hi+|hey|hello|dear|sir|madam|ma'?am|bhai|yaar|ji|team|bro|thanks?|thank you|regards|please|pls|just|check(?:ing|ed)?|quick|one|more|small|little|thing|things|question|update|kaam|aur|ek|bas|also|ok(?:ay)?|yes|no|sure|great|good|nice|perfect|morning|evening|afternoon|how|are|is|was|you|your|we|our|us|my|the|this|that|it|and|or|but|so|by|the way|hope|doing|well|let me know|when|can|could|will|would|do|did|has|have|had|be|to|for|of|in|on|at|a|an|i|me|today|now|call|soon|talk|speak|sorry|wait(?:ing)?|happy|new|year|says?|said|told|asked|brother|sister|partner|wife|husband|boss|think|thought|see|seen|saw|look(?:s|ing|ed)?|like|love|really|very|all|work|going|project|design|first|change|launch|live|go|ahead|site|website|app|page|section|option|feature|not|only|too|instead|than|then|bit|ask(?:ing|ed)?|date|shift|move|deadline|budget|price|tak|jayeg[ai]|na|kal|bhej|dung[ai]|denge|actually|makes?|needs?|wants?|add|get|give|put|show|keep|use|should|must|his|her|their|with|from|same|more|chahiye|karna|karo|kar|daal|dena|hai|ho|shuru|start|theek|thik|kab|hoga|ready|ke|ki|ka|liye|bhi|me|mein|se|par|pe)\b/gi;
/** "Can you also design our pamphlets?" has only one word that says something. It asks for work, so one word is enough. */
const REQUEST = /\b(?:(?:can|could|would|will) (?:you|we)|please|pls|kindly|add|make|design|create|include|put|need|want|also|give|change|remove|chahiye|karna|karo|kar (?:do|de|dena|dijiye)|daal|laga|bana|bhi)\b/i;
/** The parts of a message that nothing was found in, without greetings and small talk. */
function leftOver(own: string, found: Span[]): string[] {
  const parts = clauses(own).flatMap((c) => {
    const out: Span[] = [];
    let at = c.start;
    for (const m of slice(own, c).matchAll(/\s*[,:]\s+|\s+(?:and|aur|plus)\s+/gi)) { out.push({ start: at, end: c.start + m.index }); at = c.start + m.index + m[0].length; }
    return [...out, { start: at, end: c.end }];
  });
  // "Need Google Maps on the contact page": the contact page is known, the map is not. So look at what is left of each part.
  const rest = (s: Span) => found.reduce((out, f) => (overlaps(f, s) ? out.slice(0, Math.max(0, f.start - s.start)) + " ".repeat(Math.min(s.end, f.end) - Math.max(s.start, f.start)) + out.slice(Math.min(s.end, f.end) - s.start) : out), slice(own, s));
  return parts.filter((s) => !PRAISE.test(slice(own, s)) && (withoutClaim(rest(s).replace(SAME_PRICE, " ")).replace(SMALL, " ").match(/[\p{L}\p{M}]{3,}|\d[\d,.]{2,}/gu) ?? []).length > ((REQUEST.test(slice(own, s)) || isClaim(slice(own, s))) && !found.some((f) => overlaps(f, s)) ? 0 : 1))
    .map((s) => slice(own, s).replace(/\s+/g, " ").replace(/^(?:[\s,.;:]|(?:and|aur|also|plus|but)\s)+|[\s,.;:]+$/gi, "")).filter(Boolean);
}


const ORDER: Row["kind"][] = ["new", "changed", "dropped", "reopened", "open", "settled", "agreed"];
const row = (p: Point, kind: Row["kind"], why?: string): Row => ({ id: p.id, kind, title: p.title, now: p.quotes.join("”, “"), why, field: p.field });

/** Extra work first, then what is not clear, and last what was in the brief all along. */
export function sortOut(u: Updated): Pick<Later, "rows" | "unread" | "price"> {
  const listed = new Set(u.changes.map((c) => c.id));
  // "Make it pop" is new and vague. It is nobody's yes yet, so it is listed as a question.
  const vague = u.points.filter((p) => p.label === "unclear" && p.spans.some((s) => s.start >= u.start) && !listed.has(p.id) && !/^The day of the event/.test(p.why)).map((p) => row(p, "open", p.why));
  // One reader saw something and the other did not. It is only in the brief when the brief really says it.
  const agreed = u.points.filter((p) => p.label === "confirmed" && !p.excluded && p.spans.some((s) => s.start < u.start)), value = (p: Point) => valueOf(p.field, p.quotes, u.words);
  const says = (n: Point) => n.label === "confirmed" || agreed.some((p) => p.field === n.field && (covers(p, n) || (value(n) !== "" && sameValue(n.field, value(p), value(n)))));
  const rows: Row[] = [...u.changes.map(({ id, kind, title, now, was, why }) => ({ id, kind, title, now, was, why, field: u.points.find((p) => p.id === id)?.field })), ...vague, ...u.known.map((p) => (says(p) ? row(p, "agreed") : row(p, "open", p.why)))];
  const own = u.words.slice(u.start), price = own.match(SAME_PRICE)?.[0].trim();
  const found = [...u.points, ...u.known].flatMap((p) => p.spans).filter((s) => s.start >= u.start).map((s) => ({ start: s.start - u.start, end: s.end - u.start }));
  return {
    price, unread: leftOver(own, found),
    rows: rows.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)).filter((r, i, all) => !all.slice(0, i).some((x) => x.now === r.now || (r.kind !== "agreed" && x.now.toLowerCase().includes(r.now.toLowerCase())))), // the same words once
  };
}

/** Work or dates that were not in the agreed brief. */
export const isExtra = (r: Row) => r.kind === "new" || r.kind === "changed" || r.kind === "reopened";
/** It was open when they said yes, so no price covers it yet: "Will you host it for us?" */
export const wasOpen = (r: Row) => r.kind === "settled";

/** A polite answer to send back. It only quotes the client, and it never names a price or a date for you. */
export function laterReply({ rows, price, cases = [] }: Pick<Later, "rows" | "price" | "cases">, lang: Lang): string {
  const t = (en: string, hi: string) => (lang === "hi" ? hi : en), of = (...kinds: Row["kind"][]) => rows.filter((r) => kinds.includes(r.kind));
  const part = (name: string, list: Row[], was = false) => (list.length ? `${name}\n${list.map((r) => `- “${r.now}”${was && r.was ? t(` (before: “${r.was}”)`, ` (pehle: “${r.was}”)`) : ""}`).join("\n")}` : "");
  const extra = rows.some(isExtra), unclear = of("open").length > 0;
  return [
    t("Hi! Thank you for your message. I checked it against the brief we agreed.", "Hi! Message ke liye thank you. Maine ise hamare final brief se milaya."),
    part(t("This is new:", "Ye naya hai:"), of("new")),
    part(t("This changes what we agreed:", "Isse tay ki hui baat badalti hai:"), of("changed", "reopened"), true),
    part(t("This is no longer needed:", "Ye ab nahi chahiye:"), of("dropped")),
    part(t("Please tell me a little more about this:", "Iske baare me thoda aur bataiye:"), of("open")),
    part(t("This was still open, and now it is clear:", "Ye point khula tha, ab clear hai:"), of("settled")),
    part(t("This is already in the brief:", "Ye pehle se brief me hai:"), of("agreed")),
    ...cases.map((c) => claimReply(c, lang === "hi")),
    extra && price ? t(`You wrote “${price}”. This was not in the brief, so I will send you the price and the new date first, and start on it after your yes.`, `Aapne “${price}” likha hai. Ye kaam brief me nahi tha, isliye pehle price aur nayi date bhej di jayegi, aur aapki haan ke baad hi kaam shuru hoga.`)
      : extra ? t("New work can change the price and the date. I will send you both first, and start on it after your yes.", "Naye kaam se price aur date badal sakti hai. Pehle dono aapko bhej diye jayenge, aur aapki haan ke baad hi kaam shuru hoga.")
      : rows.some(wasOpen) ? t("If this changes the price or the date, I will tell you before I start on it.", "Agar isse price ya date badalti hai, to kaam shuru karne se pehle aapko bata diya jayega.")
      : unclear ? "" : rows.length ? t("So the price and the date stay the same.", "Isliye price aur date wahi rahegi.") : cases.some((c) => c.claimed) ? "" : t("I found nothing in it that changes our brief. If I missed something, please tell me.", "Isme brief badalne wali koi baat nahi mili. Kuch chhoot gaya ho to bata dijiye."),
  ].filter(Boolean).join("\n\n");
}
