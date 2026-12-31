import { describe, expect, it } from "vitest";
import { copyOf, makeExtra, makePact, type Verdict } from "@/lib/agree";
import { codeOf } from "@/lib/code";
import { applyAnswers, applyReply, checkLater, type Draft, newDraft, takeYes } from "@/lib/draft";
import { type Event, logOf, timeOf } from "@/lib/history";
import { makeLink } from "@/lib/link";
import { review } from "@/lib/review";
import { BAKERY } from "./helpers";

/** What the screen does with every step. */
const steps = () => { let now: Draft | null = null, at = 0; return { do: (d: Draft) => (now = { ...d, id: "b1", log: logOf(now, { ...d, id: "b1" }, ++at) }), get d() { return now!; }, get log() { return now!.log!.map((e: Event) => e.what); } }; };
const verdict = (p: Parameters<typeof copyOf>[0] & { id: string }, by = "Priya"): Verdict => ({ id: p.id, by, on: "31 December 2026", yes: true, changes: [], also: "", code: codeOf(copyOf(p, by, "31 December 2026")) });

describe("what happened when", () => {
  it("writes itself down, from the first message to the extra work", () => {
    const s = steps();
    s.do(newDraft(BAKERY, review(BAKERY, null)));
    const link = makeLink(s.d); s.do({ ...s.d, links: [link] });
    s.do(applyAnswers(s.d, link, { id: link.id, list: link.asks.map((a) => ({ taps: a.way === "date" ? [] : [0], own: a.way === "date" ? "15 February 2027" : "" })), also: "" }, null));
    const pact = makePact(s.d); s.do({ ...s.d, pacts: [pact] });
    s.do(takeYes(s.d, pact, verdict(pact))!);
    const later = checkLater(s.d, "Please add a page for wedding cakes", null);
    // A price that is still being typed stays one line.
    let extra = makeExtra(s.d, later, { price: "₹4", date: "" }); s.do({ ...s.d, pacts: [extra, ...s.d.pacts!] });
    extra = { ...makeExtra(s.d, later, { price: "₹4,000 more", date: "17 February 2027" }), id: extra.id }; extra.next!.lines.at(-1)!.id = `extra-${extra.id}`; s.do({ ...s.d, pacts: [extra, pact] });
    s.do(takeYes(s.d, extra, verdict(extra))!);
    expect(s.log).toEqual([
      "Their first message", "5 questions put in a link for them", "Their answers from the link: 5 settled", "The brief put in a link for their yes", `Priya said yes to the brief, check code ${codeOf(copyOf(pact, "Priya", "31 December 2026"))}`,
      "A price for extra work put in a link: ₹4,000 more, new date 17 February 2027", `Priya said yes to the extra work, check code ${s.d.agreed!.code}`,
    ]);
    expect(s.d.log!.every((e, i, all) => !i || e.at >= all[i - 1].at)).toBe(true);
  });
  it("also writes down a reply that was taken back, and a message that was edited", () => {
    const s = steps();
    s.do(newDraft(BAKERY, review(BAKERY, null)));
    s.do(applyReply(s.d, "1. 15 February 2027", null)); s.do(s.d.before!); s.do({ ...s.d, lang: "hi" });
    const edited = BAKERY.replace("Five", "Six"); s.do(newDraft(edited, review(edited, null)));
    expect(s.log).toEqual(["Their first message", "Their reply: 1 settled", "The last reply was taken back", "The message was edited and reviewed again"]);
  });
  it("keeps its size", () => { let log: Event[] = []; const d = { ...newDraft(BAKERY, review(BAKERY, null)), id: "x" }; for (let i = 0; i < 200; i++) log = logOf({ ...d, log, text: `${i}` }, d, i); expect(log).toHaveLength(80); });
  it("names the day and the time", () => expect(timeOf(new Date(2026, 11, 31, 21, 5).getTime())).toBe("31 December, 21:05"));
});
