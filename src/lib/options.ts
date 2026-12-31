import type { Lang } from "./questions";

/** What kind of answer a question wants. */
export type Way =
  | "project" | "pages" | "screens" | "deliver" | "count" | "onepage" | "do" | "shop" | "else" | "now"
  | "writer" | "photos" | "both" | "indesign" | "date" | "match" | "final" | "pay" | "paylogin"
  | "like" | "examples" | "brand" | "who" | "phones" | "platform" | "budget" | "setup" | "hosting" | "update"
  | "which" | "suggest" | "text" | "style" | "book" | "upi" | "talk" | "track";

/** What a tap means. "with" is a yes to the client's earlier words, so both are shown together. "full" ends a list that said "etc". `open` says why it is not settled. */
export type Means = "yes" | "with" | "later" | "no" | "full" | { open: string };
export interface Option { text: string; means: Means }
export interface Choice { options: Option[]; many: boolean; date: boolean; hint: string }

type Row = [en: string, hi: string, means?: Means];
const YOU_DECIDE: Means = { open: "The client leaves this to you, so agree on it first" };
const same = (...names: string[]): Row[] => names.map((n) => [n, n]);
const typed = (en: string, hi: string) => ({ rows: [], hint: [en, hi] as [string, string] });

/**
 * The ready answers. A link carries only the numbers of the answers that were tapped,
 * so a new answer goes at the end of its list and an old one is never moved.
 */
const TABLE: Record<Way, { rows: Row[]; many?: boolean; date?: boolean; hint?: [string, string] }> = {
  project: { rows: [["A website", "Website"], ["An app", "App"], ["An online store", "Online store"]], hint: ["For example: a website for my bakery", "Jaise: meri bakery ke liye website"] },
  pages: { many: true, rows: same("Home", "About us", "Services", "Products", "Menu", "Gallery", "Pricing", "Booking", "Blog", "Contact"), hint: ["Other pages", "Koi aur page"] },
  screens: { many: true, rows: same("Home", "Sign up", "Search", "Profile", "Orders", "Chat", "Notifications", "Settings"), hint: ["Other screens", "Koi aur screen"] },
  deliver: typed("For example: 1 logo, PNG and PDF", "Jaise: 1 logo, PNG aur PDF"),
  count: { rows: [] },
  onepage: { rows: [["One page", "Ek hi page"], ["Several pages", "Kai pages", { open: "Does not say which pages" }]] },
  do: { many: true, rows: [["Contact us", "Contact karna"], ["Book an appointment", "Booking karna"], ["Order online", "Online order karna"], ["Chat on WhatsApp", "WhatsApp par chat karna"], ["See prices", "Prices dekhna"], ["See photos of our work", "Kaam ke photos dekhna"], ["Read reviews", "Reviews padhna"]], hint: ["Something else they can do", "Aur kuch"] },
  shop: { many: true, rows: [["Track an order", "Order track karna"], ["Leave a review", "Review dena"], ["Save a wish list", "Wish list banana"], ["Chat on WhatsApp", "WhatsApp par chat karna"]], hint: ["Something else they can do", "Aur kuch"] },
  else: { rows: [["Nothing else", "Aur kuch nahi", "full"]], hint: ["What else?", "Aur kya?"] },
  now: { rows: [["Now", "Abhi chahiye", "with"], ["Later", "Baad me", "later"], ["Not needed", "Nahi chahiye", "no"]] },
  writer: { rows: [["I will write it", "Hum likhenge"], ["Please write it for me", "Aap likh dijiye"]], hint: ["Someone else? For example: my sister", "Koi aur? Jaise: meri behen"] },
  photos: { rows: [["I will send them", "Hum bhejenge"], ["Please use stock photos", "Stock photos use kar lijiye"], ["Please arrange a photographer", "Photographer aap arrange kijiye"]], hint: ["Someone else? For example: my sister", "Koi aur? Jaise: meri behen"] },
  both: { rows: [["I will send the text and the photos", "Text aur photos hum bhejenge"], ["I will send the photos, you write the text", "Photos hum bhejenge, text aap likh dijiye"], ["I will send the text, you find the photos", "Text hum bhejenge, photos aap dhoondh lijiye"], ["Please arrange both", "Dono aap arrange kijiye"]], hint: ["When will they be ready?", "Kab tak ready honge?"] },
  indesign: { rows: [["They are in the design", "Design me hi hain"], ["I will send them", "Hum alag se bhejenge"]] },
  date: { date: true, rows: [["No fixed date", "Koi fixed date nahi", { open: "The client has no fixed date" }]], hint: ["Or in your own words", "Ya apne shabdon me"] },
  match: { rows: [["It must match exactly, and I give the final yes", "Bilkul usi jaisa, final haan hum karenge"], ["Close is enough, and I give the final yes", "Lagbhag usi jaisa chalega, final haan hum karenge"]] },
  final: { rows: [["I give the final yes", "Final haan hum karenge"], ["My partner and I decide together", "Hum aur partner milkar"]], hint: ["What must be working?", "Kya kya chalna chahiye?"] },
  pay: { rows: [["Pay online", "Online payment"], ["Pay when they receive or collect it", "Order milne par payment"], ["Both ways", "Dono tarah se"], ["They only send the order, and we confirm it", "Sirf order aaye, hum confirm karenge"]] },
  paylogin: { rows: [["No, neither", "Nahi, dono nahi chahiye", "no"], ["Yes, pay online", "Haan, online payment"], ["Yes, log in", "Haan, login"], ["Yes, both", "Haan, dono"]] },
  like: { many: true, rows: [["The layout", "Layout"], ["The colours", "Colours"], ["The way it works", "Kaam karne ka tareeka"]] },
  examples: { rows: [["I will send examples", "Hum examples bhejenge", { open: "The client will send examples" }], ["Please suggest a style", "Aap suggest kijiye", YOU_DECIDE]], hint: ["Paste a link or describe it", "Link paste kijiye ya bataiye"] },
  brand: { many: true, rows: [["We have a logo", "Logo hai"], ["We have brand colours", "Brand colours hain"], ["Please suggest a style", "Aap suggest kijiye", YOU_DECIDE]], hint: ["A site you like, or your colours", "Pasand ki site, ya aapke colours"] },
  who: { many: true, rows: [["Local customers", "Aas paas ke customers"], ["Families", "Families"], ["Students", "Students"], ["Other businesses", "Dusre businesses"], ["Tourists", "Tourists"]], hint: ["Someone else?", "Koi aur?"] },
  phones: { many: true, rows: same("Android", "iPhone", "Web") },
  platform: { rows: [["You choose", "Aap chun lijiye"], ...same("WordPress", "Shopify", "Wix")], hint: ["Another one", "Koi aur"] },
  budget: { rows: [["Please suggest a price", "Aap price suggest kijiye", { open: "The client asks you for a price" }]], hint: ["For example: ₹25,000", "Jaise: ₹25,000"] },
  setup: { rows: [["Domain and hosting", "Domain aur hosting dono"], ["Only the domain name", "Sirf domain name"], ["Nothing yet", "Abhi kuch nahi"]] },
  hosting: { rows: [["Yes, both", "Haan, dono hain"], ["Only the domain name", "Sirf domain name"], ["No, neither", "Nahi, dono nahi hain"]] },
  update: { rows: [["We will update it", "Hum karenge"], ["Please update it for us", "Aap kijiye"]], hint: ["Someone else?", "Koi aur?"] },
  which: { rows: [], hint: ["Something else", "Kuch aur"] },
  suggest: { rows: [["Yes, please suggest", "Haan, suggest kijiye", { open: "The client waits for your suggestion" }]], hint: ["Or tell us what you want", "Ya bataiye aapko kya chahiye"] },
  text: { rows: [] },
  // "Modern" is a different picture in every head. So the client's page draws these, and the client points at one.
  style: { rows: [
    ["Light and open, with one big photo", "Safed aur khula, ek badi photo ke saath"], ["Dark, with strong colours", "Dark, gehre rangon ke saath"], ["Colourful and playful", "Rang-biranga aur mazedaar"],
    ["Elegant, with classic letters", "Elegant, classic akshar ke saath"], ["Many products with prices", "Bahut saare products, price ke saath"], ["Plain, mostly text", "Seedha-saadha, zyada text"],
    ["I will send examples", "Hum examples bhejenge", { open: "The client will send examples" }], ["Please suggest a style", "Aap suggest kijiye", YOU_DECIDE],
  ], hint: ["Or paste a link you like", "Ya pasand ki site ka link"] },
  // Clear words that are two different jobs: the small one first.
  book: { rows: [["They send a request, and we confirm it", "Wo request bheje, hum confirm karenge"], ["Fixed at once, from our free times", "Turant pakki, hamare khaali time me se"]] },
  upi: { rows: [["A UPI link or QR code is enough", "UPI link ya QR code kaafi hai"], ["They pay inside the site or app", "Site ya app ke andar payment ho"]] },
  talk: { rows: [["A WhatsApp button is enough", "WhatsApp button kaafi hai"], ["A chat inside the site or app", "Chat site ya app ke andar ho"]] },
  track: { rows: [["A message about the order is enough", "Order ka message kaafi hai"], ["They can see the status at any time", "Status kabhi bhi dekh saken"]] },
};
/** How many of the first answers have a picture. */
export const PICTURED: Partial<Record<Way, number>> = { style: 6 };

/** In a link, a kind is its place in the table. So a new kind goes at the end as well. */
export const WAYS = Object.keys(TABLE) as Way[];

const quoted = (text: string) => [...text.matchAll(/“([^”]+)”/g)].map((m) => m[1]);
/** "You wrote “10 February” and “1 February”. Which one is right?" offers those two. */
function fromQuestion(way: Way, text: string): string[] {
  if (way === "count") return [...new Set(text.replace(/“[^”]*”/g, "").match(/\d+/g) ?? [])].map((n) => `${n} pages`);
  if (way !== "which") return [];
  const said = quoted(text), parts = said.length === 1 ? said[0].split(/\s+(?:or|ya)\s+|\s*\/\s*/i) : said;
  return parts.length > 1 ? parts.map((x) => x.trim()).filter(Boolean) : [];
}

export function choices({ way, text, more = [] }: { way: Way; text: string; more?: string[] }, lang: Lang): Choice {
  const { rows, many = false, date = false, hint } = TABLE[way] ?? TABLE.text, hi = lang === "hi";
  const own = [...more, ...fromQuestion(way, text)].map((x): Option => ({ text: x, means: "yes" }));
  const list = way === "which" && /\buse\b|use karun/.test(text) ? [...own, { text: hi ? "Aap chun lijiye" : "You choose", means: "yes" as const }] : own;
  return {
    many, date, options: [...list, ...rows.map(([en, h, means = "yes"]): Option => ({ text: hi ? h : en, means }))],
    hint: hint?.[hi ? 1 : 0] ?? (rows.length + list.length ? (hi ? "Ya apna jawab likhiye" : "Or write your answer") : hi ? "Aapka jawab" : "Your answer"),
  };
}
