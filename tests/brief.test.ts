import { describe, expect, it } from "vitest";
import { briefText, checklistText, draftBrief, draftChecklist, draftQuestions, editLine, questionsText } from "@/lib/brief";
import { pageNames } from "@/lib/decisions";
import { newDraft } from "@/lib/draft";
import { review } from "@/lib/review";
import { BAKERY, COACHING, ONE_LINE } from "./helpers";

const lines = draftBrief(review(BAKERY, null));
const line = (title: string) => lines.find((l) => l.title === title)!;

describe("the draft brief", () => {
  it("fills in confirmed lines only", () => {
    for (const l of lines) expect(Boolean(l.text), l.title).toBe(l.from === "client");
    expect(line("Deadline")).toMatchObject({ text: "", from: "open", quote: "Need it ASAP, the festival rush starts soon" });
  });
  it("joins two clashing answers into one open line", () => {
    const d = draftBrief(review(COACHING, null)).filter((l) => l.title === "Deadline");
    expect(d).toHaveLength(1);
    expect(d[0].quote).toBe("live by 10 February 2027”, “live by 1 February");
  });
});

describe("page names", () => {
  it.each([
    ["5 pages. Home, Shop, About, Reviews and Contact", ["Home", "Shop", "About", "Reviews", "Contact"]],
    ["3 pages, home, prices and contact", ["home", "prices", "contact"]],
    ["4 pages needed home, about, services and contact", ["home", "about", "services", "contact"]],
    ["Five pages: Home, Menu, About, Gallery and Contact", ["Home", "Menu", "About", "Gallery", "Contact"]],
    ["4 pages needed home classes fees and contact", ["home", "classes", "fees", "contact"]],
    ["4 pages needed please make it nice", []],
    ["Home, Admission, Fees and Contact, these 4 pages", ["Home", "Admission", "Fees", "Contact"]],
    ["Home, About, 3 pages for services", ["Home", "About", "3 pages for services"]],
    ["5 pages", []],
    ["5 pages. Please make it nice", []],
  ])("in “%s”", (said, names) => expect(pageNames(said)).toEqual(names));
});

describe("editing", () => {
  it("keeps the client's label while the words are still theirs", () => {
    expect(editLine(line("Pages"), "Home, Menu, About, Gallery and Contact", BAKERY).from).toBe("client");
  });
  it("marks a changed line as added by you", () => {
    expect(editLine(line("Pages"), "Six pages: Home, Menu, About, Gallery, Contact and Blog", BAKERY).from).toBe("you");
    expect(editLine(line("Not needed"), "need a login", BAKERY).from).toBe("you");
  });
  it("an answer typed into an open line is never the client's words", () => {
    expect(editLine(line("Deadline"), "ASAP", BAKERY).from).toBe("you");
    expect(editLine(line("Deadline"), "", BAKERY).from).toBe("open");
  });
});

describe("copied text", () => {
  it("separates confirmed, added, unclear and missing, and ends with the original message", () => {
    const d = newDraft(BAKERY, review(BAKERY, null));
    d.lines = d.lines.map((l) => (l.title === "Deadline" ? { ...editLine(l, "15 March 2027", BAKERY), note: "client said on call" } : l));
    const t = briefText(d);
    expect(t).toContain("- Pages: Five pages: Home, Menu, About, Gallery and Contact");
    expect(t).toContain("ADDED BY US (please confirm)\n- Deadline: 15 March 2027 (client said on call; client wrote “Need it ASAP, the festival rush starts soon”)");
    expect(t).toContain("- Look and feel: “modern”. Means different things to different people.");
    expect(t).toMatch(/MISSING \(to be confirmed\)\n(- .+\n)*- Finish line/);
    expect(t.endsWith(`ORIGINAL MESSAGE\n${BAKERY}`)).toBe(true);
  });
  it("builds the checklist from confirmed details and keeps open items apart", () => {
    const items = draftChecklist(review(BAKERY, null));
    expect(items.filter((i) => i.from === "client").map((i) => i.text)).toEqual(["Home page", "Menu page", "About page", "Gallery page", "Contact page", "Order cakes online"]);
    expect(checklistText(items)).toContain("NOT AGREED YET\n[ ] Must do: Maybe a blog later");
  });
  it("sends five questions unless the user picks more or fewer", () => {
    const asks = draftQuestions(review(ONE_LINE, null));
    expect(questionsText(asks, "chat").match(/^\d\. /gm)).toHaveLength(5);
    expect(questionsText(asks.map((a, i) => ({ ...a, on: i === 0 })), "email")).toContain("Subject: A question before we start");
  });
});
