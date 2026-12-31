import { describe, expect, it } from "vitest";
import answers from "../eval/later-answers.json";
import { sets } from "../eval/later.json";
import { agreedText, briefText, draftChecklist } from "@/lib/brief";
import { applyAnswers, applyReply, checkLater, type Draft, newDraft } from "@/lib/draft";
import { isExtra, laterReply } from "@/lib/later";
import { makeLink } from "@/lib/link";
import type { Way } from "@/lib/options";
import { review } from "@/lib/review";
import type { Field, Proposal } from "@/lib/types";
import { BAKERY } from "./helpers";

const agreed: Draft = applyReply(newDraft(BAKERY, review(BAKERY, null)), "1. 15 February 2027\n2. I will write it\n3. I give the final yes\n4. Pay online\n5. Simple, white and pink", null);
const check = (message: string, ai: Proposal[] | null = null) => checkLater(agreed, message, ai);
const rows = (message: string) => check(message).rows.map((r) => `${r.kind}: ${r.now}`);
const suggest = (...p: [Field, string][]): Proposal[] => p.map(([field, quote]) => ({ field, quote, by: "ai" }));

describe("a message after the client's yes", () => {
  it.each<[string, string[]]>([
    // Beyond the brief
    ["Can we also add a login for regular customers?", ["changed: add a login for regular customers"]],
    ["Actually please make it live by 1 February 2027.", ["changed: live by 1 February 2027"]],
    ["Make it 8 pages instead of 5", ["changed: 8 pages"]],
    ["And a page for wedding cakes please", ["new: page for wedding cakes"]],
    ["Can you add live chat on the site?", ["new: Can you add live chat on the site"]],
    ["I showed it to my partner, she wants an app too.", ["new: she wants an app too"]],
    ["Customers ke liye login bhi chahiye", ["changed: Customers ke liye login bhi chahiye"]],
    // Taken out
    ["Please remove the Gallery page, we do not need it now.", ["dropped: remove the Gallery page"]],
    ["We do not need the About page any more", ["dropped: We do not need the About page any more"]],
    // Not clear
    ["Could you make it a bit more premium?", ["open: premium"]],
    // In the brief all along, in the same or in other words
    ["Customers can order cakes online, right?", ["agreed: Customers can order cakes online"]],
    ["Live by 15 Feb, correct?", ["agreed: Live by 15 Feb"]],
    ["Site 15 February tak live ho jayegi na?", ["agreed: 15 February"]],
    ["5 pages is fine. Home, Menu, About, Gallery and Contact.", ["agreed: 5 pages", "agreed: Home, Menu, About, Gallery and Contact"]],
    ["The photos will come from my sister this week.", ["agreed: The photos will come from my sister this week"]],
    ["Login ki zarurat nahi hai, bas order aa jaye.", ["agreed: bas order aa jaye", "agreed: Login ki zarurat nahi hai"]],
    ["Can we get the source code?", ["new: source code"]],
    ["Remove the About page and add a Team page", ["new: Team page", "dropped: Remove the About page"]],
    // It was open when they said yes
    ["Will you host it for us?", ["settled: Will you host it for us"]],
    // Asks for nothing
    ["ok", []], ["Hi", []], ["Perfect, go ahead!", []], ["Theek hai, shuru karo", []],
    ["Looks great, thank you!", []], ["Hi, looks great!", []], ["Everything is fine. Go ahead.", []], ["When will you send the first design?", []], ["The logo file is attached.", []],
  ])("%s", (message, want) => expect(rows(message)).toEqual(want));

  it("counts the pages that were agreed by name", () => {
    const text = "Website for our school with pages Home, About, Courses, Fees and Contact.", d = newDraft(text, review(text, null));
    expect(checkLater(d, "Can we do 10 pages instead?", null).rows.map((r) => `${r.kind}: ${r.now}`)).toEqual(["changed: 10 pages"]);
  });
  it("lists the same words once, however many ways they were filed", () => {
    const l = check("My husband feels the logo should be redesigned as well.", suggest(["project", "logo should be redesigned"], ["look", "logo should be redesigned"], ["functions", "logo should be redesigned"]));
    expect(l.rows).toHaveLength(1);
  });
  it("changes nothing until you say so", () => {
    const before = JSON.stringify(agreed), l = check("Add a login for staff. Remove the Gallery page.");
    expect(JSON.stringify(agreed)).toBe(before);
    expect(l.next.review.points.some((p) => p.quotes.includes("Add a login for staff"))).toBe(true);
  });
  it("takes one page off the list and leaves the others", () => {
    const list = draftChecklist(check("We do not need the About page any more").next.review).map((i) => i.text);
    expect(list.slice(0, 4)).toEqual(["Home page", "Menu page", "Gallery page", "Contact page"]);
    expect(list).not.toContain("About page");
  });
  it("hands over what it cannot match, so extra work never passes without a word", () => {
    expect(check("Can you also design our pamphlets?").unread).toEqual(["Can you also design our pamphlets"]);
    expect(check("Also need Google Maps on the contact page").unread).toEqual(["need Google Maps on the contact page"]);
    expect(check("My brother says we need delivery tracking, WhatsApp button and Hindi version of the site.").unread).toEqual(["Hindi version of the site"]);
    expect(check("Hi Rahul, how are you? Thanks!").unread).toEqual([]);
  });
  it.each([["Add a blog, same budget please", "same budget please"], ["Add a login. No extra cost right?", "No extra cost"], ["Login bhi daal do, isi budget me", "isi budget me"], ["Login bhi chahiye. Budget same rahega.", "Budget same rahega"], ["Add a chat. It should not cost extra, right?", "should not cost extra"]])("sees that %s wants the old price", (message, want) => {
    expect(check(message).price).toBe(want);
    expect(check(message).rows.some((r) => /budget|cost/i.test(r.now) && isExtra(r))).toBe(false);
  });
  it("puts the AI through the same check", () => {
    const l = check("Please add a counter for visitors", suggest(["functions", "a counter for visitors"], ["budget", "50,000 rupees"]));
    expect(l.rows.filter(isExtra).map((r) => r.now)).toEqual(["a counter for visitors"]);
    expect(l.next.text).not.toContain("50,000");
  });
});

describe("an AI that leaves something out", () => {
  const lower = (x: string) => x.toLowerCase(), has = (list: string[], word: string) => list.some((x) => lower(x).includes(lower(word)));
  const all = sets.flatMap((s) => { const brief = applyReply(newDraft(s.first, review(s.first, null)), s.answers, null); return s.messages.map((m) => ({ ...m, brief })); });
  /** Extra work that is neither named nor handed over to read. */
  const lost = (n: number, ai: Proposal[], words = all[n].extra) => {
    const l = checkLater(all[n].brief, all[n].text, ai), seen = l.rows.filter((r) => r.kind !== "agreed").map((r) => r.now);
    return words.filter((w) => !has(seen, w) && !has(l.unread, w)).map((w) => `${all[n].text} -> ${w}`);
  };
  it("loses nothing in 51 messages when the AI finds nothing at all", () => expect(all.flatMap((_, n) => lost(n, []))).toEqual([]));
  it("loses nothing when Gemini's real answers skip one request at a time", () => {
    expect(all.flatMap((m, n) => m.extra.flatMap((w) => lost(n, (answers[n] as [Field, string][]).filter(([, q]) => !has([q], w) && !has([w], q)).map(([field, quote]) => ({ field, quote, by: "ai" as const })), [w])))).toEqual([]);
  });
  it("keeps the agreed pages when only one reader saw a change to them", () => {
    const l = check("Please remove the Gallery page, we do not need it now.", []);
    expect(l.rows.map((r) => `${r.kind}: ${r.now}`)).toEqual(["open: remove the Gallery page"]);
    expect(l.next.review.points.some((p) => p.field === "pages" && p.label === "confirmed")).toBe(true);
  });
});

describe("the answer to send", () => {
  it("sorts the points, quotes the client and promises no price", () => {
    const reply = laterReply(check("Please make it live by 1 February 2027 and add live chat. Same budget please. Customers can order cakes online, right?"), "en");
    expect(reply).toBe(`Hi! Thank you for your message. I checked it against the brief we agreed.

This is new:
- “add live chat”

This changes what we agreed:
- “live by 1 February 2027” (before: “15 February 2027”)

This is already in the brief:
- “Customers can order cakes online”

You wrote “Same budget please”. This was not in the brief, so I will send you the price and the new date first, and start on it after your yes.`);
  });
  it("says so when nothing changes", () => {
    expect(laterReply(check("Customers can order cakes online, right?"), "en")).toContain("So the price and the date stay the same.");
    expect(laterReply(check("Customers can order cakes online, right?"), "hi")).toContain("Isliye price aur date wahi rahegi.");
  });
});

describe("the yes belongs to one text", () => {
  const on = "31 December 2026", d: Draft = { ...agreed, agreed: { on, text: agreedText(agreed) } };
  it("is printed on the brief", () => expect(briefText(d)).toMatch(/^PROJECT BRIEF \(AGREED WITH THE CLIENT ON 31 DECEMBER 2026\)/));
  it("is gone from the brief when a line changes, and stays when an item is ticked off", () => {
    expect(briefText({ ...d, lines: d.lines.map((l) => (l.field === "deadline" ? { ...l, text: "20 February 2027" } : l)) })).toMatch(/^PROJECT BRIEF \(DRAFT\)/);
    expect(briefText({ ...d, items: d.items.map((i) => ({ ...i, done: true })) })).toMatch(/^PROJECT BRIEF \(AGREED/);
  });
});

describe("an answer from the link, and a later message about the same thing", () => {
  const EN = "We need a website for our bakery. Five pages: Home, Menu, About, Gallery and Contact. Customers should order cakes online. Maybe a blog later.";
  const HI = "Mujhe apni bakery ke liye website chahiye. 5 pages: Home, Menu, About, Gallery aur Contact. Customers online cake order kar sake. Shayad baad me blog bhi.";
  /** The client taps one answer, says yes to the brief, and writes again. Does the app say that something is beyond the brief? */
  const asks = (lang: "en" | "hi", way: Way, tap: number, message: string) => {
    const text = lang === "hi" ? HI : EN, first = newDraft(text, review(text, null)), d: Draft = { ...first, lang, asks: first.asks.map((a) => ({ ...a, on: true })) };
    const link = makeLink(d, new Date("2026-12-31T10:00")), n = link.asks.findIndex((a) => a.way === way);
    expect(n, `a question about ${way}`).toBeGreaterThan(-1);
    const next = applyAnswers({ ...d, links: [link] }, link, { id: link.id, also: "", list: link.asks.map((_, i) => ({ taps: i === n ? [tap] : [], own: "" })) }, null);
    const { rows, unread } = checkLater({ ...next, agreed: { on: "31 December 2026", text: agreedText(next) } }, message, null);
    return rows.some((r) => r.kind !== "agreed" && r.kind !== "settled") || unread.length > 0;
  };
  // "Pay online" and "pay when they collect it" share a word. A live test called the first one agreed after a yes to the second.
  it.each<["en" | "hi", Way, number, string]>([
    ["en", "pay", 1, "Customers should also be able to pay online"], ["en", "pay", 1, "Please add online payment"], ["en", "pay", 1, "Please add UPI payment"], ["en", "pay", 0, "Please add cash on delivery too"],
    ["hi", "pay", 1, "Online payment bhi chahiye"], ["hi", "pay", 1, "Customers online pay kar sake"], ["hi", "pay", 0, "Cash on delivery bhi chahiye"],
    ["en", "both", 1, "I will write the text myself"], ["en", "both", 1, "Please use stock photos"], ["en", "both", 0, "Please write the text for me"], ["en", "both", 3, "I will send the photos myself"],
    ["hi", "both", 1, "Text main likh dungi"], ["hi", "both", 1, "Stock photos use kar lijiye"], ["hi", "both", 0, "Text aap likh dijiye"],
    ["en", "final", 0, "My partner gives the final yes"], ["en", "final", 0, "My partner must approve it too"], ["hi", "final", 0, "Final haan mera partner karega"],
    ["en", "now", 0, "We do not need the blog any more"], ["en", "now", 1, "Please add the blog now"], ["en", "now", 2, "Please add a blog"], ["hi", "now", 1, "Blog abhi add kar do"], ["hi", "now", 2, "Blog bhi add kar do"],
    ["en", "who", 1, "It is also for tourists"], ["hi", "who", 1, "Tourists ke liye bhi hona chahiye"], ["en", "platform", 1, "Please use Wix"], ["hi", "platform", 1, "Shopify me banana hai"],
  ])("%s, %s, answer %i: “%s” is beyond the brief", (...x) => expect(asks(...x)).toBe(true));
  it.each<["en" | "hi", Way, number, string]>([
    ["en", "pay", 0, "Please add online payment"], ["en", "pay", 2, "Customers should be able to pay online"], ["en", "pay", 2, "Please add cash on delivery"], ["hi", "pay", 0, "Online payment bhi chahiye"], ["hi", "pay", 2, "Online payment bhi chahiye"],
    ["en", "both", 0, "I will send the photos tomorrow"], ["en", "both", 1, "You write the text, right?"], ["hi", "both", 0, "Photos main bhej dungi"], ["en", "now", 0, "The blog is included, right?"], ["en", "platform", 1, "WordPress is fine"],
  ])("%s, %s, answer %i: “%s” is in the brief", (...x) => expect(asks(...x)).toBe(false));
});
