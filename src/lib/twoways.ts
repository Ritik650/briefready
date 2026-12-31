import type { Way } from "./options";
import type { Lang } from "./questions";
import type { Decision, Point } from "./types";

/*
 * Clear words can still be two different jobs. "Book a class online" is a small form for one client, and a calendar with free
 * times for the next. The words are confirmed, and that stays so. The app only says that there are two ways to build them, and
 * offers the question. It never picks one.
 */
interface Kind {
  id: string; field: Decision; way: Way; /** The words that have two readings. */ says: RegExp;
  /** The client has said which one, somewhere in the conversation. */ settled: RegExp;
  en: string; hi: string; /** The small job and the big one. */ jobs: [string, string];
  /** A question that asks for the same thing already. */ covered?: string;
}
const KINDS: Kind[] = [
  { id: "two-order", field: "functions", way: "pay", covered: "q-payments", says: /\b(?:order|buy|purchase|shop)(?:s|ing)?\b(?!\s+(?:status|history|tracking|number|details))/i, settled: /\b(?:pay|payments?|cart|checkout|upi|razorpay|stripe|cod|gateway|whats ?app|enquir\w+|inquir\w+|forms?)\b/i,
    en: "Should customers pay online, or when they receive or collect the order?", hi: "Customer online payment karen, ya order milne par?", jobs: ["an order that reaches you as a message", "a shop with a cart and payment"] },
  { id: "two-book", field: "functions", way: "book", says: /\b(?:book(?:ing)?s?|reserv(?:e|ations?)|appointments?)\b(?!\s*(?:store|shop|club|cover|keeping))/i, settled: /\b(?:calendars?|slots?|availab\w+|confirm\w*|requests?|whats ?app|calendly|free times?|approv\w+|enquir\w+|inquir\w+)\b/i,
    en: "Is a booking fixed at once, or do you confirm it first?", hi: "Booking turant pakki ho jaye, ya aap pehle confirm karenge?", jobs: ["a form that sends you a request", "a calendar with your free times"] },
  { id: "two-pay", field: "payments", way: "upi", says: /\bpay\w*\b[^.!?\n]{0,30}\bonline\b|\bonline (?:pay\w*|fees?)\b|\bpay\w*\b[^.!?\n]{0,20}\b(?:on|through|via|in) the (?:site|website|app)\b/i, settled: /\b(?:upi|qr|razorpay|stripe|paypal|paytm|phonepe|gpay|google pay|cards?|gateway|payment links?|cash|cod|checkout)\b/i,
    en: "Is a UPI link or a QR code enough, or should people pay inside the site or app?", hi: "UPI link ya QR code kaafi hai, ya log site ya app ke andar pay karen?", jobs: ["a UPI link or a QR code", "a checkout with a payment company"] },
  { id: "two-chat", field: "functions", way: "talk", says: /\b(?:live|online|in-?app) chat\b|\bchat (?:with (?:us|me|our|the|a)|support|features?|options?|system|window|box)\b|\bchat kar/i, settled: /\b(?:whats ?app|messenger|telegram|chat ?bots?|bots?|gpt|ai|intercom|tawk\w*|instagram)\b/i,
    en: "Is a WhatsApp button enough, or should the chat be inside the site or app?", hi: "WhatsApp button kaafi hai, ya chat site ya app ke andar ho?", jobs: ["a WhatsApp button", "a chat inside the site that somebody has to answer"] },
  { id: "two-track", field: "functions", way: "track", says: /\btrack(?:ing)?\b(?=[^.!?\n]{0,30}\b(?:orders?|parcels?|shipments?|deliver\w+|status)\b)|\b(?:order|parcel|shipment|delivery)s?(?:'s?)? (?:tracking|status)\b/i, settled: /\b(?:live|real[- ]?time|map|gps|sms|whats ?app|by e-?mail)\b/i,
    en: "Is a message about the order enough, or should they see the status on the site at any time?", hi: "Order ka message kaafi hai, ya wo status site par kabhi bhi dekh saken?", jobs: ["a message when the order moves", "a status page that somebody keeps up to date"] },
];
export interface TwoWays { id: string; field: Decision; way: Way; /** The point that has two readings. */ point: string; quote: string; text: string; jobs: [string, string]; /** The question that already asks for it, if there is one. */ covered?: string }

/** The confirmed wishes that are two different jobs. At most two, because a long list of worries helps nobody. */
export function twoWays(points: Point[], words: string, lang: Lang = "en"): TwoWays[] {
  const wanted = points.filter((p) => p.label === "confirmed" && !p.excluded && !p.asked), asked = new Set(points.map((p) => p.asked));
  // "We already have the booking site", "turn visitors into bookings": nothing to build.
  const there = /\b(?:already|existing|convert\w*|increase|more|turn)\b/i;
  return KINDS.flatMap((k): TwoWays[] => {
    if ([k.en, k.hi].some((q) => [...asked].some((a) => a?.endsWith(q))) || k.settled.test(words)) return [];
    const p = wanted.find((p) => (p.field === "functions" || p.field === "payments") && p.quotes.some((q) => k.says.test(q) && !there.test(q))), quote = p?.quotes.find((q) => k.says.test(q));
    if (!p || !quote) return [];
    // The question for payment is only there while nobody has said how people pay.
    if (k.covered && !points.some((x) => `q-${x.field}` === k.covered && x.label !== "confirmed")) return [];
    const short = quote.length > 90 ? `${quote.slice(0, 87).replace(/\s+\S*$/, "")}…` : quote;
    return [{ id: k.id, field: k.field, way: k.way, point: p.id, quote, jobs: k.jobs, covered: k.covered, text: `${lang === "hi" ? `Aapne “${short}” ${p.heard ? "kaha" : "likha"} hai. ` : `You ${p.heard ? "said" : "wrote"} “${short}”. `}${lang === "hi" ? k.hi : k.en}` }];
  }).slice(0, 2);
}
