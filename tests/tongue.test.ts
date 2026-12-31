import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAnswers, newDraft } from "@/lib/draft";
import { logOf } from "@/lib/history";
import { type Answers, answersMessage, answersUrl, makeLink, readAnswers, readSheet, sheetUrl } from "@/lib/link";
import { choices, WAYS } from "@/lib/options";
import { bare } from "@/lib/questions";
import { review } from "@/lib/review";
import { fill, leadIn, speak, type Tongue, TONGUES, translate } from "@/lib/tongue";
import { HINGLISH, ROWS } from "@/lib/tongue-table";
import { BAKERY, CHAT, COACHING } from "./helpers";

const table = { ROWS, HINGLISH }, six = TONGUES.slice(2).map(([code]) => code), site = "https://x.test";
const source = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
const SCRIPT = [/[\u0900-\u097f]/, /[\u0900-\u097f]/, /[\u0980-\u09ff\u0964]/, /[\u0b80-\u0bff]/, /[\u0c00-\u0c7f]/, /[\u0a80-\u0aff]/];
/** Page names and brands stay as they are in every language. */
const NAMES = /^(?:Home|About us|Services|Products|Menu|Gallery|Pricing|Booking|Blog|Contact|Sign up|Search|Profile|Orders|Chat|Notifications|Settings|Android|iPhone|Web|WordPress|Shopify|Wix)$/;

describe("the words in six more languages", () => {
  it("has every line in every language, in its own script and with the same gaps", () => {
    for (const [en, row] of Object.entries(ROWS)) {
      expect(row, en).toHaveLength(6);
      row.forEach((s, i) => {
        expect(s.trim(), `${six[i]}: ${en}`).toBeTruthy();
        expect(holes(s), `${six[i]}: ${en}`).toBe(holes(en));
        for (const c of s.match(/[\u0900-\u0d7f]/g) ?? []) expect(SCRIPT[i].test(c), `${six[i]}: ${en}: ${c}`).toBe(true);
        expect(SCRIPT[i].test(s), `${six[i]}: ${en}`).toBe(true);
      });
    }
  });
  it("covers every sentence on both pages", () => {
    // With a name in it, a sentence is only used in English and Hinglish.
    const said = ["components/AnswerPage.tsx", "components/AgreePage.tsx"].flatMap((f) => [...source(f).matchAll(/\bt\("((?:[^"\\]|\\.)+)"/g)].map((m) => m[1]));
    expect(said.length).toBeGreaterThan(60);
    expect(said.filter((s) => !(s in ROWS) && !/\{name\}/.test(s))).toEqual([]);
  });
  it("covers every question that the app can ask, in English and in Hinglish", () => {
    const code = source("lib/questions.ts"), both = [...code.matchAll(/t\("((?:[^"\\]|\\.)*)", "((?:[^"\\]|\\.)*)"\)/g)].map((m) => [m[1], m[2]]).filter(([en]) => /\?|\.$/.test(en));
    expect(both.length).toBeGreaterThan(35);
    for (const [en, hi] of both) { expect(ROWS[en], en).toBeDefined(); expect(HINGLISH[en], en).toBe(hi); }
    for (const text of [BAKERY, CHAT, COACHING, "Build a modern website quickly", "Logo for my cafe please", "I want an app for my gym", "Need a site like zomato.com, budget is good"]) for (const lang of ["en", "hi"] as const) for (const q of review(text, null).questions.length ? newDraft(text, review(text, null)).asks : [])
      if (lang === "en") for (const to of six) expect(translate(table, to, bare(q.text)), q.text).not.toBe(bare(q.text));
  });
  it("covers every ready answer and every hint", () => {
    for (const way of WAYS) {
      const c = choices({ way, text: "You wrote “Wix or Shopify”. Which one should I use?" }, "en");
      for (const s of [...c.options.map((o) => o.text), c.hint]) if (!NAMES.test(s)) for (const to of six) expect(translate(table, to, s), `${way}: ${s}`).not.toBe(s);
    }
  });
});

describe("a page in the client's language", () => {
  it("finds a question again, whatever the language of the link is", () => {
    expect(translate(table, "ta", "Who will write the text for the pages?")).toBe("பக்கங்களுக்கான உரையை யார் எழுதுவார்கள்?");
    expect(translate(table, "ta", "Pages ka text kaun likhega?")).toBe("பக்கங்களுக்கான உரையை யார் எழுதுவார்கள்?");
    expect(translate(table, "en", "Pages ka text kaun likhega?")).toBe("Who will write the text for the pages?");
    expect(translate(table, "hi", "Who will write the text for the pages?")).toBe("Pages ka text kaun likhega?");
  });
  it("keeps the numbers", () => {
    expect(translate(table, "bn", "6 pages")).toBe("6টি পেজ");
    for (const s of ["That says 6 pages but lists 7. Which is right?", "Isme 6 pages likhe hain par naam 7 ke hain. Sahi kya hai?"]) expect(translate(table, "hin", s)).toBe("इसमें 6 पेज लिखे हैं, पर नाम 7 के हैं। सही क्या है?");
  });
  it("leaves the words of a person alone", () => {
    for (const s of ["Do you want the red one?", "Kya aapko laal wala chahiye?", "Need it ASAP", ""]) for (const to of six) expect(translate(table, to, s)).toBe(s);
    expect(leadIn(table, "en", "te", "You wrote “Need it ASAP”, “soon”.")).toBe("మీరు రాసింది: “Need it ASAP”, “soon”");
    expect(leadIn(table, "hi", "gu", "Aapne “jaldi” kaha hai.")).toBe("તમે કહ્યું છે: “jaldi”");
    expect(leadIn(table, "hi", "en", "Aapne “jaldi” likha hai.")).toBe("You wrote: “jaldi”");
    expect(leadIn(table, "en", "en", "You wrote “soon”.")).toBe("You wrote “soon”.");
  });
  it("falls back to English when a language has not loaded", () => {
    expect(translate(null, "ta", "Now")).toBe("Now");
    expect(speak(null, "ta", "{n} to change", "{n} badlav", { n: 2 })).toBe("2 to change");
    expect(fill("{a} of {n}", { a: 1 })).toBe("1 of {n}");
  });
  it("brings the same answer into the brief, and says in which language it was tapped", () => {
    const made = newDraft(BAKERY, review(BAKERY, null)), link = makeLink(made), d = { ...made, id: "b", links: [link] }, sheet = readSheet(new URL(sheetUrl(site, link, { name: "Rahul", phone: "" })).hash)!;
    const n = sheet.asks.findIndex((a) => a.way === "writer"), a: Answers = { id: link.id, also: "", list: sheet.asks.map((_, i) => ({ taps: i === n ? [0] : [], own: "" })) };
    const back = (tongue?: Tongue) => readAnswers(answersUrl(site, { ...a, ...(tongue ? { in: tongue } : {}) }))!;
    expect(back("ta")).toEqual({ ...a, in: "ta" });
    expect(back()).toEqual(a);
    const plain = applyAnswers(d, link, back(), null), tamil = applyAnswers(d, link, back("ta"), null);
    expect(tamil.text).toBe(plain.text);
    expect(tamil.review.points).toEqual(plain.review.points);
    expect(logOf(d, tamil).at(-1)!.what).toBe("Their answers from the link, tapped in Tamil: 1 settled");
    expect(logOf(d, plain).at(-1)!.what).toBe("Their answers from the link: 1 settled");
    // The message in the chat stays in the language of the link, so the freelancer can read it.
    expect(answersMessage(site, sheet, back("ta"))).toContain("I will write it");
  });
  it("does not take a made-up language", () => expect(readAnswers(answersUrl(site, { id: "x", list: [], also: "", in: "xx" as Tongue }))).toEqual({ id: "x", list: [], also: "" }));
});
