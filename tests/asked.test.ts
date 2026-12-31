import { describe, expect, it } from "vitest";
import { answerTo } from "@/lib/asked";
import { readChat } from "@/lib/chat";
import { applyReply, type Draft, newDraft } from "@/lib/draft";
import { EXAMPLES } from "@/lib/examples";
import { reviewChat } from "@/lib/reply";
import { review } from "@/lib/review";
import { COACHING } from "./helpers";

const make = (t: string): Draft => { const c = readChat(t); return c ? newDraft(t, reviewChat(t, c, c.client, null), c.client) : newDraft(t, review(t, null)); };
const bakery = make(EXAMPLES[0].text), chat = make(EXAMPLES[1].text), coaching = make(COACHING);
const told = (d: Draft, q: string) => answerTo(d, q)!.told.map((h) => [h.label, h.quote, ...(h.answer ? [h.answer] : [])]);

describe("asking what was said", () => {
  it.each<[string, string, string]>([
    ["Did they ask for a blog?", "unclear", "Maybe a blog later"], ["Who sends the photos?", "confirmed", "My sister will send the photos"], ["login", "confirmed", "We don't need a login"],
    ["when is the deadline?", "unclear", "Need it ASAP, the festival rush starts soon"], ["did they say 5 pages?", "confirmed", "Five pages: Home, Menu, About, Gallery and Contact"], ["what about a gallery", "confirmed", "Five pages: Home, Menu, About, Gallery and Contact"],
  ])("bakery: %s", (q, label, quote) => expect(told(bakery, q)).toEqual([[label, quote]]));
  it.each<[string, string[]]>([
    ["kab tak chahiye", ["confirmed", "Live by 25 January", "haan"]], ["Do they pay online?", ["confirmed", "Customers online payment karenge?", "abhi nahi, shayad baad me. WhatsApp pe order aa jaye bas"]],
    ["login chahiye kya", ["confirmed", "Login nahi chahiye"]], ["did they say 30k?", ["confirmed", "Live by 25 January, 30k total, theek hai?", "haan"]], ["who sends photos", ["confirmed", "photos main bhej dungi"]],
  ])("a chat in Hinglish: %s", (q, line) => expect(told(chat, q)).toEqual([line]));
  it("names who wrote it and when", () => {
    expect(answerTo(chat, "WhatsApp order")!.told[0]).toMatchObject({ by: "client", when: "10:08 am, 28/12/2026" });
    expect(answerTo(chat, "deadline")!.told[0]).toMatchObject({ by: "you", when: "10:09 am, 28/12/2026" });
  });
  it("says that nobody said it, and never more than that", () => {
    expect(answerTo(bakery, "gift cards")).toMatchObject({ told: [], missing: [], messages: 1 });
    expect(answerTo(chat, "blog")).toMatchObject({ told: [], missing: [], messages: 8 });
    expect(answerTo(bakery, "What is the budget?")).toMatchObject({ told: [], missing: ["Budget"] });
    // The photos do not answer who writes the text.
    expect(answerTo(bakery, "who writes the text")).toMatchObject({ told: [], missing: ["Page text"] });
  });
  it("does not let another number pass", () => {
    for (const [d, q] of [[bakery, "did they say 10 pages?"], [chat, "did they say 40k?"], [coaching, "did they say 5 March?"]] as const) expect(answerTo(d, q)!.near, q).toBe(true);
    // The day that was asked for comes first. The other day is shown too, because the two do not fit.
    expect(told(coaching, "did they say 1 February?").map(([, q]) => q)).toEqual(["My partner says it has to be live by 1 February", "live by 10 February 2027"]);
    expect(told(coaching, "when must it be live")).toHaveLength(2);
  });
  it("finds a reply too, and what the agreed brief says", () => {
    const next = applyReply(bakery, "1. 15 February 2027\n2. I will write the text myself", null);
    expect(answerTo(next, "when must it be live?")!.told[0]).toMatchObject({ quote: "15 February 2027", when: "their reply", label: "confirmed" });
    expect(answerTo({ ...bakery, agreed: { on: "1 January 2027", text: "Pages\n- Five pages: Home, Menu, About, Gallery and Contact" } }, "gallery")!.brief).toContain("Gallery");
  });
  it("only ever shows words that stand in the conversation", () => {
    for (const text of [...EXAMPLES.map((e) => e.text), "constructor __proto__ <script>alert(1)</script> budget 5000 (deadline) \\d+ [pages]"]) { const d = make(text); for (const q of ["deadline", "budget", "pages", "photos", "payment login", "blog", "logo style", "who approves", "website", "5", "₹25,000", "app", "constructor", "\\d+(", "ब्लॉग"]) for (const h of answerTo(d, q)?.told ?? []) { expect(text.replace(/\s+/g, " ")).toContain(h.quote.replace(/…$/, "")); if (h.answer) expect(text.replace(/\s+/g, " ")).toContain(h.answer.replace(/…$/, "")); } }
  });
  it("waits for a word", () => { for (const q of ["", " ", "?", "a"]) expect(answerTo(bakery, q)).toBeNull(); });
});
