import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readChat } from "@/lib/chat";
import { EXAMPLE_MEDIA } from "@/lib/examples";
import { compare, decide, momentOf, place, type Opened, sourcesOf } from "@/lib/media";
import { review } from "@/lib/review";
import { doubts, wordsOf } from "@/lib/twice";

const differ = (a: string, b: string) => doubts(a, b).map((d) => [a.slice(d.at.start, d.at.end), d.other]);

describe("two readers of the same words", () => {
  it.each([
    ["Mujhe website chahiye, 5 page", "mujhe website chahie paanch page"],
    ["Budget 25,000 rupees", "budget 25 hazaar rupaye"],
    ["budget 25k", "budget 25 thousand"],
    ["Login nahi chahiye", "login nahin chaiye"],
    ["Mujhe ek website chahiye", "mujhe 1 website chahiye"],
    ["live by 10 February 2027", "Live by 10 Feb 2027."],
    ["Call me on 98765 43210", "call me on 9876543210"],
    ["We don't need a blog", "we don’t need a blog"],
    ["website dedh lakh me", "website 1.5 lakh me"],
    ["live by March 12.", "live by the 12th of March"],
    ["1 April se pehle", "April 1 se pehle"],
  ])("does not mind the spelling: %s", (a, b) => expect(differ(a, b)).toEqual([]));

  it.each([
    ["live by 15 January", "live by 50 January", [["15 January", "50 January"]]],
    ["Budget 25 hazaar", "budget 35 hazaar", [["25 hazaar", "35 hazaar"]]],
    ["It must be live in June", "it must be live in July", [["June", "July"]]],
    ["live by March 12", "live by the 20th of March", [["March 12", "the 20th of March"]]],
    ["website kal chahiye", "website aaj chahiye", [["kal", "aaj"]]],
    ["Login chahiye", "login nahi chahiye", [["Login chahiye", "nahi"]]],
    ["No blog", "blog", [["No", ""]]],
  ])("sees that %s is not %s", (a, b, want) => expect(differ(a, b)).toEqual(want));

  it("doubts a whole stretch that only one of them heard", () => {
    const [d] = doubts("I need a shop. Customers should track every parcel from the warehouse to their door. Thanks", "I need a shop. Thanks");
    expect(d.other).toBe("");
  });
  it("knows how much a number is worth", () => expect(wordsOf("2 lakh, 30k, pachees hazaar, 1,50,000").map((w) => w.sign).filter(Boolean)).toEqual(["=200000", "=30000", "=25000", "=150000"]));
});

const voice = (first: [number, string][], second?: [number, string][]) => compare("voice", { pieces: first.map(([sec, text]) => ({ sec, text })) }, second && { pieces: second.map(([sec, text]) => ({ sec, text })) });
const NOTE: [number, string][] = [[0, "Mujhe apni bakery ke liye website chahiye"], [4, "Login nahi chahiye"], [7, "Website 15 February tak live honi chahiye"]];
const added = (open: Opened) => [{ id: "a", name: "note.opus", blob: new Blob(), open }];
const read = (open: Opened, text = open.text) => { const { from, media } = sourcesOf(added(open), text); return { r: review(text, null, text, undefined, from), media }; };

describe("a voice note", () => {
  it("becomes one line per thought, and every quote knows its second", () => {
    const o = voice(NOTE, NOTE), { r, media } = read(o);
    expect(o.text.split("\n")).toHaveLength(3);
    const day = r.points.find((p) => p.field === "deadline")!;
    expect(day).toMatchObject({ label: "confirmed", heard: true });
    expect(momentOf(media, day.spans[0])!.piece.sec).toBe(7);
  });
  it("never confirms a date that was heard in two ways", () => {
    const { r } = read(voice(NOTE, [NOTE[0], NOTE[1], [7, "website 50 February tak live honi chahiye"]]));
    const day = r.points.find((p) => p.field === "deadline")!;
    expect(day.label).toBe("unclear");
    expect(day.why).toBe("Heard in two ways: “15 February” and “50 February”. Listen at 0:07");
    expect(r.questions.find((q) => q.field === "deadline")!.text).toMatch(/^Aapne “.*” kaha hai\. /);
  });
  it("never confirms a no that only one of them heard", () => {
    const { r } = read(voice(NOTE, [NOTE[0], [4, "login chahiye"], NOTE[2]])), login = r.points.find((p) => p.quotes.some((q) => /login/i.test(q)))!;
    expect(login).toMatchObject({ label: "unclear", excluded: undefined });
    expect(login.title).not.toBe("Not needed");
  });
  it("is settled when a person listens and chooses", () => {
    const o = voice(NOTE, [NOTE[0], NOTE[1], [7, "website 50 February tak live honi chahiye"]]);
    expect(decide(o, 0, false)).toMatchObject({ text: o.text, doubts: [] });
    const two = voice([[0, "Budget 25 hazaar"], [3, "live by 15 May"]], [[0, "Budget 35 hazaar"], [3, "live by 5 May"]]), done = decide(decide(two, 0, true), 0, true);
    expect(done.text).toBe("Budget 35 hazaar\nlive by 5 May");
    expect(done.pieces.map((p) => p.text)).toEqual(["Budget 35 hazaar", "live by 5 May"]);
  });
  it("lets a corrected line keep its moment, and drops the doubt about it", () => {
    const o = voice(NOTE, [NOTE[0], NOTE[1], [7, "website 50 February tak live honi chahiye"]]), text = o.text.replace("15 February", "16 February"), { r, media } = read(o, text);
    expect(media[0].pieces.map((p) => p.sec)).toEqual([0, 4, 7]);
    expect(r.points.find((p) => p.field === "deadline")).toMatchObject({ label: "confirmed", quotes: [expect.stringContaining("16 February")] });
  });
  it("says so when only one of them answered", () => expect(voice(NOTE)).toMatchObject({ once: true, doubts: [] }));
  it("finds its lines again between other words", () => {
    const o = voice(NOTE, NOTE), text = `She sent this:\n\n${o.text}\n\nand called later`;
    expect(place(o, text).map((p) => text.slice(p.start, p.end))).toEqual(NOTE.map(([, t]) => t));
  });
});

describe("a picture of a chat", () => {
  const box = [10, 10, 500, 60] as [number, number, number, number];
  const pieces = [{ who: "left", time: "10:02 am", text: "I need a website for my shop", box }, { who: "right", time: "10:04 am", text: "Ok, 9 pages?", box }, { who: "left", time: "10:05 am", text: "Make it 5\nlive by 10 February 2027", box }];
  it("becomes a chat, so only the client's words count", () => {
    const o = compare("picture", { pieces, name: "Priya Boutique Website" }, { pieces });
    expect(o.text).toBe("[10:02 am] Priya Boutique Website: I need a website for my shop\n[10:04 am] Me: Ok, 9 pages?\n[10:05 am] Priya Boutique Website: Make it 5 live by 10 February 2027");
    expect(readChat(o.text)).toMatchObject({ people: ["Priya Boutique Website", "Me"], client: "Priya Boutique Website" });
    expect(o.doubts).toEqual([]);
  });
  it("works without times, and without a name that can stand before a colon", () => {
    const o = compare("picture", { pieces: pieces.map(({ time: _, ...p }) => p), name: "Website orders" });
    expect(readChat(o.text)).toMatchObject({ people: ["Client", "Me"], client: "Client" });
  });
  it("puts a doubt in the right message", () => {
    const o = compare("picture", { pieces, name: "Priya" }, { pieces: [pieces[0], pieces[1], { ...pieces[2], text: "Make it 6 live by 10 February 2027" }] });
    expect(o.doubts.map((d) => [o.text.slice(d.at.start, d.at.end), d.other])).toEqual([["5", "6"]]);
  });
  it("stays plain text when it is one email", () => expect(compare("picture", { pieces: [{ text: "Dear team," }, { text: "We need a logo." }] }).text).toBe("Dear team,\nWe need a logo."));
});

it("knows its own two examples", () => {
  for (const [name, hash] of Object.entries(EXAMPLE_MEDIA)) expect(createHash("sha256").update(readFileSync(`public/examples/${name}`)).digest("hex")).toBe(hash);
});
