import { describe, expect, it } from "vitest";
import { answerPoint } from "@/lib/answers";
import { readChat } from "@/lib/chat";
import { reviewChat } from "@/lib/reply";
import { review } from "@/lib/review";
import type { Decision, Field } from "@/lib/types";

const QUESTIONS = Object.fromEntries(review("Build a website", null).questions.map((q) => [q.field, q.text])) as Record<Field, string>;
const SHOP = "Should customers pay online, or when they receive or collect the order?";
const says = (field: Field, answer: string, text = QUESTIONS[field]) => {
  const r = answerPoint({ field, text }, answer, { start: 0, end: answer.length }, "site");
  return !r ? "open" : r.excluded ? "no" : r.label === "confirmed" ? "yes" : "open";
};

/** Short answers to our own questions. "yes" settles the question, "open" must never become Confirmed. */
const ANSWERS: [Decision, "yes" | "open" | "no", string[], string?][] = [
  ["pages", "yes", ["Home, About, Contact", "home about services contact", "5", "just one page", "max 5", "Home page, product page", "Home, Collection, About aur Contact", "home, menu, gallery, contact us", "only home and contact", "4 pages", "ek hi page", "Home\nMenu\nContact"]],
  ["pages", "open", ["not sure", "you decide", "all", "same as before", "yes", "as discussed", "the usual ones", "3-4", "will tell later", "baad me batata hu", "aap decide karo", "ok", "jo aapko theek lage", "what do others have?", "as many as needed", "pata nahi"]],
  ["functions", "yes", ["Contact us and book a table", "just contact", "contact and booking", "book", "order online and pay by UPI", "see our work", "inquiry form", "sirf contact", "order kar sake aur review de sake", "They should be able to book a visit", "book appointments, see fees", "buy cakes"]],
  ["functions", "open", ["everything", "like amazon", "you know better", "yes", "nothing special", "all normal things", "you suggest", "kuch bhi", "dekhte hai", "what is possible?", "not decided", "normal"]],
  ["content", "yes", ["I will send both next week", "me", "you", "My sister", "main bhej dunga", "aap hi kar lena", "we will provide", "you write the text, I will send photos", "hum denge", "my designer", "I have everything", "text and photos from my side"]],
  ["content", "open", ["on monday", "dont know yet", "we'll see", "yes", "ok", "photos yes text no", "not yet", "abhi nahi hai", "who usually does it?", "will discuss"]],
  ["deadline", "yes", ["10 Feb", "10th february 2027", "by 10 feb", "in 2 weeks", "10 feb tak", "2 hafte me", "before 15 March"]],
  ["deadline", "open", ["next week", "asap", "before holi", "no rush", "anytime", "Friday", "10 Feb or 15 Feb", "soon", "jaldi", "whenever you can", "when can you do it?", "not fixed", "depends on you", "yes", "10 feb maybe", "jab ho jaye"]],
  ["done", "yes", ["me", "me and my partner", "My manager Rakesh", "I will check it", "main khud", "my boss", "I approve when the form sends email"]],
  ["done", "open", ["when I am happy", "yes", "ok", "when it looks good", "we'll see", "dont know", "what do you mean?"]],
  ["payments", "no", ["no", "nahi", "not needed", "no payment", "no online payment", "nope", "koi zarurat nahi"]],
  ["payments", "open", ["yes", "ok", "not sure", "maybe", "pata nahi", "shayad", "how does that work?"]],
  ["payments", "yes", ["online", "both", "cash only", "COD", "upi", "cash on delivery", "at the counter", "online payment", "dono", "UPI aur cash"], SHOP],
  ["payments", "open", ["as you like", "you decide", "yes", "depends"], SHOP],
  ["budget", "yes", ["20k", "20-25k", "20000", "under 30k", "1 lakh max", "Rs 15,000", "20 hazar", "around 20k", "30k se zyada nahi"]],
  ["budget", "open", ["not much", "you tell", "depends", "what do you charge?", "no budget", "low", "aap batao", "kam hai", "yes", "20k or 30k", "will discuss", "normal"]],
  ["hosting", "yes", ["yes", "no", "only domain", "domain yes hosting no", "mybakery.in", "godaddy", "hostinger", "haan domain hai", "nahi hai", "we have both", "I bought a domain", "no, please arrange it"]],
  ["hosting", "open", ["what is that?", "i dont know", "not sure", "pata nahi", "maybe", "will check"]],
  ["audience", "yes", ["students", "my customers", "local people", "people in pune", "young girls 18-25", "bachhe", "parents and students", "shop owners", "housewives"]],
  ["audience", "open", ["everyone", "all", "anyone", "sab log", "not sure", "yes", "general public", "who do you think?"]],
  ["platform", "yes", ["WordPress", "you choose", "any", "no", "Shopify", "koi bhi", "aap dekh lo", "anything is fine", "wordpress only"]],
  ["platform", "open", ["yes", "same as old site", "not sure", "which is better?", "pata nahi", "whatever is cheap"]],
  ["look", "yes", ["blue and white", "red", "logo attached", "I will send logo", "red and gold, traditional", "we have a logo", "neela aur safed"]],
  ["look", "open", ["yes", "no", "like apple.com", "simple", "minimal", "professional", "you decide", "something nice", "ok", "kuch bhi"]],
  ["aftercare", "yes", ["me", "you", "you, monthly", "my staff", "main khud", "we will do it ourselves", "our team"]],
  ["aftercare", "open", ["we will see", "not decided", "yes", "will discuss later", "dekhte hai", "how much does it cost?"]],
];
describe("short answers to our questions", () => {
  for (const [field, want, list, question] of ANSWERS) it.each(list)(`${field}: “%s” is ${want}`, (a) => expect(says(field, a, question)).toBe(want));
});

const chat = (...lines: string[]) => { const t = ["Client: need a website for my shop", ...lines].join("\n"); return reviewChat(t, readChat(t)!, "Client", null).points.filter((p) => p.label !== "missing" && p.field !== "project"); };
const short = (...lines: string[]) => chat(...lines).map((p) => `${p.excluded ? "no" : p.label} ${p.title}: ${p.quotes.join(" + ")}`);

describe("a yes in a chat", () => {
  const agreed = (a: string) => chat("Me: Live by 10 Feb 2027, ok?", `Client: ${a}`).some((p) => p.agreed && p.label === "confirmed");
  it.each(["yes", "haan", "ok", "done", "👍", "theek hai", "perfect", "yes please", "ji", "sahi hai", "ok sir", "yes.", "Yes!", "haan ji", "ok done", "yes sure", "yes that's fine", "bilkul", "yup", "ok fine", "Yes 👍", "yes thank you", "chalega", "ok good", "हाँ", "ठीक है", "ok bro", "haan theek hai", "sounds good", "works for me", "no problem"])("“%s” is a yes", (a) => expect(agreed(a)).toBe(true));
  it.each(["ok let me think", "ok will tell", "hmm", "yes?", "ok?", "not sure", "ok wait", "ok how much?", "thanks", "seen", "haan bolo", "okay will check", "ok but not sure", "yes but 15 Feb is better", "no", "nahi", "let me check", "haan dekhte hai", "yes, let me ask my wife", "ok 15 Feb better hai", "maybe", "shayad", "can we do 5 Feb?", "ok but earlier please", "what?", "yes maybe", "ok I will think", "haan shayad", "call me", "ok tell me the price first"])("“%s” is not a yes", (a) => expect(agreed(a)).toBe(false));
});

describe("tricky moments in a chat", () => {
  it.each<[string, string[], string[]]>([
    ["a yes goes to the last question only", ["Me: Live by 10 Feb ok?", "Me: Also can you send the logo?", "Client: yes"], ["confirmed Look and feel: can you send the logo + yes"]],
    ["two offers and an ok", ["Me: I can do 5 pages for 20k or 8 pages for 30k", "Client: ok"], ["unclear Pages: 5 pages + ok", "unclear Budget: 20k + ok"]],
    ["yes to leaving something out", ["Me: Should I skip the blog?", "Client: yes"], ["no Not needed: Should I skip the blog + yes"]],
    ["no to leaving something out", ["Me: Should I skip the blog?", "Client: no"], []],
    ["what the client has is not what they want", ["Me: Do you have domain?", "Client: no"], ["confirmed Domain and hosting: no"]],
    ["the client changes their mind", ["Client: sorry no login", "Me: ok", "Client: actually login chahiye"], ["confirmed Payments and logins: actually login chahiye"]],
    ["a no with the real answer behind it", ["Me: Online payment chahiye?", "Client: nahi cash only"], ["confirmed Payments and logins: nahi cash only"]],
    ["a yes with a detail", ["Me: Customers will book online?", "Client: yes with date and time. no payment"], ["confirmed Must do: Customers will book online + yes with date and time", "no Not needed: no payment"]],
    ["a yes with a different number", ["Me: 6 pages ok?", "Client: yes with 8 pages"], ["confirmed Pages: 8 pages"]],
    ["who sends what", ["Me: Who will send photos?", "Client: you"], ["confirmed Images: you"]],
  ])("%s", (_, lines, want) => expect(short(...lines)).toEqual(want));
});
