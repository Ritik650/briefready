import { expect, it } from "vitest";
import { INFO } from "@/lib/decisions";
import { review } from "@/lib/review";
import { DECISIONS, type Field, type Proposal } from "@/lib/types";
import { BAKERY, COACHING, LOGO, ONE_LINE } from "./helpers";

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
  "We need an online store for candles. We will send the photos, you write the descriptions. Launch by 20 January 2027. No login."];
const INVENTED = ["blockchain", "twelve", "guaranteed", "multilingual chatbot", "99", "by 31 March 2031"];

it("4,000 answers from an AI that lies: nothing invented is ever shown", () => {
  const roll = dice(2026), pick = <T,>(a: readonly T[]) => a[Math.floor(roll() * a.length)];
  const fields: Field[] = ["project", ...DECISIONS];
  let shown = 0, refused = 0;
  for (let round = 0; round < 4000; round++) {
    const text = pick(MESSAGES), words = text.split(/\s+/);
    const proposals: Proposal[] = Array.from({ length: 6 }, () => {
      const from = Math.floor(roll() * words.length), bit = words.slice(from, from + 1 + Math.floor(roll() * 6));
      const trick = roll();
      if (trick < 0.25) bit.splice(Math.floor(roll() * bit.length), 0, pick(INVENTED)); // adds a word
      else if (trick < 0.35) bit.reverse(); // changes the order
      else if (trick < 0.45) return { field: pick(fields), quote: pick(INVENTED), value: "Confirmed by the client", by: "ai" };
      return { field: pick(fields), quote: bit.join(" "), value: roll() < 0.2 ? `${pick([3, 99, 2031])} items` : "", by: "ai" };
    });
    const r = review(text, { proposals });
    refused += r.rejected.length;
    for (const p of r.points) {
      if (p.label === "missing") { expect(p.quotes).toEqual([]); continue; }
      shown++;
      expect(p.quotes.length).toBeGreaterThan(0);
      p.spans.forEach((s, i) => expect(text.slice(s.start, s.end)).toBe(p.quotes[i]));
      expect(p.quotes.join(" ")).not.toMatch(/blockchain|twelve|guaranteed|chatbot|\b99\b|2031/);
      // What the client refused or was unsure about can never come out as something to build.
      if (p.label === "confirmed" && !p.excluded && p.field !== "project") expect(p.quotes.join(" ")).not.toMatch(/^(?:a )?(?:blog|login|shop later|app later)$/i);
    }
    for (const d of DECISIONS) if (INFO[d].kinds.includes(r.kind)) expect(r.points.some((p) => p.field === d)).toBe(true);
  }
  expect(shown).toBeGreaterThan(20_000);
  expect(refused).toBeGreaterThan(5_000);
}, 60_000);

it("answers fast on the worst 8,000 characters", () => {
  for (const s of ["logo ready ", "website for a ", "a ", "1 ", "(((", "we will send ", "page "]) {
    const started = performance.now();
    review(s.repeat(8000 / s.length), null);
    expect(performance.now() - started, s).toBeLessThan(3000);
  }
});
