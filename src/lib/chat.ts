import { type Span } from "./types";

/** One message in a chat: who wrote it, and where the words are, without the name and the time. */
export interface Turn extends Span { who: string }
export interface Chat { turns: Turn[]; people: string[]; client: string }

const TIME = "\\d{1,2}[:.]\\d{2}(?:[:.]\\d{2})?(?:[\\s\\u202f\\u00a0]?[ap]\\.?m\\.?)?", DATE = "\\d{1,4}[/.-]\\d{1,2}[/.-]\\d{2,4}";
const NAME = "([^:\\n\\[\\]]{1,40}?)";
/** How a line starts when it is copied from WhatsApp on Android, on iPhone, on the web, or from Telegram. */
const HEADERS = [
  new RegExp(`^[\\u200e\\u200f]*(?:${DATE},?\\s+${TIME})\\s+[-–]\\s+${NAME}:\\s`, "i"),
  new RegExp(`^[\\u200e\\u200f]*\\[(?:${DATE},?\\s+${TIME}|${TIME},?\\s+${DATE})\\]\\s+${NAME}:\\s`, "i"),
  new RegExp(`^${NAME},\\s\\[${DATE},?\\s+${TIME}\\]:?(?:\\s|$)`, "i"),
  // Read from a screenshot, where a message shows its time but not its date.
  new RegExp(`^\\[${TIME}\\]\\s+${NAME}:\\s`, "i"),
];
/** Lines that the app wrote itself, such as "Messages are end-to-end encrypted". */
const SYSTEM = new RegExp(`^[\\u200e\\u200f]*(?:\\[?${DATE},?\\s+${TIME}\\]?|\\[?${TIME},?\\s+${DATE}\\]?)`, "i");
const NOTHING = /^[\s\u200e\u200f]*(?:<[^>]*omitted>|(?:image|video|audio|sticker|gif|document|contact card) omitted|this message was deleted|you deleted this message|missed (?:voice|video) call|null)[\s.]*$/i;
/** "Budget: 20k" is a line of a brief, not a person called Budget. */
const NOT_A_NAME = /^(?:.*\b(?:budget|deadline|timeline|pages?|sections?|features?|functions?|project|platform|design|colou?rs?|fonts?|address|website|site|app|logo|links?|subject|dates?|time|scope|target|audience|goals?|content|images?|photos?|text|domain|hosting|payments?|price|cost|delivery|size|format|requirements?|notes?|e-?mail|phone|mobile|contact|services|products?|style|reference|examples?|duration|location|city|status|hi|hello|dear|namaste|also|ps|https?|step \d+|must have|nice to have)\b.*)$/i;
/** Can this stand before a colon as the name of a person? */
export const isName = (s: string) => /^[\p{L}][\p{L}\p{M}\p{N} .'()_-]{0,24}$/u.test(s) && !NOT_A_NAME.test(s) && s.split(/\s+/).length <= 3;
const CLIENT = /^(?:the )?(?:client|customer|buyer|owner)\b/i, ME = /^(?:me|you|i|us|freelancer|designer|developer|dev|agency|team|studio)\b/i;
const WANTS = /\b(?:need|needs|want|wants|looking for|require|chahiye|chaiye|chiye|banwan[aie]|banan[aie]|my (?:shop|business|company|bakery|clinic|brand)|mera|meri|hamar[ai])\b|चाहिए|बनवान/i;

/**
 * Find the messages in a pasted chat. Null when the text is not a chat. Copied from WhatsApp, a line starts with a time and
 * a name, so one person is enough there. That way the date of a message is never taken for the deadline.
 */
export function readChat(text: string): Chat | null {
  const lines = [...text.matchAll(/[^\n]+/g)].map((m) => ({ start: m.index, text: m[0] }));
  const headed = (l: string) => { for (const h of HEADERS) { const m = l.match(h); if (m) return { who: m[1].trim(), skip: m[0].length }; } return null; };
  const plain = (l: string) => { const m = l.match(/^\s*([\p{L}][\p{L}\p{M}\p{N} .'()_-]{0,24}?)\s?:\s+(?=\S)/u); return m && !NOT_A_NAME.test(m[1]) && m[1].split(/\s+/).length <= 3 ? { who: m[1].trim(), skip: m[0].length } : null; };
  let read = headed;
  if (!lines.some((l) => headed(l.text))) {
    // "Riya: hi" on every line. Two people must take turns, or both names must say who is who.
    const names = lines.map((l) => plain(l.text)?.who.toLowerCase()).filter((n) => n !== undefined);
    const kinds = new Set(names);
    if (kinds.size < 2 || kinds.size > 6 || !(names.length > kinds.size || [...kinds].some((n) => CLIENT.test(n) || ME.test(n)))) return null;
    read = plain;
  }
  const turns: Turn[] = [];
  for (const l of lines) {
    const h = read(l.text), end = l.start + l.text.length;
    if (h) turns.push({ who: h.who, start: l.start + h.skip, end });
    else if (read === headed && SYSTEM.test(l.text)) turns.push({ who: "", start: end, end });
    else if (turns.length && turns[turns.length - 1].who) turns[turns.length - 1].end = end; // a message of several lines
  }
  const real = turns.filter((t) => t.who && !NOTHING.test(text.slice(t.start, t.end)) && t.end > t.start);
  const people = [...new Set(real.map((t) => t.who))];
  if (!people.length || (read === plain && people.length < 2)) return null;
  return { turns: real, people, client: guessClient(text, real, people) };
}

/** Who is buying? The name may say it. If not, the one who says "I need" more than the others, and asks less. */
function guessClient(text: string, turns: Turn[], people: string[]): string {
  const named = people.find((p) => CLIENT.test(p));
  if (named) return named;
  const others = people.filter((p) => !ME.test(p));
  if (others.length === 1) return others[0];
  const score = (who: string) => turns.reduce((n, t) => {
    if (t.who !== who) return n;
    const said = text.slice(t.start, t.end), asks = (said.match(/\?/g) ?? []).length;
    return n + (WANTS.test(said) && !asks ? 2 : 0) - asks;
  }, turns[0].who === who ? 1 : 0);
  return [...(others.length ? others : people)].sort((a, b) => score(b) - score(a))[0];
}

/** The person to listen to: the one who was picked, or our best guess. */
export const clientIn = (chat: Chat, picked?: string) => (picked && chat.people.includes(picked) ? picked : chat.client);

/** The same text with everything but the client's words blanked out. Same length, so every position still lines up. */
export function clientOnly(text: string, chat: Chat, client: string): string {
  let out = "";
  const blank = (s: string) => s.replace(/[^\n]/g, " ");
  let at = 0;
  for (const t of chat.turns) if (t.who === client) { out += blank(text.slice(at, t.start)) + text.slice(t.start, t.end); at = t.end; }
  return out + blank(text.slice(at));
}

const STAMP = new RegExp(`(?:${DATE},?\\s+${TIME})|(?:${TIME},?\\s+${DATE})|${TIME}`, "i");
/** The date and the time in front of a message, just as the chat shows them. Empty when there are none. */
export function stampOf(text: string, t: Span): string {
  const head = text.slice(text.lastIndexOf("\n", t.start - 1) + 1, t.start);
  return head.match(STAMP)?.[0].replace(/\s+/g, " ") ?? "";
}
