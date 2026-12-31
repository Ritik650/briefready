import { describe, expect, it } from "vitest";
import { checkCopy, copyOf, makeExtra, makeFinal, makePact, offerUrl, readOffer, verdictMessage } from "@/lib/agree";
import { codeOf } from "@/lib/code";
import { applyAnswers, checkLater, type Draft, newDraft, takeCheck, takeYes } from "@/lib/draft";
import { AFTER, EXAMPLES } from "@/lib/examples";
import { type Answers, makeLink, sheetUrl } from "@/lib/link";
import { workOut } from "@/lib/price";
import { review } from "@/lib/review";
import { pageId, stepOf, TRIED } from "@/lib/tour";
import { COACHING } from "./helpers";

const me = { name: "Rahul", phone: "" }, site = "https://x.test", today = new Date(2027, 0, 1), on = "1 January 2027";
const yes = (d: Draft, p = d.pacts![0]) => takeYes(d, p, { id: p.id, by: "Priya", on, yes: true, changes: [], also: "", code: codeOf(copyOf(p, "Priya", on)) })!;
const start = (text: string) => { const d = newDraft(text, review(text, null)), link = makeLink(d, today); return { d: { ...d, links: [link] }, link, url: sheetUrl(site, link, me) }; };
const answers = (link: { id: string; asks: unknown[] }): Answers => ({ id: link.id, also: "", list: link.asks.map((_, n) => (n === 1 ? { taps: [0], own: "" } : { taps: [], own: "" })) });

describe("both sides on one screen", () => {
  it("knows which link a page belongs to", () => {
    const { d, link, url } = start(EXAMPLES[0].text), pact = makePact(d);
    expect(pageId(url)).toBe(link.id);
    expect(pageId(offerUrl(site, pact, me))).toBe(pact.id);
    expect(pageId(`${site}/answer`)).toBeUndefined();
  });
  it("goes from the questions to a price for the extra work", () => {
    const { d, link, url } = start(EXAMPLES[0].text);
    expect(stepOf(d, null, url)).toMatchObject({ n: 1 });
    expect(stepOf(d, null, url).act).toBeUndefined();
    // 1. The answers are in.
    const two = applyAnswers(d, link, answers(link), null);
    expect(stepOf(two, null, url)).toMatchObject({ n: 2, act: "brief" });
    // 2. The brief is on the phone, and the client says yes.
    const pact = makePact(two), sent = { ...two, pacts: [pact] }, page = offerUrl(site, pact, me);
    expect(stepOf(sent, null, page)).toMatchObject({ n: 2 });
    expect(stepOf(sent, null, page).act).toBeUndefined();
    const agreed = yes(sent);
    expect(stepOf(agreed, null, page)).toMatchObject({ n: 3, act: "later", says: AFTER });
    // 3. The next message, compared with the brief.
    const later = checkLater(agreed, AFTER, null);
    expect(later.cases?.find((c) => c.claimed)).toMatchObject({ what: "a blog", open: true });
    expect(stepOf(agreed, later, page)).toMatchObject({ n: 4, act: "price" });
    // 4. The price is on the phone, and their yes ends it.
    const extra = makeExtra(agreed, later, { price: "", date: "", ...workOut(agreed, TRIED, today) }), priced = { ...agreed, pacts: [extra, ...agreed.pacts!] }, last = offerUrl(site, extra, me);
    expect(readOffer(last.slice(last.indexOf("#")))?.extra?.price).toBe("₹8,000 more (2 days)");
    expect(stepOf(priced, later, last)).toMatchObject({ n: 4 });
    expect(stepOf(priced, later, last).act).toBeUndefined();
    const done = yes(priced, extra);
    expect(stepOf(done, null, last)).toMatchObject({ n: 5, act: "final" });
    // 5. The finished work. First something is missing, then everything works.
    expect(makeFinal(done).rows.map((r) => r.text)).toContain("Gift card page");
    const check = makeFinal(done), sentAll = { ...done, pacts: [check, ...done.pacts!] }, there = offerUrl(site, check, me);
    expect(stepOf(sentAll, null, there)).toMatchObject({ n: 5 });
    expect(stepOf(sentAll, null, there).act).toBeUndefined();
    const almost = takeCheck(sentAll, check, { id: check.id, by: "", on, yes: true, changes: [{ n: 0, text: "photos" }], also: "", code: "" })!;
    expect(stepOf(almost, null, there)).toMatchObject({ n: 5, act: "final" });
    const all = takeCheck(sentAll, check, { id: check.id, by: "Priya", on, yes: true, changes: [], also: "", code: codeOf(copyOf(check, "Priya", on)) })!;
    expect(stepOf(all, null, there)).toMatchObject({ n: 5, act: "own" });
    const v = { id: extra.id, by: "Priya", on, yes: true, changes: [], also: "", code: codeOf(copyOf(extra, "Priya", on)) };
    expect(checkCopy(verdictMessage(site, readOffer(last.slice(last.indexOf("#")))!, v))?.ok).toBe(true);
  });
  it("shows the brief again after a changed line", () => {
    const { d } = start(EXAMPLES[0].text), pact = { ...makePact(d), got: "changed" };
    expect(stepOf({ ...d, pacts: [pact] }, null, offerUrl(site, pact, me))).toMatchObject({ n: 2, act: "brief", text: expect.stringContaining("once more") });
  });
  it("puts no words in the mouth of a real client", () => {
    const { d } = start(COACHING), pact = makePact(d), agreed = yes({ ...d, pacts: [pact] }), step = stepOf(agreed, null, offerUrl(site, pact, me));
    expect(step.says).toBeUndefined();
    expect(step.act).toBeUndefined();
    expect(step.text).toContain("Check a later message");
    const later = checkLater(agreed, "Can we add a login too?", null);
    expect(stepOf(agreed, later, offerUrl(site, pact, me)).act).toBeUndefined();
  });
});
