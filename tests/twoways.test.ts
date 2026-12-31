import { describe, expect, it } from "vitest";
import { agreedText } from "@/lib/brief";
import { applyAnswers, askWhich, type Draft, inLanguage, newDraft } from "@/lib/draft";
import { type Answers, makeLink, readSheet, sheetUrl } from "@/lib/link";
import { choices } from "@/lib/options";
import { review } from "@/lib/review";
import { twoWays } from "@/lib/twoways";
import { BAKERY, COACHING } from "./helpers";

const make = (t: string): Draft => ({ ...newDraft(t, review(t, null)), id: "d" }), ways = (d: Draft) => twoWays(d.review.points, d.words, d.lang);
const YOGA = "Hi, I need a website for my yoga studio. 4 pages: Home, Classes, Fees and Contact. People should be able to book a class online. No login please.";

describe("clear words that are two different jobs", () => {
  it.each<[string, string, string[]]>([
    ["an order", BAKERY, ["two-order"]], ["a booking", YOGA, ["two-book"]], ["fees online", COACHING, ["two-pay"]],
    ["a chat", "I need a website for my clinic. Patients should be able to use a live chat.", ["two-chat"]],
    ["tracking", "Website for my courier company. Customers should be able to track their parcels.", ["two-track"]],
    ["Hinglish", "Mujhe yoga studio ke liye website chahiye. Log online class book kar saken.", ["two-book"]],
  ])("sees %s", (_, text, ids) => expect(ways(make(text)).map((t) => t.id)).toEqual(ids));
  it.each<[string, string]>([
    ["the client said which one", "Website for my salon. Customers send a request for an appointment and we confirm it."], ["free times are named", "Website for my salon. Customers book free slots in a calendar."],
    ["the payment company is named", "Website for my school. Parents pay fees online with Razorpay."], ["WhatsApp is named", "Website for my shop. Customers chat with us on WhatsApp."],
    ["it is not wanted", "Website for my salon. No online booking please."], ["it is only a maybe", "Website for my salon. Maybe people can book an appointment later."],
    ["it is there already", "New logo for my website. We already have the booking website set up."], ["it is a wish for business", "Website for my hotel that should convert visitors into bookings."], ["a tool that writes", "Website for my shop, 5 pages. Use Chat GPT to create the content."],
  ])("says nothing when %s", (_, text) => expect(ways(make(text))).toEqual([]));
  it("leaves the label alone and only offers the question", () => {
    const d = make(YOGA), t = ways(d)[0], p = d.review.points.find((x) => x.id === t.point)!;
    expect(p.label).toBe("confirmed");
    expect(t.text).toBe(`You wrote “${t.quote}”. Is a booking fixed at once, or do you confirm it first?`);
    expect(d.asks.some((a) => a.id === t.id)).toBe(false);
    const asked = askWhich(d, t);
    expect(asked.asks[0]).toMatchObject({ id: "two-book", on: true });
    expect(askWhich(asked, t).asks.filter((a) => a.id === t.id)).toHaveLength(1);
    expect(asked.asks.filter((a) => a.on)).toHaveLength(d.asks.filter((a) => a.on).length + 1);
    expect(inLanguage(asked, "hi").asks[0].text).toContain("Booking turant pakki ho jaye");
  });
  it("goes to the client with ready answers, and the answer settles it", () => {
    const d = askWhich(make(YOGA), ways(make(YOGA))[0]), link = makeLink(d), sheet = readSheet(new URL(sheetUrl("https://x.test", link, { name: "", phone: "" })).hash)!;
    expect(choices(sheet.asks[0], "en").options.map((o) => o.text)).toEqual(["They send a request, and we confirm it", "Fixed at once, from our free times"]);
    const a: Answers = { id: link.id, also: "", list: sheet.asks.map((_, i) => ({ taps: i ? [] : [0], own: "" })) }, next = applyAnswers({ ...d, links: [link] }, link, a, null);
    const p = next.review.points.filter((x) => x.asked?.includes("Is a booking fixed at once"));
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ field: "functions", label: "confirmed", quotes: ["They send a request, and we confirm it"] });
    expect(agreedText(next)).toContain("book a class online");
    expect(agreedText(next)).toContain("They send a request, and we confirm it");
    expect(ways(next)).toEqual([]);
  });
  it("points at the question that already asks for it", () => {
    const d = make(BAKERY), t = ways(d)[0];
    expect(t.covered).toBe("q-payments");
    const off = { ...d, asks: d.asks.map((a) => (a.id === "q-payments" ? { ...a, on: false } : a)) }, on = askWhich(off, t);
    expect(on.asks.find((a) => a.id === "q-payments")!.on).toBe(true);
    expect(on.asks).toHaveLength(d.asks.length);
    const link = makeLink(on), n = link.asks.findIndex((a) => a.id === "q-payments");
    expect(choices(link.asks[n], "en").options.map((o) => o.text)).toEqual(["Pay online", "Pay when they receive or collect it", "Both ways", "They only send the order, and we confirm it"]);
    const next = applyAnswers({ ...on, links: [link] }, link, { id: link.id, also: "", list: link.asks.map((_, i) => ({ taps: i === n ? [3] : [], own: "" })) }, null);
    expect(ways(next)).toEqual([]);
    expect(next.review.points.find((p) => p.field === "payments" && p.quotes.includes("They only send the order, and we confirm it"))?.label).toBe("confirmed");
  });
});
