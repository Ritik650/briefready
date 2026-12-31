import type { Item } from "./brief";
import { gloss } from "./hindi";
import type { Lang } from "./questions";

/*
 * Most of the real requests we read do not say when the work counts as finished. So every point can carry its own small test:
 * "Order cakes online. Done when: a test order arrives." The tests come from this list and not from the AI. Nothing is filled in
 * before the person asks for it, they can change every word, and where we know no good test the box stays empty.
 */
const TESTS: [when: RegExp, en: string, hi: string][] = [
  // The first one that fits counts, so the narrow ones come first: "order tracking" is about the status, not about the order.
  [/\b(?:orders?|parcels?|shipments?|delivery) (?:status|track(?:ing)?)\b|\btrack(?:ing)?\b.{0,20}\b(?:orders?|parcels?|shipments?|delivery)\b/i, "a test order shows its status", "test order ka status dikhe"],
  [/\bcontact(?: us| me)? page$/i, "every number and address is right", "har number aur address sahi ho"],
  [/(?<!\bin )\border(?:s|ing)?\b|\bbuy(?:ing)?\b|\bpurchas\w+|\bsell(?:ing)?\b|\bcart\b|\bcheckout\b|\be-?commerce\b|\bonline (?:shop|store)\b/i, "a test order arrives", "ek test order pahunch jaye"],
  [/\bbook(?:ing)?\b(?! ?(?:store|shop|club|list|cover))|\bbookings\b|\bappointments?\b|\breserv\w+/i, "a test booking arrives", "ek test booking pahunch jaye"],
  [/\bpay(?:ments?)?\b|\bupi\b|\brazorpay\b|\bstripe\b|\bpaypal\b|\bpaytm\b|\bphonepe\b|\bg ?pay\b|\bdonat\w+/i, "a small test payment arrives", "ek chhota test payment pahunch jaye"],
  [/\badmin (?:panel|area|page|dashboard|login)\b|\bcms\b|\bcontent management\b|\b(?:edit|update|change|manage)\b.{0,40}\b(?:myself|ourselves|themselves)\b/i, "a text can be changed without help", "text bina madad ke badla ja sake"],
  [/\blog ?in\b|\bsign ?(?:up|in)\b|\baccounts?\b|\bregist(?:er|ration)\b/i, "a new person can sign up, and log in again", "naya user sign up karke dobara login kar sake"],
  [/\bcall(?: now| us)? button\b|\b(?:click|tap) to call\b|\bphone button\b/i, "one tap starts the call", "ek tap se call lag jaye"],
  [/\bforms?\b|\benquir\w+|\binquir\w+|\bfeedback\b|\bcallbacks?\b/i, "a test message arrives", "ek test message pahunch jaye"],
  [/\bwhats ?app\b|\bchat(?! ?(?:gpt|bot|to|about))\b|\bmessenger\b|\btelegram\b/i, "one tap opens the right chat", "ek tap se sahi chat khul jaye"],
  [/\bmaps?\b|\bdirections?\b|\blocation\b/i, "the pin stands on the right place", "pin sahi jagah par ho"],
  [/(?<!\bto )\breviews\b|\breview (?:page|section|widget)\b|\btestimonials?\b|\bratings?\b/i, "real reviews are shown", "asli reviews dikhen"],
  [/\bblogs?\b|\bnews(?! ?letter)\b|\barticles?\b/i, "a new post can be added without help", "naya post bina madad ke joda ja sake"],
  [/(?<!\bin )\bsearch\b(?! (?:engines?|circle|console|of))|\bfilters?\b/i, "a search finds the right thing", "search se sahi cheez mile"],
  [/\bnews ?letters?\b|\bmailing list\b/i, "a test email address is on the list", "ek test email list me aa jaye"],
  [/\bnotifications?\b|\breminders?\b|\balerts?\b|\bsms\b|\botp\b/i, "a test message reaches a phone", "test message phone par aa jaye"],
  [/\blanguages?\b|\bbilingual\b|\bmulti-?lingual\b|\bhindi (?:and|or|&) english\b|\benglish (?:and|or|&) \w+\b/i, "every page can be read in each language", "har page har bhasha me padha ja sake"],
  [/\binstagram\b|\bfacebook\b|\blinkedin\b|\byoutube\b|\bsocial (?:media|links?|icons?)\b/i, "every link opens the right account", "har link sahi account khole"],
  [/\bvideos?\b|\breels?\b/i, "it plays on a phone, with sound", "phone par sound ke saath chale"],
  [/\bdownloads?\b|\bbrochures?\b|\bpdfs?\b/i, "the file opens on a phone", "file phone par khul jaye"],
  [/\bgallery\b|\bphotos?\b|\bpictures?\b|\bimages?\b|\bportfolio\b/i, "the real photos open on a phone", "asli photos phone par khulen"],
  [/\bmenu\b|\bpric(?:e|es|ing)\b|\bfees?\b|\bcatalog(?:ue)?\b|\bproducts?\b|\bpackages\b/i, "every name and price is right", "har naam aur price sahi ho"],
  [/\blogos?\b|\bbanners?\b|\bposters?\b|\bflyers?\b|\bbusiness cards?\b|\bsource files?\b|\bfigma\b/i, "every agreed file opens", "har tay ki hui file khule"],
  [/\bresponsive\b|\bmobile[- ]?(?:friendly|first|version|view)\b/i, "every page reads well on a phone", "har page phone par theek se padha jaye"],
  [/^\d+ (?:pages?|screens?)$/i, "each one opens on a phone with the real text", "har ek phone par asli text ke saath khule"],
  [/ page$/i, "it opens on a phone with the real text", "phone par asli text ke saath khule"],
];
const say = (t: (typeof TESTS)[number], lang: Lang) => t[lang === "hi" ? 2 : 1];

/** The test for one deliverable, or nothing when we know none. An upload can be anything, so it gets none. */
export function testFor(text: string, lang: Lang = "en"): string {
  const words = text.replace(/\s+/g, " ").trim(), both = [words, gloss(words).out];
  if (!words || /\bupload/i.test(words)) return "";
  const found = TESTS.find(([when]) => both.some((x) => when.test(x)));
  return found ? say(found, lang) : "";
}
const canCarry = (i: Item) => i.from !== "open" && !!i.text.trim();
/** One press fills the empty boxes. What the person wrote stays, and what is not agreed yet gets no test. */
export const withTests = (items: Item[], lang: Lang): Item[] => items.map((i) => (canCarry(i) && !i.test?.trim() ? { ...i, test: testFor(i.text, lang) } : i));
/** The points that could get a test from this list, and have none. */
export const untested = (items: Item[], lang: Lang): Item[] => items.filter((i) => canCarry(i) && !i.test?.trim() && testFor(i.text, lang));
/** The same test in the other language. Words that a person wrote stay as they are. */
export function testIn(test: string | undefined, lang: Lang): string | undefined {
  const found = test && TESTS.find((t) => t[1] === test || t[2] === test);
  return found ? say(found, lang) : test;
}
/** For the language table and its test. */
export const ALL_TESTS = TESTS.map(([, en, hi]) => [en, hi] as const);
