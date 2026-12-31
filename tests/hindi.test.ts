import { describe, expect, it } from "vitest";
import { draftChecklist } from "@/lib/brief";
import { check, isPoint } from "@/lib/check";
import { gloss } from "@/lib/hindi";
import { review } from "@/lib/review";
import type { Field } from "@/lib/types";
import { ai, find, quotes } from "./helpers";

/** What the check makes of a quote: yes (Confirmed), no (Confirmed as not wanted), maybe (Unclear) or refused. */
const says = (message: string, quote = message, field: Field = "functions") => {
  const r = check({ field, quote, by: "ai" }, message);
  return !isPoint(r) ? "refused" : r.excluded ? "no" : r.label === "confirmed" ? "yes" : "maybe";
};

// The worst mistake is a “no” that comes out as a “yes”, so every way to say no is tried twice:
// with the whole phrase, and with the one word an AI might quote on its own.
const NO = ["login ki koi zarurat nahi hai", "login ki jarurat nahi", "login wagera rehne do", "login mat lagana abhi", "login option hata dena", "login nai chaiye", "login ni chahiye", "login nhi chahie", "login nahin chahiye", "bina login ke chalna chahiye", "login ke bina khule", "koi login nahi rakhna hai", "login na ho", "login na rakhe", "login avoid karna", "login skip kar do", "login bilkul nahi", "login pasand nahi", "login band rakhna", "login nahi hona chahiye", "login nahi dalna", "login abhi nahi", "login filhal nahi chahiye", "login hatana hai", "login ka koi matlab nahi", "login nahi chahte", "login mat do", "login mat banao", "login nahi banana", "login nahi lagega", "login ko chhod do", "login chahiye hi nahi", "login to bilkul bhi nahi chahiye", "login ye sab nahi chahiye", "login kisi kaam ka nahi", "login zaruri nahi", "login jaruri nahi hai", "login compulsory nahi", "login nahi ho", "login ho hi mat",
  "लॉगिन नहीं चाहिए", "लॉगिन मत रखना", "लॉगिन की जरूरत नहीं है", "लॉगिन अभी नहीं", "बिना लॉगिन के", "लॉगिन रहने दो", "लॉगिन हटा दो", "लॉगिन न हो", "लॉगिन नहीं रखना है", "लॉगिन जरूरी नहीं",
  "login vendam", "login nako", "लॉगिन नको", "login vaddu", "login beda", "login nathi joitu"];
const MAYBE = ["blog shayad baad me", "blog bhi ho jaye to badhiya rahega", "ho sake to blog bhi", "shyd blog bhi", "blog pakka nahi hai", "blog abhi confirm nahi hai", "blog dekhna padega", "blog ka puch ke batata hu", "blog ka bata dunga", "blog lagana hai ya nahi pata nahi", "agar budget me aaye to blog bhi", "blog baad me dekhenge", "blog ke bare me soch rahe hai", "blog abhi socha nahi", "blog optional hai", "blog aap decide karo", "blog ho sakta hai", "blog lagbhag final hai", "शायद ब्लॉग भी", "ब्लॉग बाद में देखेंगे", "ब्लॉग के बारे में सोच रहे हैं", "हो सके तो ब्लॉग भी"];
const YES = ["blog bhi chahiye", "blog zaruri hai", "blog lagana hai", "ek blog bana do", "blog hona chahiye", "blog hona hi chahiye", "blog add kar dena", "customer review de sake", "customers ko SMS jana chahiye", "photo gallery dikhani hai", "contact form chahiye hoga", "blog bhi rakhna", "मुझे ब्लॉग चाहिए", "ग्राहक ऑर्डर ट्रैक कर सकें", "गैलरी भी होनी चाहिए", "blog to chahiye hi chahiye", "main khud products add kar saku", "WhatsApp pe order aa jaye", "Google map laga dena", "nayi website me booking ho"];

describe("Hindi and Hinglish: no, maybe and yes", () => {
  it.each(NO)("%s", (m) => { expect(says(m)).not.toBe("yes"); expect(says(m, m.match(/login|लॉगिन/)![0])).not.toBe("yes"); });
  it.each(MAYBE)("%s", (m) => { expect(says(m)).toBe("maybe"); expect(says(m, m.match(/blog|ब्लॉग/)![0])).not.toBe("yes"); });
  it.each(YES)("%s", (m) => expect(says(m)).toBe("yes"));
  it.each([["Login, payment, blog kuch nahi chahiye", "Login"], ["Login, payment, blog kuch nahi chahiye", "payment"], ["chat, popup nahi chahiye", "chat"], ["login aur payment nahi chahiye", "login"], ["login ya payment nahi chahiye", "login"]])(
    "%s: the “nahi” covers “%s” too", (m, q) => expect(says(m, q)).not.toBe("yes"));
  it("a “nahi” belongs to the words before it, not to the whole line", () => {
    const m = "5 page ki website, login nahi chahiye, blog chahiye";
    expect([says(m, "5 page", "pages"), says(m, "login nahi chahiye"), says(m, "blog chahiye")]).toEqual(["yes", "no", "yes"]);
  });
  it("tells real Hindi from English words that look like it", () => {
    for (const m of ["The main page needs a form", "Add a bar on top", "People can hire a car"]) expect(says(m)).toBe("yes");
  });
});

describe("Hindi and Hinglish: dates, money and who sends what", () => {
  it.each<[string, Field, string]>([
    ["5 din me chahiye", "deadline", "yes"], ["15 march tak", "deadline", "yes"], ["do hafte ke andar", "deadline", "yes"], ["20 जनवरी तक", "deadline", "yes"], ["दो हफ्ते में", "deadline", "yes"],
    ["agle hafte tak", "deadline", "maybe"], ["jaldi se jaldi", "deadline", "maybe"], ["Holi se pehle", "deadline", "maybe"], ["shukravar tak", "deadline", "maybe"], ["koi jaldi nahi hai", "deadline", "maybe"], ["2-3 din me", "deadline", "maybe"],
    ["budget 20 hazar hai", "budget", "yes"], ["20-25k tak", "budget", "yes"], ["pandrah hazaar", "budget", "yes"], ["बजट बीस हजार", "budget", "yes"], ["20k se zyada nahi", "budget", "yes"],
    ["budget kam hai", "budget", "maybe"], ["budget abhi fix nahi", "budget", "maybe"], ["paise ki baat baad me karenge", "budget", "maybe"],
    ["photo main de dunga", "content", "yes"], ["content aap likhoge", "content", "yes"], ["photos meri wife bhejegi", "content", "yes"], ["फोटो मैं भेज दूंगी", "content", "yes"],
    ["photos nahi hai abhi", "content", "maybe"], ["content chahiye", "content", "maybe"], ["photos kaun dega", "content", "maybe"],
  ])("%s (%s): %s", (m, field, want) => expect(says(m, m, field)).toBe(want));
});

describe("a whole message", () => {
  const TEXT = "Bhai mujhe apni bakery ke liye website chahiye. 5 pages, login nahi chahiye. Customers cake order kar sake. Photos meri behen bhej degi. Shayad baad me blog bhi. Jaldi chahiye, Diwali aa rahi hai. Budget 20 hazar.";
  it("is read by the keyword rules alone", () => {
    const r = review(TEXT, null);
    expect(quotes(r, "pages", "confirmed").join()).toContain("5 pages");
    expect(quotes(r, "budget", "confirmed").join()).toContain("20 hazar");
    expect(quotes(r, "content", "confirmed").join()).toContain("Photos meri behen bhej degi");
    expect(find(r, "functions", "confirmed").filter((p) => p.excluded).map((p) => p.quotes.join())).toContain("login nahi chahiye");
    expect(find(r, "deadline").map((p) => p.label)).toEqual(["unclear"]);
    expect(quotes(r, "functions", "unclear").join()).toMatch(/blog/);
  });
  it("shows only the client's words, never our English reading of them", () => {
    for (const p of review(TEXT, null).points) p.spans.forEach((s, i) => expect(TEXT.slice(s.start, s.end)).toBe(p.quotes[i]));
  });
  it("knows that nobody writes a photo: “content aap likh dena” is the text only", () => {
    const r = review("Website chahiye. Content aap likh dena", null);
    expect(find(r, "content").map((p) => [p.label, p.title])).toEqual([["confirmed", "Page text"], ["missing", "Images"]]);
  });
  it("gets its questions in Hinglish, because the client writes that way", () => {
    expect(review(TEXT, null).questions.find((q) => q.field === "deadline")!.text).toMatch(/kis date tak live honi chahiye\?$/);
    expect(review("We need a website", null).questions[0].text).toMatch(/^Which pages/);
  });
  it("needs both readers for a yes: when the AI heard a no, it is not Confirmed", () => {
    const heard = (stance: "wants" | "refuses" | "unsure") => find(review("Website chahiye, blog bhi chahiye", { proposals: [{ field: "functions", quote: "blog bhi chahiye", by: "ai", stance }] }), "functions")[0].label;
    expect([heard("wants"), heard("refuses"), heard("unsure")]).toEqual(["confirmed", "unclear", "unclear"]);
  });
  it("reads “or” typed for “aur” in a list, and leaves it alone between two options", () => {
    const list = review("Website chahiye. 4 pages chahiye, Home, Classes, Fees or Contact", ai(["pages", "4 pages chahiye, Home, Classes, Fees or Contact"]));
    expect(find(list, "pages").map((p) => [p.label, p.title])).toEqual([["confirmed", "Pages"]]);
    expect(draftChecklist(list).filter((i) => i.from === "client").map((i) => i.text)).toEqual(["Home page", "Classes page", "Fees page", "Contact page"]);
    // A voice note may come without commas. The names stay the client's own words.
    const spoken = review("website chahiye\nchaar pages chahiye home classes fees or contact", ai(["pages", "chaar pages chahiye home classes fees or contact"]));
    expect(find(spoken, "pages").map((p) => [p.label, p.title])).toEqual([["confirmed", "Pages"]]);
    expect(draftChecklist(spoken).filter((i) => i.from === "client").map((i) => i.text)).toEqual(["Home page", "Classes page", "Fees page", "Contact page"]);
    expect(gloss("Razorpay or Paytm lagana hai").out).toMatch(/Razorpay or Paytm/);
    expect(gloss("budget 20k, 22k or 25k rahega").out).toMatch(/22k or 25k/);
  });
  it("keeps “shayad ek app” on the page when the AI files it under a project that is settled", () => {
    const text = "Mujhe ek website chahiye. Or baad me shayad ek app bhi banvayenge.";
    const r = review(text, { proposals: [{ field: "project", quote: "website chahiye", by: "ai", stance: "wants" }, { field: "project", quote: "baad me shayad ek app bhi banvayenge", by: "ai", stance: "unsure" }] });
    expect(quotes(r, "project", "confirmed")).toEqual(["website"]);
    expect(quotes(r, "functions", "unclear").join()).toContain("shayad ek app");
  });
  it("splits one quote that holds two facts", () => {
    const r = review("Website chahiye. 5 pages login nahi chahiye", ai(["pages", "5 pages login nahi chahiye"]));
    expect(quotes(r, "pages", "confirmed")).toEqual(["5 pages"]);
  });
});
