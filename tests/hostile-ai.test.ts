import { expect, it } from "vitest";
import { clientOnly, readChat } from "@/lib/chat";
import { INFO } from "@/lib/decisions";
import { applyReply, newDraft } from "@/lib/draft";
import { reviewChat } from "@/lib/reply";
import { review } from "@/lib/review";
import { DECISIONS, type Field, type Proposal } from "@/lib/types";
import { BAKERY, CHAT, COACHING, LOGO, ONE_LINE } from "./helpers";

/** Same numbers on every run, so a failure can be repeated. */
function dice(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MESSAGES = [BAKERY, ONE_LINE, COACHING, LOGO,
  "need site for gym 4 pages no blog maybe shop later pay by upi asap budget 15k",
  "We need an online store for candles. We will send the photos, you write the descriptions. Launch by 20 January 2027. No login.",
  "Bhai gym ki website chahiye, 4 pages, login nahi chahiye, shayad baad me blog bhi. 15 march 2027 tak chahiye, budget 20 hazar",
  "मुझे अपनी दुकान के लिए वेबसाइट चाहिए। लॉगिन नहीं चाहिए। फोटो मैं भेज दूंगी। बजट 20 हजार है। शायद ब्लॉग भी"];
const INVENTED = ["blockchain", "twelve", "guaranteed", "multilingual chatbot", "99", "by 31 March 2031"];
const FAKE = /blockchain|twelve|guaranteed|chatbot|\b99\b|2031/;
const FIELDS: Field[] = ["project", ...DECISIONS];

/** Six suggestions: some true, some with an invented word, some in the wrong order, some made up, most under the wrong decision. */
function lies(text: string, roll: () => number): Proposal[] {
  const pick = <T,>(a: readonly T[]) => a[Math.floor(roll() * a.length)], words = text.split(/\s+/);
  return Array.from({ length: 6 }, () => {
    const from = Math.floor(roll() * words.length), bit = words.slice(from, from + 1 + Math.floor(roll() * 6)), trick = roll();
    if (trick < 0.25) bit.splice(Math.floor(roll() * bit.length), 0, pick(INVENTED)); // adds a word
    else if (trick < 0.35) bit.reverse(); // changes the order
    else if (trick < 0.45) return { field: pick(FIELDS), quote: pick(INVENTED), value: "Confirmed by the client", by: "ai" as const, stance: "wants" as const };
    return { field: pick(FIELDS), quote: bit.join(" "), value: roll() < 0.2 ? `${pick([3, 99, 2031])} items` : "", by: "ai" as const, stance: "wants" as const };
  });
}

it("4,000 answers from an AI that lies: nothing invented is ever shown", () => {
  const roll = dice(2026);
  let shown = 0, refused = 0;
  for (let round = 0; round < 4000; round++) {
    const text = MESSAGES[round % MESSAGES.length], proposals = lies(text, roll);
    const r = review(text, { proposals });
    refused += r.rejected.length;
    for (const p of r.points) {
      if (p.label === "missing") { expect(p.quotes).toEqual([]); continue; }
      shown++;
      expect(p.quotes.length).toBeGreaterThan(0);
      p.spans.forEach((s, i) => expect(text.slice(s.start, s.end)).toBe(p.quotes[i]));
      expect(p.quotes.join(" ")).not.toMatch(FAKE);
      // What the client refused or was unsure about can never come out as something to build.
      if (p.label === "confirmed" && !p.excluded && p.field !== "project") expect(p.quotes.join(" ")).not.toMatch(/^(?:a )?(?:blog|login|shop later|app later|ब्लॉग|लॉगिन)$/i);
    }
    for (const d of DECISIONS) if (INFO[d].kinds.includes(r.kind)) expect(r.points.some((p) => p.field === d)).toBe(true);
  }
  expect(shown).toBeGreaterThan(20_000);
  expect(refused).toBeGreaterThan(5_000);
}, 60_000);

it("1,000 chats: words the client did not write are never shown as theirs", () => {
  const roll = dice(7), chat = readChat(CHAT)!, own = clientOnly(CHAT, chat, chat.client);
  for (let round = 0; round < 1000; round++) for (const p of reviewChat(CHAT, chat, chat.client, { kind: "site", proposals: lies(CHAT, roll) }).points) {
    p.spans.forEach((s, i) => expect(CHAT.slice(s.start, s.end)).toBe(p.quotes[i]));
    expect(p.quotes.join(" ")).not.toMatch(FAKE);
    // The freelancer's words appear only next to the client's answer to them.
    p.spans.forEach((s, i) => { if (own.slice(s.start, s.end) !== p.quotes[i]) { expect(p.asked).toBeTruthy(); expect(own).toContain(p.quotes.at(-1)); } });
  }
}, 60_000);

it("1,000 replies: nothing invented gets in, and no old answer is lost without a trace", () => {
  const roll = dice(11), replies = ["1. Home, Menu and Contact\n2. 10 March 2027\n3. me", "Make it 6 pages. No blog please, thanks", "Haan theek hai. Text aap likh dena, 20 feb 2027 tak chahiye", "ok"];
  for (let round = 0; round < 1000; round++) {
    const text = MESSAGES[round % MESSAGES.length], reply = replies[round % replies.length], before = newDraft(text, review(text, null));
    const next = applyReply(before, reply, lies(reply, roll));
    for (const p of next.review.points) {
      p.spans.forEach((s, i) => expect(next.text.slice(s.start, s.end)).toBe(p.quotes[i]));
      expect(p.quotes.join(" ")).not.toMatch(FAKE);
    }
    const now = next.review.points.flatMap((p) => [...p.quotes, ...(p.was ?? [])]);
    for (const p of before.review.points) if (p.label === "confirmed") for (const q of p.quotes) expect(now, q).toContain(q);
  }
}, 60_000);

it("answers fast on the worst 8,000 characters", () => {
  for (const s of ["logo ready ", "website for a ", "a ", "1 ", "(((", "we will send ", "page ", "nahi chahiye ", "login ya ", "लॉगिन नहीं ", "Me: ok?\nClient: yes\n"]) {
    const started = performance.now();
    review(s.repeat(8000 / s.length), null);
    expect(performance.now() - started, s).toBeLessThan(3000);
  }
});
