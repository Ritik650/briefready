import { describe, expect, it } from "vitest";
import { copyOf, makeExtra, makePact, offerUrl, readOffer } from "@/lib/agree";
import { agreedText, briefText, checklistText, confirmText, questionsText } from "@/lib/brief";
import { applyReply, checkLater, type Draft, newDraft } from "@/lib/draft";
import { EXAMPLES } from "@/lib/examples";
import { laterReply } from "@/lib/later";
import { makeLink } from "@/lib/link";
import { review } from "@/lib/review";

/** "ok" once stopped the check on later messages, because a greeting is no answer and there was no question. So every odd little message goes everywhere. */
const ODD = ["ok", "OK.", "yes", "no", "haan", "nahi", "👍", "🙏🙏", "...", "?", "1", "1.", "2) yes", "1. yes 2. no", "-", "•", " ", "\n", "a", "thanks", "hello ji", "call me", "9876543210", "me@x.com", "₹", "10%", "ten", "5 pages", "pages:", ",Home", "by", "by Friday", "15/2/2027", "15.2.27",
  "tomorrow", "asap", "maybe", "later", "not", "not sure", "same", "same budget", "20k-25k", "free", "website", "blog", "no login", "login nahi", "cash", "photos", "my sister", "me", "you decide", "jaisa aapko theek lage", "sab kuch", "Diwali se pehle", "अच्छा", "हाँ", "नहीं", "வணக்கம்", "\"quoted\"", "“quoted”",
  "(maybe)", "[unclear]", "<b>hi</b>", "null", "NaN", "-1", "a".repeat(300), "word ".repeat(300), "1\n2\n3\n4\n5", "yes, but", "aur", ",,,", "Hi,\n\nok\n\nThanks", "Rahul: ok", "[10:02 am] Rahul: ok", "Remove", "remove everything", "stop", "home about contact", "Not needed", "Abhi nahi"];
const start = (text: string) => newDraft(text, review(text, null)), agreed = (d: Draft): Draft => ({ ...d, agreed: { on: "31 December 2026", text: agreedText(d) } });

describe("odd little messages", () => {
  it("can be the first message", () => {
    for (const m of ODD) {
      const d = start(m), o = readOffer(offerUrl("https://x.in", makePact(d), { name: "", phone: "" }).split("/agree")[1]);
      expect([briefText(d), checklistText(d.items), confirmText(d), questionsText(d.asks, "chat")].every((t) => typeof t === "string"), m).toBe(true);
      if (d.asks.length) makeLink(d);
      if (o) expect(copyOf(o, "Asha", "1 January 2027"), m).toContain("Asha");
    }
  });
  it.each(EXAMPLES.map((x) => [x.name, x.text]))("can answer the questions for %s, and come after the yes", (_, text) => {
    const d = start(text);
    for (const m of ODD) {
      expect(briefText(applyReply(d, m, null)), m).toContain(text.slice(0, 20));
      const l = checkLater(agreed(d), m, null);
      expect(laterReply(l, "en").length + laterReply(l, "hi").length, m).toBeGreaterThan(20);
      makeExtra(agreed(d), l, { price: "₹1", date: "" });
    }
  });
});
