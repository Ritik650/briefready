import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { agreedText } from "@/lib/brief";
import { copyOf, makeFinal, makePact, type Verdict } from "@/lib/agree";
import { codeOf } from "@/lib/code";
import { applyReply, checkLater, type Draft, newDraft, takeCheck, takeYes } from "@/lib/draft";
import { readChat } from "@/lib/chat";
import { projectFile, readProject } from "@/lib/project";
import { reviewChat } from "@/lib/reply";
import { review } from "@/lib/review";
import { nameOf, putAway, sameMessage, shelved, stateOf, throwAway } from "@/lib/shelf";
import { BAKERY, CHAT, LOGO } from "./helpers";

const c = readChat(CHAT)!, chat: Draft = { ...newDraft(CHAT, reviewChat(CHAT, c, c.client, null), c.client), id: "chat1" }, bakery: Draft = { ...newDraft(BAKERY, review(BAKERY, null)), id: "bakery1" };
const sayYes = (d: Draft): Draft => { const p = makePact(d), on = "31 December 2026", v: Verdict = { id: p.id, by: "Priya <3", on, yes: true, changes: [], also: "", code: codeOf(copyOf(p, "Priya <3", on)) }; return takeYes({ ...d, pacts: [p] }, p, v)!; };
const day = new Date(2026, 11, 31);

describe("a project in one file", () => {
  it("comes back exactly as it was", () => {
    for (const d of [chat, bakery, sayYes(chat), applyReply(bakery, "1. 15 February 2027\n2. I will write it </script><b>", null)]) {
      const back = readProject(projectFile(d, new Map(), day)), { before: _, ...own } = d;
      expect("draft" in back && back.draft).toEqual(JSON.parse(JSON.stringify(own)));
    }
  });
  it("holds the agreed copy with its code, and the client's words with their time", () => {
    const d = sayYes(chat), html = projectFile(d, new Map(), day), copy = html.match(/<p class="copy" id="copy" data-code="([^"]+)">([\s\S]*?)<\/p>/)!;
    const text = copy[2].replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
    expect(codeOf(text)).toBe(copy[1]);
    expect(copy[1]).toBe(d.agreed!.code);
    expect(html).toContain("“photos main bhej dungi”</span><br><span class=\"small soft\">10:12 am, 28/12/2026</span>");
  });
  it("holds the last yes to the finished work", () => {
    const agreed = sayYes(bakery), p = makeFinal(agreed), on = "20 February 2027", d = takeCheck({ ...agreed, pacts: [p, ...agreed.pacts!] }, p, { id: p.id, by: "Priya", on, yes: true, changes: [], also: "", code: codeOf(copyOf(p, "Priya", on)) })!, html = projectFile(d, new Map(), day), back = readProject(html);
    expect(html).toContain("<b>Priya</b> checked the finished work and said yes on 20 February 2027.");
    expect("draft" in back && back.draft.finished).toEqual(d.finished);
    expect(stateOf({ ...d, at: undefined })).toBe("Finished, and checked by Priya on 20 February 2027");
  });
  it("lets no words of the client become code in the page", () => {
    const text = `${BAKERY} <img src=x onerror=alert(1)> </script><script>alert(2)</script>`, html = projectFile(newDraft(text, review(text, null)), new Map(), day);
    expect(html).not.toMatch(/<img src=x|<script>alert/);
    expect(html.match(/<script/g)).toHaveLength(2);
  });
  it("carries the voice note and the picture", () => {
    const line = "We need a website for our bakery", d: Draft = { ...newDraft(line, review(line, null)), id: "v1", media: [{ id: "m1", name: "note.ogg", open: { kind: "voice", text: line, pieces: [{ text: line, sec: 4 }], doubts: [] }, pieces: [{ start: 0, end: line.length, sec: 4 }] }] };
    const html = projectFile(d, new Map([["m1", { type: "audio/ogg", data: "T2dnUw==" }]]), day), back = readProject(html);
    expect(html).toContain('<audio id="v-m1" controls preload="metadata" src="data:audio/ogg;base64,T2dnUw=="></audio>');
    expect(html).toContain("▶ 0:04</button>");
    expect("files" in back && [...back.files]).toEqual([["m1", { type: "audio/ogg", data: "T2dnUw==" }]]);
  });
  it("does not open a file that was changed, or another web page", () => {
    const html = projectFile(chat, new Map(), day);
    expect(readProject(html.replace('"text":"[10:02 am', '"text":"[11:02 am'))).toEqual({ problem: "This project file was changed after it was saved, so it cannot be opened." });
    expect(readProject("<html><body>Hi</body></html>")).toHaveProperty("problem");
  });
});

describe("several projects in one browser", () => {
  const box = new Map<string, string>();
  beforeEach(() => { box.clear(); vi.stubGlobal("localStorage", new Proxy({}, { ownKeys: () => [...box.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }), get: (_, k) => ({ getItem: (x: string) => box.get(x) ?? null, setItem: (x: string, v: string) => { if (v.length > 200_000) throw new Error("full"); box.set(x, v); }, removeItem: (x: string) => box.delete(x) })[k as "getItem"] })); });
  afterEach(() => vi.unstubAllGlobals());
  it("keeps each one in its own place, the last one first", () => {
    putAway({ ...chat, at: 1 }); putAway({ ...bakery, at: 2 });
    expect(shelved().map((d) => d.id)).toEqual(["bakery1", "chat1"]);
    throwAway("bakery1");
    expect(shelved().map((d) => d.id)).toEqual(["chat1"]);
  });
  it("says so when there is no room, and drops the undo step before that", () => {
    const big = { ...bakery, before: { ...bakery, text: "x".repeat(190_000) } };
    expect(putAway(big)).toBe(true);
    expect(shelved()[0].before).toBeUndefined();
    expect(putAway({ ...bakery, text: "x".repeat(210_000) })).toBe(false);
  });
  it("names a project after the client and the job", () => {
    expect(nameOf(chat)).toBe("Priya Boutique: website"); expect(nameOf(bakery)).toMatch(/^website for our bakery/); expect(nameOf(newDraft(LOGO, review(LOGO, null)))).toMatch(/logo/);
    expect(nameOf({ ...bakery, lines: bakery.lines.map((l) => (l.field === "project" ? { ...l, text: "Sweet Oven website" } : l)) })).toBe("Sweet Oven website");
  });
  it("says where it stands", () => {
    const now = new Date(2026, 11, 31, 21, 5);
    expect(stateOf({ ...chat, at: now.getTime() }, now)).toMatch(/^\d+ questions open, today at 21:05$/);
    expect(stateOf({ ...chat, at: new Date(2026, 11, 30, 9).getTime(), agreed: { on: "30 December 2026", text: agreedText(chat) } }, now)).toBe("Agreed on 30 December 2026");
  });
  it("knows an edited message from a new one", () => { expect(sameMessage(BAKERY, BAKERY.replace("Five pages", "Six pages"))).toBe(true); expect(sameMessage(BAKERY, LOGO)).toBe(false); });
  it("still checks later messages after it was put away and opened again", () => { putAway(sayYes(chat)); expect(checkLater(shelved()[0], "Add a login please", null).rows[0].kind).toBe("changed"); });
});
