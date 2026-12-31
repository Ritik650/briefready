import { describe, expect, it } from "vitest";
import { splitAnswers } from "@/lib/answers";
import { briefText, confirmText, editLine, questionsText } from "@/lib/brief";
import { readChat } from "@/lib/chat";
import { applyReply, askedIn, type Draft, inLanguage, newDraft } from "@/lib/draft";
import { reviewChat } from "@/lib/reply";
import { review } from "@/lib/review";
import type { Field, Proposal } from "@/lib/types";
import { BAKERY, CHAT, COACHING, ONE_LINE } from "./helpers";

const draft = (text: string) => newDraft(text, review(text, null));
const suggest = (...p: [Field, string][]): Proposal[] => p.map(([field, quote]) => ({ field, quote, by: "ai" }));
const points = (d: Draft, field: Field, label = "confirmed") => d.review.points.filter((p) => p.field === field && p.label === label);
const said = (d: Draft, field: Field, label = "confirmed") => points(d, field, label).map((p) => p.quotes.join(" | "));
const moves = (d: Draft) => d.changes.map((c) => `${c.kind} ${c.title}`);
/** Answer the questions the app itself asked, by field. */
const answer = (d: Draft, by: Partial<Record<Field, string>>) => askedIn(d).map((a, i) => `${i + 1}. ${by[a.field] ?? "ok"}`).join("\n");

describe("matching answers with questions", () => {
  const asked = ["Which pages?", "On which date must the site be live?", "Who gives the final yes?"];
  const parts = (reply: string) => splitAnswers(reply, asked).map((x) => [x.n, reply.slice(x.at.start, x.at.end)] as [number, string]);
  it.each<[string, string, [number, string][]]>([
    ["numbers", "1. Home and Menu\n2. 10 Feb\n3. me", [[0, "Home and Menu"], [1, "10 Feb"], [2, "me"]]],
    ["numbers on one line", "1) Home and Menu 2) 10 Feb 3) me", [[0, "Home and Menu"], [1, "10 Feb"], [2, "me"]]],
    ["a skipped question", "1. Home and Menu\n3. me", [[0, "Home and Menu"], [2, "me"]]],
    ["one line each", "Hi!\nHome and Menu\n10 Feb\nme\nThanks", [[0, "Home and Menu"], [1, "10 Feb"], [2, "me"]]],
    ["the question copied above the answer", "On which date must the site be live?\n10 Feb", [[1, "10 Feb"]]],
    ["a time is not a number", "Call me at 10.30 tomorrow", []],
    ["more text after the last number", "1. Home and Menu\n2. 10 Feb\n3. me\nAnd please add a login for the staff", [[0, "Home and Menu"], [1, "10 Feb"], [2, "me"]]],
    ["a list under a number", "1. Home\nMenu\nContact\n2. 10 Feb", [[0, "Home\nMenu\nContact"], [1, "10 Feb"]]],
    ["free text", "We want Home and Menu and it should be live by 10 Feb, I will check it", []],
  ])("%s", (_, reply, want) => expect(parts(reply)).toEqual(want));
});

describe("the client first forgot to say what they need", () => {
  const nice = (reply: string) => {
    const text = "Please make something nice for our restaurant so people can see the menu.";
    const d = newDraft(text, review(text, { kind: "site", proposals: suggest(["project", "something nice for our restaurant"], ["functions", "people can see the menu"]) }));
    return applyReply(d, reply, null);
  };
  it("settles the project, and keeps the old words beside it", () => {
    const next = nice("1. A website please\n2. Home, Menu and Contact");
    expect(points(next, "project").map((p) => [p.quotes, p.was])).toEqual([[["website"], ["something nice for our restaurant"]]]);
    expect(moves(next)).toContain("settled Project");
    expect(next.review.kind).toBe("site");
    expect(next.asks.some((a) => a.field === "project")).toBe(false);
  });
  it("switches to the app questions when it turns out to be an app", () => {
    const next = nice("1. An app for Android");
    expect(next.review.kind).toBe("app");
    expect(next.review.points.find((p) => p.field === "pages")?.title).toBe("Screens");
    expect(next.review.points.some((p) => p.field === "hosting")).toBe(false);
  });
  it("stays open when the answer names nothing either", () => {
    expect(points(nice("1. You are the expert, suggest something"), "project")).toEqual([]);
    expect(points(nice("1. For my family restaurant"), "project")).toEqual([]);
  });
  it("works when nothing at all was said about the project", () => {
    const d = draft("Hello, please call me. Budget is 20,000."), next = applyReply(d, "1. A website for my bakery", null);
    expect(d.asks[0].text).toBe("What do you need me to make, and who is it for?");
    expect(said(next, "project")).toEqual(["website for my bakery"]);
    expect(next.review.kind).toBe("site");
  });
  it("does not read the answer to a question that the user added as the project", () => {
    const d = draft(ONE_LINE), next = applyReply({ ...d, asks: [{ id: "new-1", field: "project", text: "Do you know my friend Ravi?", on: true }, ...d.asks] }, "1. He built an app for us\n2. 10 March 2027", null);
    expect(said(next, "project")).toEqual(["website"]);
  });
});

describe("a reply updates the brief", () => {
  it("settles open points with the client's words, and shows which question they answer", () => {
    const d = draft(ONE_LINE), next = applyReply(d, answer(d, { pages: "Home, Services and Contact", deadline: "10 March 2027", content: "I will send both", done: "me", functions: "People can book a visit" }), null);
    expect(said(next, "pages")).toEqual(["Home, Services and Contact"]);
    expect(said(next, "deadline")).toEqual(["10 March 2027"]);
    expect(points(next, "done")[0]).toMatchObject({ quotes: ["me"], asked: expect.stringContaining("final yes") });
    expect(next.changes.every((c) => c.kind === "settled")).toBe(true);
    for (const f of ["pages", "deadline", "done"] as const) expect(next.asks.some((a) => a.field === f)).toBe(false);
  });
  it("the proof from our plan: one reply settles all five bakery questions and changes nothing else", () => {
    const d = draft(BAKERY), next = applyReply(d, "1. 15 February 2027\n2. She will write it too\n3. Me\n4. When they collect the cakes\n5. Pink and gold, like our shop sign", null);
    expect(next.changes.map((c) => `${c.kind} ${c.title}: ${c.now}`)).toEqual(["settled Deadline: 15 February 2027", "settled Page text: She will write it too", "settled Finish line: Me", "settled Payment: When they collect the cakes", "settled Look and feel: Pink and gold, like our shop sign"]);
    const before = d.review.points.filter((p) => p.label === "confirmed"), after = next.review.points.map((p) => p.id);
    for (const p of before) expect(after).toContain(p.id);
    expect(next.review.points.filter((p) => p.label === "confirmed")).toHaveLength(before.length + 5);
  });
  it("every word it shows stands in the reply, at that place", () => {
    const next = applyReply(draft(BAKERY), "Live by 5 March 2027. My sister writes the text too. Make it 6 pages.", suggest(["deadline", "by 5 March 2027"], ["budget", "budget is 50,000"], ["pages", "6 pages"]));
    for (const p of next.review.points) p.spans.forEach((s, i) => expect(next.text.slice(s.start, s.end)).toBe(p.quotes[i]));
    expect(JSON.stringify(next.review.points)).not.toContain("50,000");
    expect(next.review.rejected.map((x) => x.quote)).toEqual(["budget is 50,000"]);
    expect(next.review.suggested).toBe(3);
  });
  it("the newest words win, and the old ones stay in sight", () => {
    const next = applyReply(draft(BAKERY), "Please make it 6 pages, add an FAQ page. And add a login for staff.", null);
    expect(points(next, "pages").find((p) => p.was)).toMatchObject({ quotes: ["6 pages"], was: ["Five pages: Home, Menu, About, Gallery and Contact"] });
    expect(next.changes.find((c) => c.now.includes("login"))).toMatchObject({ kind: "changed", was: "We don't need a login" });
    expect(next.review.points.some((p) => p.excluded && /login/.test(p.quotes.join()))).toBe(false);
    expect(moves(next)).toEqual(["changed Pages", "new Pages", "changed Payments and logins"]);
    const names = applyReply(draft("Website for my shop. Pages: Home, Shop and Contact"), "Add an Offers page also", null);
    expect(moves(names)).toEqual(["new Pages"]);
    expect(moves(applyReply(draft("Website for my shop. Pages: Home, Shop and Contact"), "Pages: Home, Products, Gallery and Contact", null))).toEqual(["changed Pages"]);
  });
  it("“later” and “no” settle a doubt without adding work", () => {
    const d = draft(BAKERY);
    d.asks = d.asks.map((a) => ({ ...a, on: true }));
    const blog = askedIn(d).findIndex((a) => a.about && /blog/i.test(a.about.quotes.join()));
    expect(blog).toBeGreaterThanOrEqual(0);
    const reply = (word: string) => applyReply(d, `${blog + 1}. ${word}`, null).review.points.find((p) => /blog/i.test(p.quotes.join()))!;
    expect(reply("later")).toMatchObject({ label: "confirmed", excluded: true, title: "Not now" });
    expect(reply("no")).toMatchObject({ label: "confirmed", excluded: true, title: "Not needed" });
    expect(reply("yes, now")).toMatchObject({ label: "confirmed" });
    expect(reply("yes, now").excluded).toBeFalsy();
  });
  it("a bare “yes” to an open question stays Unclear", () => {
    const d = draft(ONE_LINE), next = applyReply(d, answer(d, { pages: "yes" }), null);
    expect(points(next, "pages")).toEqual([]);
    expect(points(next, "pages", "unclear")[0].why).toBe("A yes, but to which part?");
  });
  it("an answer to another question is not forced into this one", () => {
    const d = draft(ONE_LINE), n = askedIn(d).findIndex((a) => a.field === "pages") + 1, next = applyReply(d, `${n}. 10 Feb 2027`, null);
    expect(points(next, "pages")).toEqual([]);
    expect(said(next, "deadline")).toEqual(["10 Feb 2027"]);
  });
  it("a wrong number is no trouble: each answer goes to the question it fits", () => {
    const d = draft(ONE_LINE); // asks for the date, the pages, what people can do, the text and photos, and the final yes
    const next = applyReply(d, "1. Home, Menu and Contact\n2. 10 March 2027\n3. my sister will send both\n4. they can book a table\n5. me", null);
    expect(said(next, "pages")).toEqual(["Home, Menu and Contact"]);
    expect(said(next, "deadline")).toEqual(["10 March 2027"]);
    expect(said(next, "done")).toEqual(["me"]);
    expect(said(next, "content").join()).toContain("my sister will send both");
    expect(next.review.points.some((p) => p.label === "unclear" && p.asked)).toBe(false);
  });
  it("lines without numbers, in another order: only what clearly fits is settled", () => {
    const d = draft(COACHING), next = applyReply(d, "1 Feb is right\nOnly website now, app next year\nlayout and colours\nyou write the text\nme and my partner", null);
    expect(points(next, "deadline")[0]).toMatchObject({ quotes: ["1 Feb is right"], was: ["live by 10 February 2027", "live by 1 February"] });
    expect(said(next, "content").join()).toContain("you write the text");
    for (const p of next.review.points) if (p.label === "confirmed") expect(p.quotes.join(), p.title).not.toMatch(/layout|partner/);
  });
  it("“now, later or not at all” takes an answer in words", () => {
    const d = draft(COACHING), n = askedIn(d).findIndex((a) => /not at all/.test(a.text)) + 1;
    expect(applyReply(d, `${n}. app next year`, null).review.points.find((p) => p.title === "Not now")?.quotes).toEqual(["maybe an app later", "app next year"]);
    const off = applyReply(d, `${n}. blue and white colours`, null);
    expect(off.review.points.find((p) => /app later/.test(p.quotes.join()))?.label).toBe("unclear");
    expect(said(off, "look").join()).toContain("blue and white colours");
  });
  it("an answer it cannot judge is shown with its question, not thrown away", () => {
    const d = draft(ONE_LINE), next = applyReply(d, answer(d, { done: "Ramesh" }), null);
    expect(points(next, "done", "unclear")[0]).toMatchObject({ quotes: ["Ramesh"], asked: expect.stringContaining("final yes") });
  });
  it("one answer can say two things, and the “no” in it belongs to the second", () => {
    const d = draft(ONE_LINE), next = applyReply(d, answer(d, { pages: "Home, Menu and Contact. No login please" }), null);
    expect(said(next, "pages")).toEqual(["Home, Menu and Contact"]);
    expect(next.review.points.filter((p) => p.excluded).map((p) => p.quotes.join())).toEqual(["No login"]);
  });
  it("reads a reply in Hinglish", () => {
    const next = applyReply(draft(COACHING), "Site 10 feb 2027 tak live ho. App nahi chahiye. Text aap likh dena.", null);
    expect(said(next, "deadline").join()).toMatch(/10 feb 2027/);
    expect(next.review.points.find((p) => p.excluded && /App nahi/.test(p.quotes.join()))).toBeTruthy();
    expect(said(next, "content").join()).toContain("Text aap likh dena");
  });
  it("a “thank you” changes nothing", () => {
    const d = draft(BAKERY), next = applyReply(d, "Ok thank you, will reply soon", null);
    expect(next.changes).toEqual([]);
    expect(next.review.points.filter((p) => p.label === "confirmed").map((p) => p.quotes)).toEqual(d.review.points.filter((p) => p.label === "confirmed").map((p) => p.quotes));
  });
  it("a reply can be a piece of the chat, with times, names and your own lines in it", () => {
    const next = applyReply(draft(ONE_LINE), "[10:05 am, 29/12/2026] Asha: 4 pages, no login\n[10:06 am, 29/12/2026] Me: Live by 10 March 2027 for 30k, ok?\n[10:07 am, 29/12/2026] Asha: yes", null, "Asha");
    expect(said(next, "pages")).toEqual(["4 pages"]);
    expect(said(next, "deadline")).toEqual(["Live by 10 March 2027 | yes"]);
    expect(said(next, "budget")).toEqual(["30k | yes"]);
    for (const p of next.review.points) p.spans.forEach((s, i) => expect(next.text.slice(s.start, s.end)).toBe(p.quotes[i]));
    expect(next.words).toHaveLength(next.text.length);
    expect(next.words).not.toContain("29/12/2026");
  });
  it("two replies in a row both count, and Undo goes back one step", () => {
    const d = draft(ONE_LINE), one = applyReply(d, "Live by 10 March 2027", null), two = applyReply(one, "Sorry, live by 20 March 2027", null);
    expect(said(two, "deadline")).toEqual([expect.stringContaining("20 March 2027")]);
    expect(two.replies.map((r) => two.text.slice(r.start, r.end))).toEqual(["Live by 10 March 2027", "Sorry, live by 20 March 2027"]);
    expect(two.before!.review.points).toEqual(one.review.points);
    expect(two.before!.before).toBeUndefined();
    expect(moves(two)).toEqual(["changed Deadline"]);
  });
});

describe("your own work is kept", () => {
  it("keeps edits, notes, ticks and lines you added", () => {
    const d = draft(BAKERY);
    const line = (t: string) => d.lines.find((l) => l.title === t)!;
    d.lines = d.lines.map((l) => (l === line("Budget") ? { ...editLine(l, "Rs 30,000", d.words), note: "on the phone" } : l === line("Deadline") ? { ...editLine(l, "around March", d.words), note: "my guess" } : l));
    d.lines.push({ id: "new-1", field: "extra", title: "Colours", text: "Pink", from: "you", quote: "", why: "", note: "", start: { text: "", from: "you" } });
    d.items = d.items.map((i, n) => (n === 0 ? { ...i, done: true } : i));
    d.items.push({ id: "new-2", text: "Train the staff", from: "you", start: "you", quote: "", done: false });
    const next = applyReply(d, "Live by 5 March 2027", null);
    expect(next.lines.find((l) => l.title === "Budget")).toMatchObject({ text: "Rs 30,000", from: "you", note: "on the phone" });
    expect(next.lines.find((l) => l.title === "Deadline")).toMatchObject({ text: "Live by 5 March 2027", from: "client" });
    expect(next.lines.find((l) => l.title === "Deadline, your note")).toMatchObject({ text: "around March", from: "you" });
    expect(next.lines.find((l) => l.title === "Colours")).toMatchObject({ text: "Pink" });
    expect(next.items.find((i) => i.text === d.items[0].text)!.done).toBe(true);
    expect(next.items.map((i) => i.text)).toContain("Train the staff");
    expect(new Set(next.items.map((i) => i.id)).size).toBe(next.items.length);
  });
});

describe("what you copy after a reply", () => {
  it("says what was asked, what changed, and keeps both messages", () => {
    const d = draft(ONE_LINE), t = briefText(applyReply(d, answer(d, { done: "my partner", deadline: "10 March 2027" }), null));
    expect(t).toMatch(/- Finish line: my partner \(answer to “Who gives the final yes/);
    expect(t).toContain(`ORIGINAL MESSAGE\n${ONE_LINE}`);
    expect(t).toMatch(/REPLY\n1\. /);
  });
  it("“Copy for the client” is one message: what you understood in their words, and what is still open", () => {
    const d = draft(BAKERY), t = confirmText(d);
    expect(t).toMatch(/^Hi! This is what I understood\. Please reply “yes”/);
    expect(t).toContain("Not included:\n- “We don't need a login”");
    expect(t).toContain("- Images: “My sister will send the photos”");
    expect(t).toMatch(/Still open, please answer:\n1\. You wrote “Need it ASAP[\s\S]*\n5\. /);
    // And the answer to that message can be pasted straight back.
    const next = applyReply(d, "yes\n1. 10 March 2027\n3. my partner", null);
    expect(said(next, "deadline")).toEqual(["10 March 2027"]);
    expect(said(next, "done")).toEqual(["my partner"]);
    expect(confirmText(next)).toContain("- Who gives the final yes, and what must be working for you to call it finished? “my partner”");
  });
  it("keeps the page names when only the number changes, if the count is right", () => {
    const names = (reply: string) => applyReply(draft(BAKERY), reply, null);
    expect(names("Please make it 6 pages, add an FAQ page.").items.filter((i) => / page$/.test(i.text)).map((i) => i.text)).toEqual(["Home page", "Menu page", "About page", "Gallery page", "Contact page", "FAQ page"]);
    const seven = names("Please make it 7 pages");
    expect(seven.review.points.find((p) => p.title === "Page names")?.label).toBe("missing");
    expect(seven.review.questions.find((q) => q.field === "pages")!.text).toBe("You wrote “7 pages”. Which pages are they?");
  });
  it("switches the questions to Hinglish and back, and leaves your own wording alone", () => {
    const d = draft(BAKERY);
    d.asks[0] = { ...d.asks[0], text: "My own question?" };
    const hi = inLanguage(d, "hi"), back = inLanguage(hi, "en");
    expect(hi.asks[0].text).toBe("My own question?");
    expect(hi.asks[1].text).not.toBe(d.asks[1].text);
    expect(back.asks).toEqual(d.asks);
    expect(questionsText(hi.asks, "chat", "hi")).toMatch(/^Hi! Kaam shuru karne se pehle 5 chhote sawaal:/);
    expect(questionsText(hi.asks, "email", "hi")).toMatch(/^Subject: Shuru karne se pehle 5 sawaal/);
  });
  it("a reply can follow a chat", () => {
    const chat = readChat(CHAT)!, d = newDraft(CHAT, reviewChat(CHAT, chat, chat.client, null), chat.client);
    expect(d.words).toHaveLength(d.text.length);
    const next = applyReply(d, "Text bhi main hi likhungi", null);
    expect(said(next, "content").join()).toContain("Text bhi main hi likhungi");
    expect(next.words).toHaveLength(next.text.length);
  });
});

it("does not take a line for an answer only because it stands in that place", () => {
  // Five lines, five questions, and none of the lines says who sends the text.
  const d = draft("Build a modern website quickly"), next = applyReply(d, "Hello, mujhe apne yoga studio ke liye ek website chahiye\n4 page chahiye, Home, Classes, Fees aur Contact\nLog online class book kar saken\nLogin nahi chahiye\nWebsite 20 February tak live honi chahiye", null);
  const no = next.review.points.find((p) => p.quotes.includes("Login nahi chahiye"))!;
  expect(no).toMatchObject({ label: "confirmed", excluded: true });
  expect(no.asked).toBeUndefined();
  expect(next.review.points.some((p) => p.field === "content" && p.label === "missing")).toBe(true);
});
