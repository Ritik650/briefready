import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { checkCopy, copyOf, holds, makeExtra, makeFinal, makePact, offerUrl, readOffer, readVerdict, rowsOf, type Verdict, verdictMessage, verdictUrl } from "@/lib/agree";
import { agreedText, editLine, wishOf } from "@/lib/brief";
import { codeOf, sha256 } from "@/lib/code";
import { applyAnswers, applyReply, changesIn, checkLater, type Draft, newDraft, takeCheck, takeYes } from "@/lib/draft";
import { eventsOf } from "@/lib/history";
import { review } from "@/lib/review";
import { BAKERY } from "./helpers";

const SITE = "https://x.app", ME = { name: "Rahul", phone: "98765 43210" };
const draft = (text = BAKERY): Draft => newDraft(text, review(text, null));
const yes = (d: Draft, c: Partial<Verdict> = {}, p = makePact(d)) => {
  const offer = readOffer(new URL(offerUrl(SITE, p, ME)).hash)!, v: Verdict = { id: p.id, by: "Priya", on: "31 December 2026", yes: true, changes: [], also: "", code: "", ...c };
  if (v.yes && !v.changes.length && !v.also && !v.code) v.code = codeOf(copyOf(offer, v.by, v.on));
  return { p, offer, v, d: { ...d, pacts: [p] } };
};

describe("the check code", () => {
  it("is the real SHA-256", () => {
    for (const s of ["", "abc", "a".repeat(55), "a".repeat(56), "a".repeat(64), "नमस्ते, ₹4,000 😀 ".repeat(40)]) expect(sha256(s).map((n) => n.toString(16).padStart(8, "0")).join("")).toBe(createHash("sha256").update(s, "utf8").digest("hex"));
  });
  it("stays the same when WhatsApp changes spaces, quotes or stars, and no other time", () => {
    const a = codeOf("Deadline: “by 5 March”\n- Home page");
    expect(a).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}(?:-[0-9A-HJKMNP-TV-Z]{4}){2}$/);
    expect(codeOf("*Deadline:* \"by 5 March\"  - Home page")).toBe(a);
    for (const other of ["Deadline: “by 6 March”\n- Home page", "Deadline: “by 5 March”\n- Home pages", "Deadline: “by 5 March”"]) expect(codeOf(other)).not.toBe(a);
  });
});

describe("the brief on the client's phone", () => {
  it("travels inside the link and arrives as it was", () => {
    const { p, offer } = yes(draft());
    expect(offer).toMatchObject({ id: p.id, name: "Rahul", phone: "919876543210", lang: "en" });
    expect(offer.rows.map((r) => [r.part, r.title, r.text])).toEqual(p.rows.map((r) => [r.part, r.title, r.text]));
    expect(offerUrl(SITE, p, ME).length).toBeLessThan(1500);
  });
  it("shows what is made, their words, what is left out, your own lines and what is open, each in its place", () => {
    const d = draft(), deadline = d.lines.find((l) => l.field === "deadline")!;
    const rows = rowsOf({ ...d, lines: d.lines.map((l) => (l === deadline ? editLine(l, "20 January 2027", d.words) : l)) });
    expect(rows.filter((r) => r.part === "make").map((r) => r.text)).toEqual(expect.arrayContaining(["Home page", "Order cakes online"]));
    expect(rows.find((r) => r.part === "no")!.text).toBe("We don't need a login");
    expect(rows.find((r) => r.part === "added")).toMatchObject({ field: "deadline", text: "20 January 2027" });
    expect(rows.find((r) => r.part === "open" && r.field === "functions")!.text).toContain("Maybe a blog");
  });
  it.each(["#", "#abc", "#%%%", `#${btoa("[2]")}`])("says no to a broken link: %s", (h) => expect(readOffer(h)).toBeNull());
});

describe("the client says yes", () => {
  it("marks the brief as agreed, with the name, the day and the code", () => {
    const { d, p, v } = yes(draft()), next = takeYes(d, p, readVerdict(verdictUrl(SITE, v))!)!;
    expect(next.agreed).toEqual({ on: "31 December 2026", by: "Priya", code: v.code, text: agreedText(d) });
    expect(next.pacts![0].got).toBe(v.code);
  });
  it("does not count when one word is different from what was sent", () => {
    const { d, p, v } = yes(draft());
    expect(holds(p, v)).toBe(true);
    expect(holds({ ...p, rows: p.rows.map((r, i) => (i ? r : { ...r, text: `${r.text} and more` })) }, v)).toBe(false);
    for (const c of [{ by: "Someone" }, { on: "1 January 2027" }, { code: "0000-0000-0000" }]) expect(takeYes(d, p, { ...v, ...c })).toBeNull();
  });
  it("no longer covers a brief that was edited afterwards", () => {
    const { d, p, v } = yes(draft()), next = takeYes(d, p, v)!, edited = { ...next, lines: next.lines.map((l, i) => (i ? l : editLine(l, "a shop", next.words))) };
    expect(edited.agreed!.text).not.toBe(agreedText(edited));
  });
  it("can be checked from the message alone, by either side", () => {
    for (const lang of ["en", "hi"] as const) {
      const { offer, v } = yes({ ...draft(), lang }), message = verdictMessage(SITE, offer, v);
      expect(checkCopy(message)).toMatchObject({ ok: true, line: expect.stringContaining("Priya") });
      expect(checkCopy(message.replace(/\n/g, "\n  ").replace(/- /g, "• - ").replace(/• /g, ""))).toMatchObject({ ok: true });
      expect(checkCopy(message.replace("Home page", "Home page and shop"))).toMatchObject({ ok: false });
      expect(checkCopy(message.replace("31 December", "30 December"))).toMatchObject({ ok: false });
    }
    expect(checkCopy("Hi! Yes, this is right.")).toBeNull();
  });
});

describe("the client changes a line", () => {
  it("treats it like an answer: the new words win and the old ones stay visible", () => {
    const base = applyReply(draft(), "It must be live by 25 January 2027", null), n = rowsOf(base).findIndex((r) => r.field === "deadline"), { d, p, v } = yes(base, { changes: [{ n, text: "10 February 2027" }], also: "" });
    const { link, a } = changesIn(p, readVerdict(verdictUrl(SITE, v))!), next = applyAnswers(d, link, a, null);
    expect(next.changes).toEqual([expect.objectContaining({ kind: "changed", title: "Deadline", now: "10 February 2027" })]);
    expect(next.review.points.find((q) => q.field === "deadline")).toMatchObject({ label: "confirmed", was: [expect.stringContaining("25 January 2027")] });
  });
  it("sends the changes in words that a person can read", () => {
    const { offer, v } = yes(draft(), { changes: [{ n: 0, text: "Start page" }], also: "Please add my phone number" });
    expect(verdictMessage(SITE, offer, v)).toContain("- “Home page”\n  Now: Start page\n- Please add my phone number");
    expect(verdictMessage(SITE, offer, v)).not.toContain("Check code");
  });
});

describe("extra work after the yes", () => {
  const agreed = () => { const { d, p, v } = yes(draft()); return takeYes(d, p, v)!; };
  const offer = (text = "Please also add a page for wedding cakes. Same budget please", extra = { price: "₹4,000 more", date: "20 March 2027" }) => {
    const d = agreed(), later = checkLater(d, text, null), p = makeExtra(d, later, extra);
    return yes({ ...d }, {}, p);
  };
  it("shows only what is new, with the price and the date", () => {
    const { offer: o } = offer();
    expect(o.extra).toEqual({ price: "₹4,000 more", date: "20 March 2027" });
    expect(o.rows.map((r) => [r.part, r.text])).toEqual([["new", "page for wedding cakes"]]);
  });
  it("goes into the brief on a yes, with the price, and the whole is agreed again", () => {
    const { d, p, v } = offer(), next = takeYes(d, p, v)!;
    expect(next.agreed!.text).toBe(agreedText(next));
    expect(next.lines.at(-1)).toMatchObject({ title: "Extra work", text: "price ₹4,000 more, new date 20 March 2027", from: "you", note: `Priya said yes on 31 December 2026, check code ${v.code}` });
    expect(next.review.points.some((q) => q.label === "confirmed" && q.quotes.join().includes("page for wedding cakes"))).toBe(true);
    expect(next.pacts!.every((x) => !x.next || x.id !== p.id)).toBe(true);
  });
  it("takes along the words that nothing was found in, because you read them", () => {
    const { d, p, v, offer: o } = offer("Please add a gift card option to the shop");
    expect(o.rows.map((r) => r.text)).toEqual(["Please add a gift card option to the shop"]);
    expect(takeYes(d, p, v)!.lines.at(-1)!.text).toBe("“Please add a gift card option to the shop”, price ₹4,000 more, new date 20 March 2027");
  });
  it("says a clear no in the message, and carries no code", () => {
    const { offer: o, p } = offer(), no: Verdict = { id: p.id, by: "", on: "31 December 2026", yes: false, changes: [], also: "", code: "" };
    expect(verdictMessage(SITE, o, no)).toMatch(/^Hi Rahul! Please leave this out:\n\n- “page for wedding cakes”/);
    expect(readVerdict(verdictUrl(SITE, no))).toEqual(no);
  });
});

describe("the client checks the finished work", () => {
  const start = () => { const { d, p, v } = yes(draft()), agreed = { ...takeYes(d, p, v)!, id: "x" }, final = makeFinal(agreed); return { d: { ...agreed, pacts: [final, ...agreed.pacts!] }, final }; };
  const answer = (d: Draft, final: ReturnType<typeof makeFinal>, c: Partial<Verdict> = {}) => yes(d, { by: "Priya", ...c }, final);
  it("shows every point of the checklist, and nothing that is still open", () => {
    const { d, final } = start(), offer = readOffer(new URL(offerUrl(SITE, final, ME)).hash)!;
    expect(offer.final).toBe(true);
    expect(offer.rows.map((r) => r.text)).toEqual(d.items.filter((i) => i.from !== "open").map((i) => i.text));
    expect(offer.rows.map((r) => r.text).join()).not.toMatch(/blog/i);
  });
  it("ticks every point with a yes, and keeps a dated copy that can be checked", () => {
    const { d, final } = start(), { v, offer } = answer(d, final), next = takeCheck(d, final, readVerdict(verdictUrl(SITE, v))!)!;
    expect(next.finished).toEqual({ on: v.on, by: "Priya", code: v.code });
    expect(next.items.filter((i) => i.from !== "open").every((i) => i.done)).toBe(true);
    expect(next.items.filter((i) => i.from === "open").some((i) => i.done)).toBe(false);
    expect(next.agreed).toEqual(d.agreed);
    const message = verdictMessage(SITE, offer, v);
    expect(message).toContain("FINISHED WORK, CHECKED");
    expect(checkCopy(message)).toEqual({ ok: true, line: `Accepted by Priya on ${v.on}` });
    expect(checkCopy(message.replace("Gallery page", "Gallery and shop page"))!.ok).toBe(false);
    expect(eventsOf(d, next).at(-1)!.what).toBe(`Priya checked the finished work and said yes, check code ${v.code}`);
  });
  it("opens the point again where something is missing", () => {
    const { d, final } = start(), n = final.rows.findIndex((r) => r.text === "Gallery page"), { v, offer } = answer(d, final, { changes: [{ n, text: "The photos are not there" }] }), next = takeCheck(d, final, v)!;
    expect(next.finished).toBeUndefined();
    expect(next.items.find((i) => i.text === "Gallery page")).toMatchObject({ done: false, lacks: "The photos are not there" });
    expect(next.items.find((i) => i.text === "Home page")).toMatchObject({ done: true });
    expect(verdictMessage(SITE, offer, v)).toContain("Almost finished. This is still missing:");
    expect(eventsOf(d, next).at(-1)!.what).toBe("They checked the finished work: 1 not finished yet");
    // The next check is clean, and the old complaint is gone.
    const again = makeFinal(next), done = takeCheck({ ...next, pacts: [again, ...next.pacts!] }, again, answer(next, again).v)!;
    expect(done.items.some((i) => i.lacks)).toBe(false);
    expect(done.finished?.by).toBe("Priya");
  });
  it("does not count a yes to another list", () => {
    const { d, final } = start(), { v } = answer(d, final);
    expect(takeCheck(d, { ...final, rows: [...final.rows, { part: "make", field: "extra", title: "", text: "Shop page" }] }, v)).toBeNull();
    expect(takeCheck(d, final, { ...v, by: "Someone" })).toBeNull();
  });
});

describe("extra work that was paid for", () => {
  it.each([["can we add a gift card page", "Gift card page"], ["Can you also design our pamphlets?", "Our pamphlets"], ["please add a map", "Map"], ["we need an extra banner", "Extra banner"], ["Google Maps on the contact page", "Google Maps on the contact page"]])("%s stands on the list as %s", (said, item) => expect(wishOf(said)).toBe(item));
});
