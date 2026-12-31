import { describe, expect, it } from "vitest";
import { applyReply, newDraft } from "@/lib/draft";
import { readChat } from "@/lib/chat";
import { agreedDay, money, workOut } from "@/lib/price";
import { reviewChat } from "@/lib/reply";
import { review } from "@/lib/review";
import { dayText } from "@/lib/when";
import { BAKERY, CHAT, COACHING } from "./helpers";

const today = new Date(2026, 11, 31), c = readChat(CHAT)!, chat = newDraft(CHAT, reviewChat(CHAT, c, c.client, null), c.client);
const bakery = applyReply(newDraft(BAKERY, review(BAKERY, null)), "1. 15 February 2027", null);

describe("a price for extra work", () => {
  it.each<[string, string, number]>([["₹4,000", "₹", 4000], ["4000", "₹", 4000], ["4k", "₹", 4000], ["Rs 3,500 per day", "₹", 3500], ["$250", "$", 250], ["1.5 lakh", "₹", 150000], ["200 USD", "$", 200], ["€90.50", "€", 90.5]])("reads %s", (text, sign, amount) => expect(money(text)).toEqual({ sign, amount }));
  it("does not read a number where there is none", () => expect(money("ask me")).toBeNull());
  it.each<[string, string, string | undefined, string | undefined]>([
    ["2", "₹4,000", "₹8,000 more (2 days)", "17 February 2027"],
    ["1", "₹1,25,000", "₹1,25,000 more (1 day)", "16 February 2027"],
    ["1.5", "$300", "$450 more (1.5 days)", "17 February 2027"], // half a day still takes a day in the calendar
    ["3", "", undefined, "18 February 2027"], ["", "₹4,000", undefined, undefined], ["0", "₹4,000", undefined, undefined], ["about", "₹4,000", undefined, undefined],
  ])("%s days at %s", (days, rate, price, date) => expect(workOut(bakery, { days, rate }, today)).toEqual({ ...(price ? { price } : {}), ...(date ? { date } : {}) }));
  it("takes the next 25 January when the chat names no year", () => { expect(dayText(agreedDay(chat, today)!)).toBe("25 January 2027"); expect(dayText(agreedDay(chat, new Date(2027, 0, 26))!)).toBe("25 January 2028"); });
  it("names no new date when no day was agreed", () => {
    expect(agreedDay(newDraft(BAKERY, review(BAKERY, null)), today)).toBeNull(); // "ASAP" is no day
    expect(agreedDay(newDraft(COACHING, review(COACHING, null)), today)).toBeNull(); // two different days
  });
});
