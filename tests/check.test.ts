import { describe, expect, it } from "vitest";
import { check, isPoint } from "@/lib/check";
import type { Field, Point } from "@/lib/types";
import { BAKERY } from "./helpers";

const run = (field: Field, quote: string, text = BAKERY, value?: string) => check({ field, quote, value, by: "ai" }, text);
const point = (...a: Parameters<typeof run>) => { const r = run(...a); if (!isPoint(r)) throw new Error(`rejected: ${r.why}`); return r as Point; };

describe("the quote check: the AI proposes, code decides", () => {
  it("confirms the client's exact words and marks where they are", () => {
    const p = point("pages", "Five pages: Home, Menu, About, Gallery and Contact");
    expect(p.label).toBe("confirmed");
    expect(BAKERY.slice(p.spans[0].start, p.spans[0].end)).toBe(p.quotes[0]);
  });
  it("ignores differences in case, spacing and curly quotes", () => {
    expect(point("functions", "we   DON’T need a login", BAKERY).quotes[0]).toBe("We don't need a login");
  });

  it("1. refuses a quote that is not in the message", () => {
    expect(run("functions", "customers can track their orders")).toMatchObject({ why: "These words are not in the message" });
    expect(run("pages", "Six pages: Home, Menu, About, Gallery and Contact")).not.toHaveProperty("label");
  });
  it("1. refuses a match inside a longer word", () => {
    expect(run("functions", "log", "Write a blog and a catalog")).not.toHaveProperty("label");
  });
  it("5. catches a number the client never said", () => {
    expect(point("pages", "Five pages", BAKERY, "5 pages").label).toBe("confirmed");
    expect(point("pages", "Five pages", BAKERY, "8 pages")).toMatchObject({ label: "unclear", why: "The AI read “8” here, but the client did not write it" });
  });
  it("3. puts back a “not” that the quote left out", () => {
    const p = point("payments", "need a login");
    expect(p).toMatchObject({ label: "confirmed", excluded: true, title: "Not needed", quotes: ["We don't need a login"] });
  });
  it("3. does not let a “not” spread to the next thought", () => {
    expect(point("functions", "a gallery", "No blog, but we want a gallery").excluded).toBeUndefined();
    expect(point("functions", "online booking", "We don't want ads. Add online booking").label).toBe("confirmed");
  });
  it.each(["not only", "no later than", "don't hesitate to"])("3. does not read “%s” as a refusal", (words) => {
    expect(point("functions", "online booking", `It is ${words} online booking for guests`).excluded).toBeUndefined();
  });
  it("2. finds doubt around the quote, before or after it", () => {
    expect(point("functions", "a blog")).toMatchObject({ label: "unclear", quotes: ["Maybe a blog"] });
    expect(point("platform", "iOS", "Android first, iOS maybe later").label).toBe("unclear");
    expect(point("platform", "Android", "Android first, iOS maybe later").label).toBe("confirmed");
  });
  it("4. a phrase must answer the decision it is filed under", () => {
    expect(point("deadline", "Need it ASAP").why).toBe("No date given");
    expect(point("deadline", "by Friday", "We need it by Friday").why).toBe("Depends on the day it was sent");
    expect(point("pages", "a few pages", "Just a few pages").label).toBe("unclear");
    expect(point("pages", "5-7 pages", "We need 5-7 pages").why).toBe("A range, not a number");
    expect(point("pages", "five pages: Home, Menu and Contact", "five pages: Home, Menu and Contact").why).toBe("Says 5 pages but names 3");
    expect(point("look", "modern").label).toBe("unclear");
    expect(point("budget", "ASAP").label).toBe("unclear");
  });
  it("never confirms what it cannot read: Marathi, Tamil and others", () => {
    for (const quote of ["मला गॅलरी पाहिजे", "எனக்கு வலைத்தளம் வேண்டும்", "login vendam", "ലോഗിൻ വേണ്ട"])
      expect(point("functions", quote, `Website. ${quote}. Thanks`), quote).toMatchObject({ label: "unclear", why: "Not in English or Hindi, so please check this one yourself" });
    expect(point("functions", "online booking", "Hai, I need online booking for my hotel").label).toBe("confirmed");
  });
  it("keeps the thing itself in the project line when the word before it is vague", () => {
    expect(point("project", "a professional website that shows our services", "We want a professional website that shows our services").quotes).toEqual(["website that shows our services"]);
    expect(point("project", "Build a modern website", "Build a modern website quickly").quotes).toEqual(["website"]);
    expect(point("project", "Redesign our school website", "Redesign our school website").quotes).toEqual(["Redesign our school website"]);
    expect(point("project", "nice looking website for my salon", "Need nice looking website for my salon").quotes).toEqual(["website for my salon"]);
  });
  it("starts the project line with the thing itself", () => {
    for (const said of ["I need to create a website for my shop", "We would like a website for my shop", "I want to have a website for my shop", "Turn it into a website for my shop"])
      expect(point("project", said, `${said}.`).quotes[0], said).toBe("website for my shop");
  });
  it("keeps vague words and comparisons out of the project line", () => {
    expect(point("project", "a modern website for our bakery in Pune").quotes).toEqual(["website for our bakery in Pune"]);
    expect(point("project", "an app where people can rent bikes, like Uber", "I want an app where people can rent bikes, like Uber but bikes").quotes).toEqual(["app where people can rent bikes"]);
  });
  it("reads a target in percent as a finish line", () => {
    const text = "Improve the conversion rate to over 30% and we will pay a bonus.";
    expect(point("done", "Improve the conversion rate to over 30%", text)).toMatchObject({ label: "confirmed" });
  });
  it("“need payment” does not say how people pay", () => {
    expect(point("payments", "Need payment", "Need payment and delivery tracking").why).toBe("Does not say how customers will pay");
    expect(point("payments", "pay fees online", "Students pay fees online").label).toBe("confirmed");
  });
  it("reads the whole thought when the quote is too short to settle anything", () => {
    const text = "I will send product photos. Payment through Razorpay please. Can you do 5 pages?";
    expect(point("content", "product photos", text)).toMatchObject({ label: "confirmed", quotes: ["I will send product photos"] });
    expect(point("payments", "Payment", text)).toMatchObject({ label: "confirmed", quotes: ["Payment through Razorpay"] });
    expect(point("content", "photos", "The site needs photos of our work")).toMatchObject({ label: "unclear", why: "Does not say who supplies it" });
  });
  it("keeps a list that the AI joined from separate lines, as Unclear", () => {
    const text = "Pages to include:\n1. Browse paintings (murals)\n2. Special orders: with a form\n3. About me";
    expect(point("pages", "Browse paintings, Special orders, About me", text)).toMatchObject({ label: "unclear", why: "Put together from separate lines, so please check", quotes: ["Browse paintings", "Special orders", "About me"] });
    // One invented part, or the wrong order, and the whole quote is refused.
    expect(isPoint(run("pages", "Browse paintings, Special orders, Blog posts", text))).toBe(false);
    expect(isPoint(run("pages", "About me, Special orders, Browse paintings", text))).toBe(false);
  });
  it("“add other features” and a platform name do not say what the site must do", () => {
    for (const q of ["add other features", "Integrate necessary Shopify apps", "e-commerce", "showcase our products and services"]) expect(point("functions", q, `We want to ${q}.`).label).toBe("unclear");
    for (const q of ["show our menu", "integrate Google Maps", "add a booking form"]) expect(point("functions", q, `We want to ${q}.`).label).toBe("confirmed");
  });
  it("shows the whole thought when a quote only points at something", () => {
    expect(point("functions", "link it", "We already have an instagram page, link it.").quotes).toEqual(["We already have an instagram page, link it"]);
  });
  it("prefers the useful reason over “not”", () => {
    expect(point("budget", "budget is not much", "My budget is not much.").why).toBe("No figure given");
  });
  it("does not have it yet is not the same as does not want it", () => {
    expect(point("content", "text", "We have photos but no text yet")).toMatchObject({ label: "unclear", why: "The client does not have this yet" });
    expect(point("look", "a logo", "We don't have a logo")).toMatchObject({ label: "unclear", why: "The client does not have this yet" });
  });
});
