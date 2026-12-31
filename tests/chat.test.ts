import { describe, expect, it } from "vitest";
import { clientOnly, readChat } from "@/lib/chat";
import { reviewChat } from "@/lib/reply";
import type { Proposal } from "@/lib/types";
import { CHAT, find, quotes } from "./helpers";

const read = (text: string, client?: string, proposals?: [Proposal["field"], string][]) => {
  const chat = readChat(text)!;
  return reviewChat(text, chat, client ?? chat.client, proposals ? { proposals: proposals.map(([field, quote]) => ({ field, quote, by: "ai" as const })) } : null);
};
const talk = (...lines: string[]) => lines.join("\n");

describe("finding a chat", () => {
  it.each([
    ["WhatsApp on Android", "12/12/26, 10:31 pm - Messages and calls are end-to-end encrypted.\n12/12/26, 10:31 pm - Rohit Bakery: Need a website\n12/12/26, 10:32 pm - Me: How many pages?\n12/12/26, 10:33 pm - Rohit Bakery: 5\nand a blog\n12/12/26, 10:36 pm - Rohit Bakery: <Media omitted>", "Rohit Bakery"],
    ["WhatsApp Web", "[10:31 pm, 12/12/2026] Asha: Mujhe website chahiye\n[10:32 pm, 12/12/2026] Me: Budget?\n[10:33 pm, 12/12/2026] Asha: 20k", "Asha"],
    ["WhatsApp on iPhone", "[12/12/26, 10:31:05 PM] Asha: Need a logo\n[12/12/26, 10:32:05 PM] Dev: ok when?\n[12/12/26, 10:33:05 PM] Asha: by friday", "Asha"],
    ["names only", "Client: need a site for my gym\nMe: how many pages\nClient: 4", "Client"],
    ["two names, nobody called client", "Riya: hi, I want a portfolio site\nAman: ok, what style?\nRiya: minimal, black and white", "Riya"],
  ])("%s", (_, text, client) => {
    const chat = readChat(text)!;
    expect(chat.client).toBe(client);
    expect(chat.people).toHaveLength(2);
    expect(clientOnly(text, chat, client)).toHaveLength(text.length);
  });
  it("several messages copied from one person: the date they were sent is not the deadline", () => {
    const text = "[10:02 am, 28/12/2026] Asha: Need a website for my shop\n[10:03 am, 28/12/2026] Asha: 5 pages, no login";
    const chat = readChat(text)!;
    expect(chat.people).toEqual(["Asha"]);
    const r = reviewChat(text, chat, "Asha", null);
    expect(find(r, "deadline").map((p) => p.label)).toEqual(["missing"]);
    expect(quotes(r, "pages", "confirmed")).toEqual(["5 pages"]);
  });
  it.each(["Website for my shop.\nBudget: 20k\nDeadline: 10 Feb\nPages: Home, About", "Name: Riya\nEmail: x@y.in\nMessage: I need a website", "Hi, need a website. Note: no login please. PS: call me", "Build a modern website quickly"])(
    "a normal message is not a chat: %j", (text) => expect(readChat(text)).toBeNull());
});

describe("reading a chat", () => {
  it("counts the client's words only: what you wrote is never Confirmed", () => {
    const text = talk("Client: I need a website for my gym", "Me: I will build 9 pages with a blog, budget 90k, live by 3 March 2027", "Client: let me think");
    const r = read(text, "Client", [["project", "website for my gym"], ["pages", "9 pages"], ["budget", "budget 90k"], ["deadline", "live by 3 March 2027"], ["functions", "a blog"]]);
    expect(r.points.filter((p) => p.label !== "missing").map((p) => p.quotes.join())).toEqual(["website for my gym"]);
    expect(r.rejected.map((x) => x.why)).toEqual(Array(4).fill("The client did not write this"));
  });
  it("gives “5” and “my sister” the meaning of the question before them", () => {
    const r = read(talk("Client: need a website for my bakery", "Me: How many pages?", "Client: 5", "Me: Who will write the text?", "Client: my sister"));
    expect(find(r, "pages", "confirmed")[0]).toMatchObject({ quotes: ["5"], asked: "How many pages?" });
    expect(find(r, "content", "confirmed")[0]).toMatchObject({ title: "Page text", quotes: ["my sister"] });
  });
  it("a “yes” confirms your words, and shows both", () => {
    const r = read(talk("Client: need a website", "Me: Live by 10 Feb 2027 and online payment, ok?", "Client: yes"));
    expect(find(r, "deadline", "confirmed")[0]).toMatchObject({ quotes: ["Live by 10 Feb 2027", "yes"], agreed: true });
    expect(quotes(r, "payments", "confirmed")).toEqual(["online payment", "yes"]);
  });
  it.each([["ok but make it 6 pages", "pages"], ["let me check", "deadline"], ["yes, but not online payment", "payments"]])("“%s” is not a plain yes", (answer, field) => {
    const r = read(talk("Client: need a website", "Me: 5 pages, live by 10 Feb 2027 and online payment, ok?", `Client: ${answer}`));
    expect(find(r, field as "pages", "confirmed").some((p) => p.agreed)).toBe(false);
  });
  it("a “no” drops your idea, and “ok” to an either-or settles nothing", () => {
    const r = read(talk("Client: need a website", "Me: Should I add a blog?", "Client: no", "Me: Budget 20k or 25k?", "Client: ok"));
    expect(find(r, "functions", "confirmed").filter((p) => p.excluded).map((p) => p.quotes)).toEqual([["Should I add a blog", "no"]]);
    expect(find(r, "budget")[0]).toMatchObject({ label: "unclear", why: "“ok” does not say which one" });
  });
  it("shows a clash when the chat gives two dates", () => {
    const r = read(talk("Client: website by 1 March 2027", "Me: Live by 10 March 2027, ok?", "Client: yes"));
    expect(find(r, "deadline").map((p) => p.label)).toEqual(["unclear", "unclear"]);
  });
  it("puts “not now” next to its question, also when the AI quoted it alone", () => {
    const r = read(CHAT, undefined, [["project", "mujhe apne boutique ke liye ek modern website chahiye"], ["payments", "abhi nahi, shayad baad me"], ["functions", "WhatsApp pe order aa jaye"]]);
    expect(r.points.filter((p) => p.title === "Not now").map((p) => p.quotes)).toEqual([["Customers online payment karenge", "abhi nahi, shayad baad me"]]);
    expect(find(r, "payments", "missing")).toEqual([]);
    expect(quotes(r, "project")).toEqual(["apne boutique ke liye ek modern website"]);
  });
  it("reads the Hinglish example", () => {
    const r = read(CHAT);
    expect(quotes(r, "pages", "confirmed")).toEqual(["Home, Collection, About aur Contact"]);
    expect(quotes(r, "deadline", "confirmed")).toEqual(["Live by 25 January", "haan"]);
    expect(quotes(r, "budget", "confirmed")).toEqual(["30k", "haan"]);
    expect(quotes(r, "functions").join()).toContain("WhatsApp pe order aa jaye");
    expect(r.points.filter((p) => p.excluded).map((p) => [p.title, ...p.quotes])).toEqual([["Not needed", "Login nahi chahiye"], ["Not now", "Customers online payment karenge", "abhi nahi, shayad baad me"]]);
    expect(r.questions[0].text).toMatch(/^Aapne|^Log|^Final|^Kaun/);
  });
});

describe("a short answer in a chat belongs to the question before it", () => {
  it.each([
    ["Do you have a domain?", "yes, I already have one", "Domain and hosting"],
    ["Domain hai aapke paas?", "haan", "Domain and hosting"],
    ["Do you have a logo?", "yes", "Look and feel"],
    ["Logo?", "haan", "Look and feel"],
    ["Do you have photos?", "yes, I will send them", "Text and images"],
    ["Do you need a login?", "no", "Not needed"],
    ["Do you need a blog?", "yes please", "Must do"],
    ["Need admin panel?", "haan", "Must do"],
    ["Should people pay online?", "yes", "Payments and logins"],
    ["What is your budget?", "around 900 euros", "Budget"],
    ["Who will write the text?", "me", "Page text"],
  ])("%s %s", (q, a, title) => {
    const r = read(talk("Client: need a website for my yoga studio", `Me: ${q}`, `Client: ${a}`));
    expect(r.points.filter((p) => p.label === "confirmed" && p.field !== "project")).toMatchObject([{ title, asked: q }]);
  });
  // "And a domain?" "No": they have none. That does not make it "Not needed".
  it.each([["Do you have a domain?", "no"], ["And a domain?", "no"], ["Domain?", "nahi"], ["Hosting?", "no"]])("%s %s: they have none yet", (q, a) => {
    const r = read(talk("Client: need a website for my yoga studio", "Me: Do you have a logo?", "Client: yes", `Me: ${q}`, `Client: ${a}`));
    expect(r.points.filter((p) => p.field === "hosting" && p.label !== "missing")).toMatchObject([{ label: "confirmed", title: "Domain and hosting", quotes: [a], asked: q }]);
    expect(r.points.some((p) => p.excluded)).toBe(false);
    expect(find(r, "look", "confirmed")).toHaveLength(1);
  });
  it.each([["Do you have a logo?", "no"], ["Do you have a logo?", "yes, but it is old"], ["Do you have a logo?", "maybe"]])("%s %s: nothing to go by yet", (q, a) => {
    const r = read(talk("Client: need a website for my yoga studio", `Me: ${q}`, `Client: ${a}`));
    expect(find(r, "look", "confirmed")).toEqual([]);
  });
  it("reads “haan online” as a yes to the question, and as the answer to a choice", () => {
    const yes = read(talk("Client: Mujhe tuition ke liye website chahiye", "Me: Kya parents fees online bharenge?", "Client: haan online"));
    expect(find(yes, "payments", "confirmed")).toMatchObject([{ quotes: ["Kya parents fees online bharenge", "haan online"], agreed: true }]);
    const one = read(talk("Client: need a website for my shop", "Me: Pay online or cash?", "Client: online ok"));
    expect(find(one, "payments").map((p) => [p.label, p.why])).not.toContainEqual(["unclear", "“online ok” does not say which one"]);
  });
});
