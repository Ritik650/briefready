import { describe, expect, it } from "vitest";
import { checkCopy, copyOf, holds, makeFinal, makePact, offerUrl, readOffer, readVerdict, today, type Verdict, verdictMessage } from "@/lib/agree";
import { agreedText, checklistText, confirmText } from "@/lib/brief";
import { readChat } from "@/lib/chat";
import { codeOf } from "@/lib/code";
import { applyReply, type Draft, inLanguage, newDraft, takeCheck, takeYes } from "@/lib/draft";
import { ALL_TESTS, testFor, testIn, untested, withTests } from "@/lib/finish";
import { encode } from "@/lib/link";
import { reviewChat } from "@/lib/reply";
import { review } from "@/lib/review";
import { TONGUES, translate } from "@/lib/tongue";
import { HINGLISH, ROWS } from "@/lib/tongue-table";
import { BAKERY, CHAT, LOGO } from "./helpers";

const site = "https://x.test", me = { name: "Rahul", phone: "" };
const make = (text: string): Draft => { const c = readChat(text); return c?.client ? newDraft(text, reviewChat(text, c, c.client, null), c.client) : newDraft(text, review(text, null)); };
const tested = (d: Draft): Draft => ({ ...d, items: withTests(d.items, d.lang) });
const opened = (url: string) => readOffer(new URL(url).hash)!;

describe("a small test for each point", () => {
  it.each([
    ["Order cakes online", "a test order arrives"], ["Home page", "it opens on a phone with the real text"], ["Contact page", "every number and address is right"], ["Contact form", "a test message arrives"],
    ["Menu page", "every name and price is right"], ["Gallery page", "the real photos open on a phone"], ["Blog", "a new post can be added without help"], ["Booking page", "a test booking arrives"],
    ["Pay with UPI", "a small test payment arrives"], ["WhatsApp button", "one tap opens the right chat"], ["Order tracking", "a test order shows its status"], ["WhatsApp order button", "a test order arrives"],
    ["Login for members", "a new person can sign up, and log in again"], ["Google map", "the pin stands on the right place"], ["Gift card page", "it opens on a phone with the real text"], ["5 pages", "each one opens on a phone with the real text"],
    ["Newsletter", "a test email address is on the list"], ["News page", "a new post can be added without help"], ["YouTube link", "every link opens the right account"], ["Logo for my cafe", "every agreed file opens"], ["Hindi and English", "every page can be read in each language"], ["Responsive", "every page reads well on a phone"], ["Track my parcel", "a test order shows its status"],
  ])("%s: done when %s", (text, test) => expect(testFor(text)).toBe(test));
  it("reads Hinglish and Hindi", () => {
    expect(testFor("Log online class book kar sake")).toBe("a test booking arrives");
    expect(testFor("ऑनलाइन ऑर्डर")).toBe("a test order arrives");
    expect(testFor("Blog", "hi")).toBe("naya post bina madad ke joda ja sake");
  });
  it.each(["Class timetable", "A notice board", "SEO", "Chat bot", "Conversion tracking tools", "Optimized for search engines", "Review the attached plan", "Upload photos", "Something nice", "Update the text in order to be clear", ""])("knows no test for “%s”, and says nothing", (text) => expect(testFor(text)).toBe(""));

  it("fills in only when asked, and only what is agreed", () => {
    const d = make(BAKERY);
    expect(d.items.some((i) => i.test !== undefined)).toBe(false);
    const open = d.items.filter((i) => i.from === "open");
    expect(open.length).toBeGreaterThan(0);
    const t = tested(d);
    expect(t.items.filter((i) => i.from === "open")).toEqual(open);
    expect(t.items.find((i) => i.text === "Order cakes online")!.test).toBe("a test order arrives");
    expect(untested(d.items, "en")).toHaveLength(d.items.length - open.length);
    expect(untested(t.items, "en")).toEqual([]);
  });
  it("keeps the words of the person", () => {
    const d = make(BAKERY), own = d.items.map((i, n) => (n === 0 ? { ...i, test: "my sister likes it" } : i));
    expect(withTests(own, "en")[0].test).toBe("my sister likes it");
    expect(testIn("my sister likes it", "hi")).toBe("my sister likes it");
    const hi = inLanguage({ ...d, items: withTests(own, "en") }, "hi");
    expect(hi.items[0].test).toBe("my sister likes it");
    expect(hi.items.find((i) => i.text === "Order cakes online")!.test).toBe("ek test order pahunch jaye");
    expect(inLanguage(hi, "en").items.find((i) => i.text === "Order cakes online")!.test).toBe("a test order arrives");
  });
  it("stays when a reply comes in, and a new point starts without one", () => {
    const d = tested(make(BAKERY)), next = applyReply(d, "Please also add a map", null);
    expect(next.items.find((i) => i.text === "Order cakes online")!.test).toBe("a test order arrives");
    expect(next.items.filter((i) => !d.items.some((x) => x.text === i.text)).every((i) => i.test === undefined)).toBe(true);
  });
  it("stands in the texts to copy", () => {
    const d = tested(make(BAKERY));
    expect(checklistText(d.items)).toContain("[ ] Order cakes online (done when a test order arrives)");
    expect(confirmText(d)).toContain("- Order cakes online (done when a test order arrives)");
    expect(confirmText(tested(inLanguage(make(BAKERY), "hi")), "hi")).toContain("- Order cakes online (poora tab, jab ek test order pahunch jaye)");
  });
});

describe("the client says yes to the tests as well", () => {
  const say = (d: Draft, final = false) => {
    const pact = final ? makeFinal(d) : makePact(d), offer = opened(offerUrl(site, pact, me)), on = today(), code = codeOf(copyOf(offer, "Priya", on));
    const v: Verdict = { id: offer.id, by: "Priya", on, yes: true, changes: [], also: "", code };
    return { pact, offer, v, message: verdictMessage(site, offer, v) };
  };
  it("they travel in the link and stand in the copy", () => {
    const { pact, offer, v, message } = say(tested(make(BAKERY)));
    expect(offer.rows.find((r) => r.text === "Order cakes online")!.test).toBe("a test order arrives");
    expect(offer.rows.filter((r) => r.part !== "make").every((r) => !r.test)).toBe(true);
    expect(message).toContain("- Order cakes online. Done when: a test order arrives\n");
    expect(holds(pact, readVerdict(message)!)).toBe(true);
    expect(holds(pact, v)).toBe(true);
    expect(checkCopy(message)!.ok).toBe(true);
    // Another test is another promise, so the code no longer fits.
    expect(checkCopy(message.replace("a test order arrives", "ten test orders arrive"))!.ok).toBe(false);
  });
  it("also in Hinglish, and for the finished work", () => {
    const chat = tested(make(CHAT)), { message } = say(chat);
    expect(chat.lang).toBe("hi");
    expect(message).toContain("Poora tab, jab:");
    expect(checkCopy(message)!.ok).toBe(true);
    const yes = say(tested(make(BAKERY))), agreed = takeYes({ ...tested(make(BAKERY)), pacts: [yes.pact] }, yes.pact, yes.v)!, last = say(agreed, true);
    expect(last.message).toContain("FINISHED WORK, CHECKED");
    expect(last.message).toContain("- Order cakes online. Done when: a test order arrives");
    const done = takeCheck({ ...agreed, pacts: [last.pact] }, last.pact, last.v)!;
    expect(done.finished).toMatchObject({ by: "Priya", code: last.v.code });
    expect(done.items.filter((i) => i.from !== "open").every((i) => i.done && i.test)).toBe(true);
  });
  it("a brief without tests reads as it always did, so an old yes still fits", () => {
    const d = make(BAKERY), { offer, message } = say(d);
    expect(agreedText(d)).toContain("\n- Order cakes online");
    expect(agreedText(d)).not.toContain("done when");
    expect(message).toContain("- Order cakes online\n");
    expect(offer.rows.some((r) => "test" in r)).toBe(false);
    // Adding the tests after the yes is a change to the agreed text, and the app says so.
    expect(agreedText(tested(d))).not.toBe(agreedText(d));
    // A link that was made before there were tests has three parts in each row.
    const old = readOffer(`#${encode([1, "abc", "en", "Rahul", "", [[0, "", "Home page"]], 0])}`)!;
    expect(old.rows).toEqual([{ part: "make", field: "extra", title: "", text: "Home page" }]);
  });
  it("a strange link breaks nothing", () => {
    for (const odd of [5, null, {}, [], "x".repeat(5000)]) {
      const o = readOffer(`#${encode([1, "abc", "en", "Rahul", "", [[0, "", "Home page", odd]], 0])}`)!;
      expect(o.rows[0].text).toBe("Home page");
      expect((o.rows[0].test ?? "").length).toBeLessThanOrEqual(120);
    }
  });
});

it("every test reads in all eight languages", () => {
  const table = { ROWS, HINGLISH };
  expect(ALL_TESTS.length).toBeGreaterThan(20);
  expect(new Set(ALL_TESTS.map(([en]) => en)).size).toBe(ALL_TESTS.length);
  for (const [en, hi] of ALL_TESTS) {
    expect(translate(table, "hi", en), en).toBe(hi);
    expect(translate(table, "en", hi), en).toBe(en);
    for (const [to] of TONGUES.slice(2)) for (const from of [en, hi]) expect(translate(table, to, from), `${to}: ${en}`).toBe(ROWS[en][TONGUES.findIndex(([c]) => c === to) - 2]);
  }
  expect(testFor(LOGO.split("\n")[0])).toBeTypeOf("string");
});
