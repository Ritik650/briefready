import { describe, expect, it } from "vitest";
import { agreedText } from "@/lib/brief";
import { readChat, stampOf } from "@/lib/chat";
import { lookUp, verdictOf } from "@/lib/claim";
import { applyReply, checkLater, type Draft, newDraft } from "@/lib/draft";
import { laterReply } from "@/lib/later";
import { reviewChat } from "@/lib/reply";
import { review } from "@/lib/review";
import { run } from "../eval/claims";
import { BAKERY, CHAT } from "./helpers";

const yes = (d: Draft): Draft => ({ ...d, agreed: { on: "31 December 2026", text: agreedText(d) } });
const bakery = yes(applyReply(newDraft(BAKERY, review(BAKERY, null)), "1. 15 February 2027\n2. I will write it\n3. I give the final yes\n4. Pay online\n5. Simple, white and pink", null));
const c = readChat(CHAT)!, chat = yes(newDraft(CHAT, reviewChat(CHAT, c, c.client, null), c.client));
const cases = (d: Draft, message: string) => checkLater(d, message, null).cases ?? [];
const told = (d: Draft, message: string) => cases(d, message).filter((x) => x.claimed).map((x) => `${x.what} | ${verdictOf(x)}${x.found.map((f) => ` | ${f.by}, ${f.when}: ${f.quote}${f.answer ? ` -> ${f.answer}` : ""}`).join("")}`);

describe("“But we agreed on that!”", () => {
  it.each<[string, string[]]>([
    ["But we agreed on a blog!", ["a blog | They did say this before. | client, first message: Maybe a blog later"]],
    ["You promised a gift card page.", ["a gift card page | None of the 2 earlier messages says this. Was it on a call? Then ask them when."]],
    ["As I told you, we want 10 pages.", ["10 pages | None of the 2 earlier messages says this. Was it on a call? Then ask them when."]],
    ["But you said hosting is included", ["hosting is included | None of the 2 earlier messages says this. Was it on a call? Then ask them when."]],
    ["You promised unlimited changes", ["unlimited changes | None of the 2 earlier messages says this. Was it on a call? Then ask them when."]],
    // The client can be right, and then it says so.
    ["I told you customers can order online", ["customers can order online | They are right. It is in the agreed brief. | client, first message: Customers should be able to order cakes online"]],
    ["We agreed on five pages", ["five pages | They are right. It is in the agreed brief. | client, first message: Five pages: Home, Menu, About, Gallery and Contact"]],
    // Nobody claims anything here
    ["Can you add a blog now?", []], ["Can we also add a gift card page? Same budget please.", []], ["My partner said the blue is nice.", []], ["Looks great, thank you!", []],
  ])("%s", (message, want) => expect(told(bakery, message)).toEqual(want));

  it.each<[string, string]>([
    ["Maine pehle hi bola tha ki online payment chahiye", "online payment chahiye | You asked them about this, and they answered. | you, 10:06 am, 28/12/2026: Customers online payment karenge? -> abhi nahi, shayad baad me. WhatsApp pe order aa jaye bas"],
    ["ऑनलाइन पेमेंट तो पहले ही बोला था", "ऑनलाइन पेमेंट | You asked them about this, and they answered. | you, 10:06 am, 28/12/2026: Customers online payment karenge? -> abhi nahi, shayad baad me. WhatsApp pe order aa jaye bas"],
    ["Blog ki baat hui thi", "Blog | None of the 8 earlier messages says this. Was it on a call? Then ask them when."],
    ["But we agreed on 20k total!", "20k | None of the 8 earlier messages says this. Was it on a call? Then ask them when."],
    ["Aapne kaha tha live 25 January", "live 25 January | They are right. It is in the agreed brief. | you, 10:09 am, 28/12/2026: Live by 25 January? -> haan"],
  ])("in a chat: %s", (message, want) => expect(told(chat, message)[0]).toBe(want));

  it("only quotes words that really stand in the conversation, at the place it points to", () => {
    for (const [d, list] of [[bakery, ["But we agreed on a blog!", "I told you the photos come from my sister", "You said the gallery page is included"]], [chat, ["Collection page to pehle hi bataya tha", "Aapne login ka bola tha"]]] as [Draft, string[]][])
      for (const m of list) for (const x of cases(d, m)) for (const f of x.found) expect(d.text.slice(f.at.start, f.at.end).length).toBeGreaterThan(2), expect(d.text.replace(/\s+/g, " ")).toContain(f.quote.replace(/[?…]$/, ""));
  });
  it("tells the client in polite words, and does not promise anything", () => {
    const say = (d: Draft, m: string) => laterReply(checkLater(d, m, null), d.lang);
    expect(say(bakery, "But we agreed on a blog!")).toContain("You did say this before (in your first message): “Maybe a blog later”. It was still open when you said yes.");
    expect(say(bakery, "You promised a gift card page.")).toContain("I looked through our earlier messages and did not find “a gift card page” there. If I missed it, please send it to me.");
    expect(say(bakery, "You promised a gift card page.")).not.toMatch(/price|₹|stay the same/);
    expect(say(chat, "Maine pehle hi bola tha ki online payment chahiye")).toContain("Aapka jawab tha: “abhi nahi, shayad baad me. WhatsApp pe order aa jaye bas”.");
  });
  it("says that the freelancer wrote it, when that is so", () => {
    const text = "12/12/25, 10:14 - Riya: I need a website for my cafe with 4 pages\n12/12/25, 10:20 - Me: Sure. I can add a photo gallery for free.\n12/12/25, 10:22 - Riya: My budget is 20k and it must be live by 1 March 2027", t = readChat(text)!;
    const d = yes(newDraft(text, reviewChat(text, t, "Riya", null), "Riya")), [x] = cases(d, "You promised a photo gallery");
    expect([x.found[0].by, x.found[0].when, x.found[0].quote]).toEqual(["you", "12/12/25, 10:20", "I can add a photo gallery for free"]);
    expect(verdictOf(x)).toBe("You wrote this yourself, so they have a point.");
    expect(laterReply(checkLater(d, "You promised a photo gallery", null), "en")).toContain("You are right, I did write this (12/12/25, 10:20)");
  });
  it("shows where new work was said before, even when nobody claims it", () => {
    const text = `${BAKERY} We also dream of gift cards for Diwali.`, d = yes(newDraft(text, review(text, null)));
    expect(lookUp(d, "gift card page").found[0]).toMatchObject({ by: "client", quote: "We also dream of gift cards for Diwali" });
  });
  it.each([["12/12/25, 10:14 - Riya: hi", "12/12/25, 10:14"], ["[10:02 am, 28/12/2026] Priya: hi", "10:02 am, 28/12/2026"], ["[12/12/25, 10:14:32 AM] Riya: hi", "12/12/25, 10:14:32 AM"], ["Riya: hi there\nMe: hello", ""]])("reads the time of a message: %s", (text, want) => expect(stampOf(text, readChat(text)!.turns[0])).toBe(want));
});

describe("40 messages that claim something, labelled before they were read", () => {
  // Written before the look-up was finished. The first run got 30 right. One label is still not met: the free map is in the agreed brief, so the app says "they are right" and not only "you wrote this".
  const out = run();
  it("finds the right place for 39 of them", () => expect(out.filter((x) => !x.right).map((x) => x.m)).toEqual(["You said Google Maps is free."]));
  it("does the same with what Gemini really answered on the live site", () => { const live = run(true); expect(live.filter((x) => !x.right).map((x) => [x.m, x.got])).toEqual([["You said Google Maps is free.", "brief"], ["Toppers ke photos ki baat hui thi", "brief"]]); expect(live.filter((x) => ["none", "quiet"].includes(x.want) && !["none", "quiet"].includes(x.got))).toEqual([]); });
  it("never claims that something was written when it was not", () => expect(out.filter((x) => x.want === "none" || x.want === "quiet").filter((x) => !["none", "quiet"].includes(x.got))).toEqual([]));
});
