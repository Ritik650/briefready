import {
  AFTERCARE, ANY_PLATFORM, AUDIENCE, CLONE, DATE, DELIVER, DONE, DURATION, EVENT, gapIn, GIVEN, HOSTING, IMAGE_PART, LIST_OPEN, LOGIN, LOOK, MONEY,
  ONE_PAGE, PAGE_COUNT, PAGE_FOR, PAGE_NAMES, pageNames, PAY, PLATFORM, QUARTER, RELATIVE, SELF_EDIT, STEP, SUPPLY, TEXT_PART, WEB_PAGE,
} from "./decisions";
import { clauseOf, clauses, overlaps, sentences, slice, tidy } from "./text";
import type { Field, Kind, Proposal, Span } from "./types";
import { COMPARE, HAVE_NOT, NOT_A_NO, NUM, REFUSE, VAGUE } from "./words";

const g = (r: RegExp) => new RegExp(r.source, r.flags.includes("g") ? r.flags : r.flags + "g");
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

const PROJECT: [Kind, RegExp][] = [
  ["app", /\bclone of (?!(?:my|our|the|this|that|an?|another|existing)\b)\w+|\b(?!(?:a|an|the|exact|web ?site|site|page|to|and|or)\b)\w+ clone\b(?! of)|\b(?:(?:mobile|android|ios|iphone|phone|web|flutter|delivery|booking|taxi) )*(?:web ?apps?|mobile apps?|apps?|web application|application|software|saas|portal)\b/i],
  ["site", /\b(?:(?:e-?commerce|online|wordpress|shopify|wix|webflow|squarespace|company|business|portfolio|corporate|personal|one[- ]page|single[- ]page|landing|static|small|new) )*(?:web ?sites?|web-sites?|sites?|web ?pages?|landing pages?|online stores?|online shops?|e-?commerce stores?|shopify stores?)\b/i],
  ["other", /\b(?:logos?|brochures?|flyers?|posters?|banners?|videos?(?! (?:hosting|calls?|chat|player|gallery|uploads?|streaming|testimonials?|section|background|conferenc\w+|lessons?|courses?))|reels?|animations?|presentations?|pitch deck|e-?books?|illustrations?|menu cards?|packaging|(?:business|visiting) cards?|letter ?heads?|stickers?|standees?|invitations?|thumbnails?|articles?|blog posts?|(?:social media|instagram|facebook|linkedin) posts?|(?:social media|digital) (?:management|marketing|handling|campaigns?)|(?:run|manage|handle|grow|look after|post on)(?:ning|ing)? (?:my|our|the) (?:\w+ )?(?:instagram|insta|facebook|linkedin|youtube|twitter|social media)(?: (?:page|account|channel|handle)s?)?|content writing|(?:photo|video) ?editing|photo ?shoot|jingle|t-?shirts?)\b/i],
];
/** What stands there already and stays: "keep the colours and the logo", "use our logo". */
const KEPT = /\b(?:keep(?:ing)?|us(?:e|ing)|same)\s+(?:(?:the|our|my|same|existing|current|old|colou?rs?|fonts?|name|theme|branding|photos?|and|,|&)\s*)*$/i;
const TAIL = /^\s+for\s+(?:(?!\b(?:with|that|which|who|where|and|so|by|asap|quickly|urgently|before|within|under|using|because|it|we|i|need|must|should|to|within|budget|no|not|maybe|also|please|pls|like|deadline)\b|\s[-–—]\s)[^.,;:!?\n()]){2,60}/i;
/** "I need a portfolio": a site, unless it is the freelancer's. */
const SITE_LIKE = /(?<=\b(?:need|want|build|make|create|design|develop|start)(?: me| us)? (?:an? |my |our )?(?:new |simple |online |personal |small )?)(?:portfolio|blog|e-?commerce|web ?shop|web store|online presence)\b(?! (?:page|post|section|writer|of))|\b(?:registration|event|sales|booking|product|coming soon|sign-?up|profile|opt-?in|lead) page\b|\b(?:re-?)?(?:design|do|make|build|creat|develop|updat|improv|chang|refresh|fix)\w*\s+(?:my|our|the) (?:(?:existing|current|old) )?home ?page\b/i;
/** Things people order without saying "app" or "website". */
const TOOL = /\b(?:(?:mobile |online |video |board )?games?(?! (?:night|day|zone|store|shop|studio|room|of))|(?<=\b(?:an?|this|internal|simple|small|online|web|custom) )(?:tool|script|program|software|automation|bot)|dashboards?|crm|erp|chat ?bots?|marketplaces?|plug-?ins?|(?:browser|chrome) extensions?|(?:\w+ )?(?:generator|tracker|converter|calculator)s?|(?:management|booking|appointment|reservation|billing|inventory|attendance|ordering|payroll|ticketing|tracking|scheduling|registration|feedback|leave|queue) (?:system|software|tool|platform)s?)\b/i;

const FUNCTION = /\b(?:order(?:s|ing)?|buy(?:ing)?|sell(?:ing)?|cart|book(?:ing)?s?|appointments?|reservations?|rent(?:als?|ing)?|notice ?boards?|schedul\w+|reserve|forms?|enquir(?:y|ies)|inquir(?:y|ies)|search(?: bar| box)?|filters?|filtering|chat ?bot|live chat|chat|whats ?app|maps?|directions|newsletters?|subscribe|subscriptions?|downloads?|uploads?|reviews?|ratings?|comments?|calendar|rank(?:s|ed|ing)? (?:\w+ ){0,3}?google|\d+\+? (?:\w+ )?(?:products?|items?|properties|categories|rooms?|courses?)|admin(?: panel| dashboard| area)?|(?:restaurant|vendor|seller|driver|rider|delivery(?: boy)?|staff|teacher|student|parent|customer|user|doctor|owner|partner|agent|merchant|manager|employee) (?:panels?|apps?)|dashboard|cms|content management|notifications?|reminders?|sms|track(?:ing)?|analytics|pixel|multi-?lingual|languages?|galler(?:y|ies)|slider|carousel|blog|(?:social media|instagram|facebook|twitter|linkedin|youtube|insta) (?:links?|icons?|feeds?|page|posts)|integrat(?:e|ion|ions|ed)|api|reports?|mobile[- ](?:friendly|responsive|compatible)|responsive|seo|faqs?|pop-?ups?|wishlist|coupons?|discounts?|delivery|shipping|inventory|stock|invoices?|quiz(?:zes)?|games?|calculators?|donat\w+|apply|application forms?|listings?|vote|voting|flashcards?|compare|share|print|scan|qr code|video calls?|google login|verif\w+|complaints?|live class(?:es)?|test series|mock tests?|profiles?|certificates?|barcodes?|scann(?:ing|er)|alerts?|export|import|offline|without (?:the )?internet|attendance|slots?|wallets?|gps|rsvp|(?:membership|pricing|price|subscription) plans?|quizzes|testimonials?|feedback|registration|tickets?|edit (?:the |our |my )?(?:content|pages?|products?)|add (?:the |our |my |new )?(?:products?|posts?|items?|photos?)|phone numbers?|address|contact details|opening hours|timings|price list|show(?:case|ing)? (?:our|my|the) \w+|display(?:ing)? (?:our|my|the) \w+)\b/i;
/** "Employers post jobs", "owners list, guests book": who does what. */
const ROLE_DOES = /^(?:\w{3,}(?:ers|ors|ists|ants|ents|ians|ees)|people|staff|admins?|guests|patients|parents)\s+(?:post|upload|add|book|list|create|track|rate|pay|order|view|see|check|submit|send|share|accept|reject|mark|assign|manage|apply|register|search|buy|sell|chat|call|download|print|edit|update|cancel|reserve)\b/i;
const ABLE = /\b(?:customers?|users?|visitors?|clients?|people|ppl|they|members?|students?|patients?|guests?|parents?|admins?|staff|anyone)\s+(?:should|must|can|could|will|may|need to|want to|to)\b/i;
const WHEN = /\b(?:launch\w*|live|ready|done|finish\w*|complet\w*|deliver\w*|need(?:ed)?|deadline|timeline|time ?frame|duration|turn ?around|within|by|before|in|under|less than|max(?:imum)?|take|takes|till|until|submit\w*|due|estimated|(?:day|week|month)s? project)\b/i;
const NOT_WHEN = /\b(?:remind\w*|notif\w*|alerts?|sms|messages?|cancel\w*)\b[^.!?\n]{0,40}\b(?:hours?|hrs|days?|weeks?) (?:before|in advance|prior|earlier)\b|\b(?:experience|return|refund|trial|warranty|ago|old|(?:hours?|hrs|days?|times?|once|twice) (?:a|per|each|every) (?:day|week|month)|\d+ (?:[\w-]+ ){1,3}(?:a|per|each|every) (?:day|week|month|year)|24\/7|guarantee|open|working hours|support for|free|subscription|(?:every|each)\s+(?:\d+|other|single|two|three|day|week|month)|minutes? (?:long|video))\b/i;
/** What the client does, not what they want: "We sell handmade candles". */
const ABOUT_US = /^(?:we|i)(?:'m| am| are|'re)?\s+(?:currently |already |also |mainly )?(?:sell|selling|make|run|own|offer|a|an|based)\b/i;
export const ATTRIBUTE = /\b(?:mobile[- ](?:friendly|responsive|compatible)|works? (?:well |fine |properly )?on (?:(?:all|any|every|old|cheap|small|my|our|their) )*(?:mobiles?|phones?|devices?|smart ?phones?|tablets?|ipads?|laptops?|computers?|desktops?|screens?)|(?:fully )?responsive|seo(?:[- ](?:friendly|optimi[sz]ed))?|multi-?lingual|bi-?lingual)\b/i;
/** "The menu in English and Hindi": one point, however many languages. */
export const TONGUE = "(?:english|hindi|hinglish|marathi|tamil|telugu|gujarati|bengali|kannada|malayalam|punjabi|odia|urdu|arabic|french|spanish|german|portuguese|chinese|japanese|korean|russian|italian|dutch|latvian|norwegian)";
export const IN_LANGUAGES = new RegExp(`(?:\\b(?:site|website|app|menu|content|pages?|version|text|everything)\\s+(?:(?:should|must|will|to|also) )?(?:be |work |works )?(?:available )?)?\\b(?:in|supports?|supporting|both) (?:both )?${TONGUE}(?:\\s*(?:,|and|&|or|/|\\+)\\s*(?:in )?${TONGUE})*\\b`, "i");
/** "…, RSVP form, Hindi and English": two languages and nothing else between two commas. */
export const LANGUAGES = new RegExp(`(?<=(?:^|[,;•\\n])\\s*)${TONGUE}(?:\\s*(?:,|and|&|/|\\+)\\s*${TONGUE})+(?=(?:\\s+(?:both|versions?|languages?))?(?:\\s+in)?\\s*(?:[,;.!\\n]|$))`, "i");
/** How the freelancer is paid, not how customers pay: "Payment on completion", "can pay around 15-20k". */
export const PAYS_YOU = /\b(?:pay|money)\b[^.!?\n]{0,30}\b(?:i|we) will (?:send|give|pay)\b|^\W*(?:(?:and|but|also|so) )?(?:(?:can|could|will|would|(?:happy|ready|willing|able|prepared) to) )+(?:only |also )?pay\b|\bpay(?:ment)? (?:(?:will be |is )?(?:made |done )?)?(?:(?:on|upon|after) (?:completion|(?:the )?(?:site|website|app|work|project) (?:is )?(?:done|ready|finished|complete\w*|live))|in (?:two|three|\d) (?:parts|instal?lments)|by milestones?)\b|\b\d0 ?% (?:in )?(?:advance|upfront|now|first|before)\b|\b(?:\d0 ?%|half|full|part|advance|balance|remaining) (?:payment |amount )?(?:(?:is |will be )?(?:paid )?(?:in advance|upfront)|(?:on|after|upon) completion|when (?:it(?:'s| is)|the (?:site|website|app|work) is) (?:done|ready|finished|live))\b/i;
const NOT_PAYING = new RegExp(`${PAYS_YOU.source}|\\b(?:i|we)(?:'ll| will| can| am| are)? pay(?:ing)?\\b|\\bpay(?:ment)?s? (?:will be|is|upon|after|terms|on completion|milestones?|company|industry|per hour)\\b|\\bhourly|\\bpayment verified\\b`, "i");
const NOT_A_SITE_FUNCTION = /\b(?:feel free|if you|let me know|hear from you|share with me|ideal candidate|the candidate|responsibilit(?:y|ies)|requirements?:|experience|portfolio of|proven|skills?|proficien\w+|knowledge of|familiar\w*|expertise|years?|(?:the|our) (?:designer|developer)|eye for detail|(?:my|our|your) (?:expectations?|team)|communication|candidate|applicant|cover letter|your (?:proposal|portfolio|rate)|(?:send|share)(?: me| us)? (?:your|an?)(?! (?:\w+ )?(?:quotation|quote|estimate|price)\b)|please (?:include|apply|(?:share|send)(?! (?:me |us )?(?:an?|the|your) (?:\w+ )?(?:quotation|quote|estimate|price)\b))|to apply|job|hire|hiring|freelancer)\b/i;

/** The match plus the words that follow it, up to `max`, starting at the clause when that is close by. */
function near(text: string, c: Span, m: Span, max = 14): Span {
  const lead = words(text.slice(c.start, m.start));
  const start = lead <= 3 ? c.start : m.start;
  let end = m.end;
  while (words(text.slice(start, end)) < max) {
    const next = text.slice(end, c.end).match(/^\s*\S+/);
    if (!next) break;
    end += next[0].length;
  }
  // Cut short: better to stop at a comma than in the middle of a phrase.
  const comma = end < c.end ? text.slice(m.end, end).lastIndexOf(",") : -1;
  if (comma >= 0) return { start, end: m.end + comma };
  // "I want a chatbot on my site that" stops one word earlier.
  const open = end < c.end ? text.slice(m.end, end).match(/(?:\s+(?:that|which|who|where|when|and|or|to|for|with|of|the|an?|on|in|at|by|from|is|are|so|my|our|your|as|if))+$/i)?.[0].length ?? 0 : 0;
  return { start, end: end - open };
}

const PRICE_TAIL = /\s+(?:in|for|within|under|by|before|at|around)\s+(?:about |around |just |only |max )?(?:rs\.?|₹|\$|inr|usd)?\s?\d[\d,.]*\s?(?:k\b|lakhs?|thousand|rs\b|rupees|usd|days?|weeks?|months?)/i;
/** How far a phrase goes before "like here https://…" starts to point somewhere else. */
const upTo = (s: string) => { const i = s.search(/\s+like (?:here|this|that|these)\b/i); return i > 0 ? i : s.length; };

const STOP = "a|an|the|my|our|your|his|her|their|this|that|for|of|to|on|in|with|and|or|is|are|be|i|we|you|build|create|make|design|develop|need|needs|want|get|have|new|own|small|responsive|full|entire|existing|current|good|great|nice|modern|simple|basic|professional|clean|unique|beautiful|stunning|attractive|dynamic|interactive|user-friendly|high-quality|custom|expert|developer|designer|redesign|needed|looking|proper|complete|old|outdated|same|freelance|senior|junior|urgent|quick|fast|cheap|affordable|working|functional|informative|similar|another|separate|static|hi|hello|hey|dear|sir|kindly|please|pls|just|also|some|one|first|digital|top|best|great|quality|high-end|premium|local|mobile|online|web|remote|part-time|full-time|long-term|update|fix|help";
/** "Wedding website" and "habit tracking app" name the business. "Building website" does not. */
const DOING = "building|making|creating|designing|developing|redesigning|needing|looking|wanting|getting|having|starting|launching|updating|fixing|improving|revamping|running|hiring|seeking|requiring|using|doing|working|coding|finding|offering|providing|including|existing|outstanding|amazing|stunning|engaging|appealing|interesting|loading|converting|performing|upcoming|ongoing|missing|following|something|anything|nothing|everything|being|going|trying|thinking|considering|hoping|adding|integrating|optimi[sz]ing|maintaining|setting";
const LEAD = new RegExp(`(?<=(?:^|[.!?\\n]\\s*|\\b(?:a|an|the|my|our|your|his|her|their|need|want|for|make|build|create|new|online|mobile|simple|small) ))(?:(?<![\\w-])(?!(?:${STOP}|${DOING})\\b|\\w+ed\\b)[A-Za-z][\\w&'’-]+\\s){1,2}$`, "i");

/** Does a phrase name something that can be built or made? "Launching a podcast" does not. */
export const names = (said: string) => [...PROJECT.map(([, re]) => re), TOOL, /\b(?:portfolio|blog|e-?commerce|platform|system|tool|design|game|bot|pages?|wordpress|shopify|wix|webflow)\b|p[aá]gina web|sitio web|site (?:web|internet)|web ?seite/i].some((re) => re.test(said));

/** No website, app or logo is named, but the message is clearly about something online. */
export const guessKind = (text: string): Kind => (/\b(?:online|web|internet|wordpress|shopify|wix|webflow|home ?page|domain|hosting|url|newsletters?|subscribe|header|footer|(?:team|about|contact|home) page|banner|navigation)\b/i.test(text) || comparisons(text).length || ABLE.test(text) ? "site" : "other");

const SMALL_JOB = /(?:^|[,;.!?\n]|\band\b|&)\s*(?:please |also |pls )?(?:fix|change|replace|update|remove|delete|move|rename|correct|resize|increase|decrease|swap|hide|align|make the|make our)\b/gi;
export function findProject(text: string): { kind: Kind; at: Span } | null {
  const thoughts = clauses(text), wanted = (m: RegExpMatchArray) => {
    const said = slice(text, clauseOf(text, { start: m.index!, end: m.index! + m[0].length }, thoughts));
    return !REFUSE.test(said.slice(0, -1).replace(NOT_A_NO, "").split(m[0])[0]) && !(/^\W*(?:maybe|perhaps|later|might|also maybe)\b/i.test(said) && text.length > said.length + 10);
  };
  // "Fix the header, make the logo bigger, remove the team page": the logo is one of several small jobs.
  const several = [...text.matchAll(SMALL_JOB)].length > 1;
  const hits = PROJECT.map(([kind, re]) => {
    if (several && kind === "other") return { kind, m: undefined };
    // "A members area with videos" and "users upload photos" name a part, not the job.
    // Neither does "keep the colours and the logo".
    const all = [...text.matchAll(g(re))].filter((m) => { const before = text.slice(Math.max(0, m.index - 60), m.index); return wanted(m) && !(kind === "other" && (/\bwith (?:the |our |my |an? |some )?(?:\w+ )?$|\b(?:with|of|upload|show|watch|see|view|play)\s+(?:the |our |my |some |their )?$/i.test(before) || KEPT.test(before))); });
    // "website for our bakery" says more than "Website" in a title.
    return { kind, m: all.slice(0, 6).find((m) => TAIL.test(text.slice(m.index + m[0].length))) ?? all[0] };
  }).filter((h) => h.m);
  // "A booking system", "a CRM": only when no site or app is named.
  // "Leads should go to our CRM": the CRM is there already.
  const there = (m: RegExpMatchArray) => /\b(?:to|into|with|from|in|on|via|using|of) (?:our|my|the|an?|your) (?:\w+ )?$/i.test(text.slice(Math.max(0, m.index! - 40), m.index));
  const none = !hits.some((h) => h.kind !== "other"), like = none ? [...text.matchAll(g(SITE_LIKE))].filter(wanted)[0] : undefined, tool = like ?? (none ? [...text.matchAll(g(TOOL))].filter((m) => wanted(m) && !there(m))[0] : undefined);
  if (tool && !hits.some((h) => h.m!.index < tool.index)) hits.unshift({ kind: like || /\b(?:no|without|not) (?:an? )?(?:\w+ )?apps?\b/i.test(text) ? "site" : "app", m: tool });
  if (!hits.length) return null;
  // A site or an app wins over a logo or a photo that is only mentioned along the way.
  const main = hits.filter((h) => h.kind !== "other").sort((a, b) => a.m!.index - b.m!.index)[0];
  const other = hits.find((h) => h.kind === "other");
  const pick = other && (!main || (other.m!.index < main.m!.index && /\bfor (?:my|our|the|a)\b[^.!?\n]*$/i.test(text.slice(0, main.m!.index)))) ? other : main ?? other!;
  // "A chatbot for our website": the chatbot is the job.
  const first = pick.kind === "other" ? undefined : [...text.matchAll(g(TOOL))].filter(wanted)[0];
  if (first && first.index < pick.m!.index && /\bfor (?:my|our|the|an?)\b[^.!?\n]*$/i.test(text.slice(first.index, pick.m!.index))) { pick.m = first; pick.kind = "app"; }
  let at = pick.m!.index;
  const end = at + pick.m![0].length;
  // "a logo and 3 banners for my shop": start from the first of them.
  if (pick.kind === "other") for (const m of [...text.matchAll(g(PROJECT[2][1]))].reverse())
    if (m.index < at && /^(?:\s*(?:,|and|&|\+|a|an|the|some|\d+)(?=[\s\d,&+])){1,4}\s*$/i.test(text.slice(m.index + m[0].length, at))) at = m.index;
  // "Invitation video" is one thing.
  const more = text.slice(end).match(pick.kind === "other" ? new RegExp(`^\\s(?:${PROJECT[2][1].source.slice(2, -2)})\\b`, "i") : /^\s(?:migration|redesign|revamp|makeover|audit|upgrade)\b/i)?.[0].length ?? 0;
  const lead = text.slice(0, at).match(LEAD)?.[0] ?? "";
  const start = at - (VAGUE.some((v) => v.test.test(lead)) ? 0 : lead.length);
  const tail = text.slice(end + more).match(TAIL)?.[0].replace(/\sin\s(?![A-Z])[\s\S]*$/, "") ?? "";
  return { kind: pick.kind, at: { start, end: end + more + tail.length } };
}

/** "like Uber", "similar to this site": a name to follow, which never says what to copy. */
export function comparisons(text: string, within: Span = { start: 0, end: text.length }): Span[] {
  return [...slice(text, within).matchAll(g(COMPARE))]
    .filter((m) => !/\b(?:such as|like)\s+(?:home|about)/i.test(m[0]) && !new RegExp(PLATFORM.source, "i").test(m[0]))
    // "Like our printed" needs its last word: "brochure".
    .map((m) => { const start = within.start + m.index, end = start + m[0].replace(/\s+(?:for|with|but|and|or|in|on|to|near|where|that|which|so|is|are|at|from|of|only|also|please|pls|asap)$/i, "").length; return { start, end: end + (/\blike (?:our|my|the|an?) \S+$/i.test(m[0]) ? text.slice(end, within.end).match(/^\s+[a-z]{3,}/i)?.[0].length ?? 0 : 0) }; });
}

/** Words from a list of skills, not from a list of features. */
const NOT_A_FEATURE = /\b(?:web|design\w*|develop\w*|develope?r|cod(?:e|ing)|writ(?:er|ing)|market\w*|manage\w*|skills?|experience\w*|attention|communicat\w*|creativ\w*|html5?|css|javascript|php|figma|photoshop|adobe|illustrator|canva|wordpress|shopify|ui|ux|graphics?|strong|knowledge|understanding|ability|i|we|you|it|is|are|will|should|must)\b/i;
const REDO = /\b(?:re-?)?(?:design|make|creat|draw|updat|refresh|do|moderni[sz]|improv|chang)\w*\b[^.!?\n]*$/i;
/** "Content will be shared by Monday" is when the client sends something, not when the work is due. */
export const sendsOn = (said: string) => SUPPLY.test(said) && (TEXT_PART.test(said) || IMAGE_PART.test(said)) && !/\b(?:needs? (?:it|this|the)|live|launch\w*|ready|deliver\w*|finish\w*|complet\w*|deadline|due|online)\b/i.test(said);

/** Plain keyword rules. They read less well than the AI, but they never fail and never invent. */
export function propose(text: string, known?: Kind): Proposal[] {
  const out: Proposal[] = [];
  const all = clauses(text);
  const count: Partial<Record<Field, number>> = {};
  const add = (field: Field, at: Span) => {
    const s = tidy(text, at), said = slice(text, s).toLowerCase();
    if (out.some((p) => p.field === field && p.quote.toLowerCase() === said)) return;
    if (words(said) === 1 && ["hosting", "aftercare", "audience"].includes(field) && out.some((p) => p.field === field)) return;
    if (["hosting", "aftercare", "audience", "look", "done", "platform", "content"].includes(field) && (count[field] = (count[field] ?? 0) + 1) > 3) return;
    if (s.end > s.start && !out.some((p) => p.field === field && overlaps(p.at!, s))) out.push({ field, quote: slice(text, s), at: s, by: "rules" });
  };
  const each = (re: RegExp, s: Span, fn: (m: Span, hit: RegExpMatchArray) => void) => {
    for (const m of slice(text, s).matchAll(g(re))) fn({ start: s.start + m.index, end: s.start + m.index + m[0].length }, m);
  };

  const found = findProject(text), project = known && found ? { ...found, kind: known } : found, kind = known ?? project?.kind ?? guessKind(text);
  if (project) add("project", project.at);

  // Pages: a named list first, then a count, then vague amounts.
  const NAME = new RegExp(`(?<![\\w-])(?:${PAGE_NAMES})(?![\\w-])`, "gi");
  const pageSpans: Span[] = [];
  for (const s of sentences(text)) {
    const names = [...slice(text, s).matchAll(NAME)].map((m) => ({ start: s.start + m.index, end: s.start + m.index + m[0].length }));
    for (let i = 0; i < names.length; ) {
      let j = i;
      while (j + 1 < names.length && /^(?:\s*pages?)?\s*(?:[,&/|+•·*\-–—\s]|and|page|the|an?|\d[.)]|or)*\s*$/i.test(text.slice(names[j].end, names[j + 1].start)) && names[j + 1].start - names[j].end < 16) j++;
      const run = { start: names[i].start, end: names[j].end }, said = slice(text, run);
      const before = text.slice(Math.max(s.start, run.start - 60), run.start);
      const intro = before.match(new RegExp(`(?:\\b${NUM}[\\s-]*(?:\\w+\\s){0,2}?)?(?<!full[- ])\\b(?:pages?|sections?|menus?|screens?|tabs?)\\b\\s*(?:[:\\-–(]|like|such as|including|includes?|are|will be|would be|namely|for)*\\s*(?:the\\s+)?$`, "i"));
      const strong = /\b(?:home|about|contact|gallery|faqs?|testimonials|portfolio|pricing|careers|privacy)\b/i.test(said);
      // "photo gallery" is one thing. Two names need a comma or an "and" between them.
      const apart = j - i > 1 || /[,&/|+•·*\n-]|\band\b/i.test(text.slice(names[i].end, names[j].start));
      if ((j - i >= 1 && apart && (strong || intro)) || (intro && j >= i) || /^\s*pages?\b/i.test(text.slice(run.end, run.end + 7))) {
        const open = text.slice(run.end).match(/^[\s,]*(?:etc\.?|and so on|and more)/i);
        const tail = text.slice(run.end).match(/^\s*(?:pages?|sections?)\b/i);
        pageSpans.push({ start: run.start - (intro?.[0].length ?? 0), end: run.end + (open?.[0].length ?? tail?.[0].length ?? 0) });
      }
      i = j + 1;
    }
  }
  // "Home, Collection, About and Contact": a line that is only a list. Two known names vouch for the others.
  if (project?.kind !== "other") for (const x of sentences(text)) {
    const c = tidy(text, x), said = slice(text, c), parts = said.replace(/\s+(?:only|pages?|needed)$/i, "").split(/\s*,\s*(?:and\s+)?|\s+(?:and|&)\s+/i).filter(Boolean);
    if (parts.length > 2 && parts.every((p) => words(p) <= 3) && [...said.matchAll(NAME)].length > 1 && /\b(?:home|about|contact)\b/i.test(said)) pageSpans.unshift(c);
  }
  // "4 pages: Home, Classes, Fees and Contact": after a colon the names can be anything.
  for (const c of all) for (const m of slice(text, c).matchAll(new RegExp(`(?:\\b${NUM}[\\s-]*(?:\\w+\\s){0,2}?)?\\bpages?\\s*[:(–-]\\s*([^:()]+)`, "gi"))) {
    if (pageNames(m[0]).length < 2) continue;
    const open = m[1].search(LIST_OPEN);
    pageSpans.unshift({ start: c.start + m.index, end: c.start + m.index + m[0].length - (open > 0 && open < m[1].length - 12 ? m[1].length - open : 0) });
  }
  // "Volunteers page.": a sentence that is only the name of a page.
  if (kind !== "other") for (const c of all) if (/^\W*(?:and |also |plus |then )?(?:an? |the |our |one )?(?!(?:few|some|many|several|all|other|more|single|web|landing|home)\b)[\p{L}&'’-]{3,}(?:\s[\p{L}&'’-]+){0,2} page\W*$/iu.test(slice(text, c)) && !ONE_PAGE.test(slice(text, c)) && !PAGE_COUNT.test(slice(text, c)) && !VAGUE.some((v) => v.test.test(slice(text, c))) && !pageSpans.some((s) => overlaps(s, c))) pageSpans.push(tidy(text, c));
  pageSpans.forEach((s) => add("pages", s));
  if (project?.kind !== "other") for (const c of all) {
    each(new RegExp(`\\b${NUM}\\s*(?:-|–|to|or)\\s*${NUM}[\\s-]*(?:\\w+\\s){0,2}?(?:pages?|screens?)\\b`, "i"), c, (m) => add("pages", m));
    each(PAGE_COUNT, c, (m, hit) => { if (!/\b(?:speed|per|first|rank)\b/i.test(hit[0])) add("pages", m); });
    each(PAGE_FOR, c, (m) => add("pages", near(text, { start: m.start, end: m.end + upTo(text.slice(m.end, c.end)) }, m, 9)));
    // "Instagram feed on the homepage" mentions the homepage and does not ask for one.
    each(ONE_PAGE, c, (m) => { if (/^home/i.test(slice(text, m)) && /\b(?:on|of|to|from|in|at|for) (?:the |our |my |your )?$/i.test(text.slice(c.start, m.start))) return; if (!project || !/landing page/i.test(slice(text, m)) || overlaps(project.at, m) || !out.some((p) => p.field === "pages")) add("pages", m); });
    if (!out.some((p) => p.field === "pages")) each(/\b(?:a )?(?:few|some|several|multiple|multi|many|various|couple of|basic|standard|necessary|required|relevant)[- ](?:\w+ )?pages?\b|\bpages? for (?:each|every|all) \w+/i, c, (m) => add("pages", m));
  }
  if (project?.kind !== "other" && !out.some((p) => p.field === "pages")) each(WEB_PAGE, { start: 0, end: text.length }, (m) => add("pages", m));
  // "An app for my classes - attendance, fees, homework": a bare list right after the project is what it must do.
  // So is a sentence that is only a list, when one of its parts is clearly a function: "Registration, schedule, sponsors."
  const bare = (c: Span) => {
    const parts = slice(text, c).split(/\s*,\s*|\s+(?:and|&)\s+/).filter(Boolean);
    if (!project || kind === "other" || c.start < project.at.end || parts.length < 2 || parts.some((x) => words(x) > 4 || NOT_A_FEATURE.test(x))) return false;
    return /^\s*[-–—:]\s*$/.test(text.slice(project.at.end, c.start)) || (parts.length > 2 && parts.some((x) => FUNCTION.test(x) || PAY.test(x)));
  };
  const inPages = (s: Span) => pageSpans.some((p) => overlaps(p, s));

  for (const c of all) {
    const said = slice(text, c);
    const hiring = NOT_A_SITE_FUNCTION.test(said) || /^\W*(?:strong |proven |demonstrated )?ability to\b/i.test(said);

    // Money and dates are easy to be exact about.
    each(MONEY, c, (m) => {
      // "Food delivery app, 1 lakh budget": only the words between the same two commas say what the money is for.
      const own = text.slice(c.start + said.slice(0, m.start - c.start).search(/(?:^|(?<=[,;](?!\d)))[^,;]*$/), m.end) + (text.slice(m.end, c.end).match(/^[^,;]*/)?.[0] ?? "");
      if (/budget|price|cost|pay|spend|rate|₹|rs|\$|inr|usd|€|£|k\b|lakh|rupees|thousand/i.test(said) && (/\bbudget\b/i.test(own) || !/\b(?:sell|order|worth|delivery|shipping|product)\w*\b/i.test(own))) add("budget", budgetSpan(text, c, m));
    });
    if (!hiring) each(/\b(?:cheap(?:est)?(?! (?:\w+ )?(?:phones?|mobiles?|smart ?phones?|devices?|laptops?|flights?|tickets?|rooms?|hotels?))|affordable|economical|inexpensive|budget[- ]friendly|(?:low|less|tight|limited|small|minimum)[- ](?:cost|price|budget)|reasonabl[ey] (?:price[ds]?|rates?|cost)|best (?:price|rate)|(?:keep (?:the |it )?)?(?:costs?|price) (?:should be |must be |is |to be )?(?:low|less|minimum|minimal))\b/i, c, (m) => add("budget", m));
    if (kind === "other") each(DELIVER, c, (m) => add("pages", m));
    if (/\bbudget\b/i.test(said) && !out.some((p) => p.field === "budget" && overlaps(p.at!, c))) each(/\bbudget\b/i, c, (m) => add("budget", near(text, c, m, 8)));

    const dated = [DATE, RELATIVE, DURATION, EVENT, QUARTER].find((re) => re.test(said));
    if (dated && !NOT_WHEN.test(said) && (dated === DATE || WHEN.test(said)) && !sendsOn(said)) {
      each(dated, c, (m) => {
        const lead = text.slice(c.start, m.start).match(/(?:\b(?:needs? (?:it|this|the \w+)?|ready|launch\w*|go(?:es)? live|live|finish\w*|complet\w*|deliver\w*|deadline|timeline|duration|time ?frame|due|submit\w*|is|be|done|estimated|turnaround)\b[\s:]*)*(?:\b(?:by|before|within|in|on|under|less than|no later than|max(?:imum)?(?: of)?|at most|up to|till|until|latest by|for|of|about|around|the|a|an)\b[\s:]*)*$/i);
        if (dated !== EVENT || /\b(?:by|before|until|till|in time for)\s+(?:the |our |my |this )?$/i.test(text.slice(c.start, m.start))) add("deadline", { start: m.start - (lead?.[0].replace(/^be\s+/i, "").length ?? 0), end: m.end });
      });
    }

    const tools = [...said.matchAll(g(PLATFORM))].filter((m) => !/^(?:html5?|css|php|python|java|bootstrap)$/i.test(m[0]) || !hiring);
    for (let i = 0; i < tools.length; i++) {
      const start = c.start + tools[i].index;
      while (i + 1 < tools.length && /^\s*(?:or|\/|,|and|&)\s*(?:a )?$/i.test(said.slice(tools[i].index + tools[i][0].length, tools[i + 1].index))) i++;
      add("platform", { start, end: c.start + tools[i].index + tools[i][0].length });
    }
    each(ANY_PLATFORM, c, (m) => add("platform", m));

    each(/\b(?:theme|style|vibe|palette) (?:is|should be|will be|must be) (?:\w+ ){0,2}\w+/i, c, (m) => add("look", m));
    if (/\b(?:no|not|don'?t have|haven'?t)\b[^.!?\n]{0,20}\b(?:content|copy|text|images?|photos?|pictures?|logo)\b[^.!?\n]{0,12}\b(?:yet|so far|right now|at the moment)\b/i.test(said)) add("content", c);
    if (SUPPLY.test(said) && (TEXT_PART.test(said) || IMAGE_PART.test(said)) && !/\b(?:portfolio|proposal|samples?|quote|estimate|resume|cv)\b/i.test(said)) each(SUPPLY, c, (m) => add("content", near(text, c, m)));

    if (!hiring) {
      if (!STEP.test(said)) each(DONE, c, (m) => add("done", near(text, c, m, 12)));
      each(CLONE, c, (m) => add("done", m));
      if (!out.some((p) => p.field === "done")) each(GIVEN, c, (m) => add("done", near(text, c, m, 12)));
      each(SELF_EDIT, c, (m) => add("functions", near(text, c, m, 20)));
      // "Redesign our logo": when the logo is the job, naming it says nothing about the style.
      each(LOOK, c, (m) => { if (kind === "other" && project && overlaps(project.at, m) && REDO.test(text.slice(c.start, m.end))) return; if (!SUPPLY.test(said) || /logo|brand|colou?r|figma|wireframe/i.test(slice(text, m))) add("look", near(text, c, m, 10)); });
      each(HOSTING, c, (m) => add("hosting", near(text, c, m, 10)));
      if (!(MONEY.test(said) && /\bpay/i.test(said))) each(AFTERCARE, c, (m) => add("aftercare", near(text, c, m, 10)));
      // "A login for staff" says who logs in, not who the site is for.
      each(AUDIENCE, c, (m) => /\b(?:log ?ins?|accounts?|panel|dashboard|area|section|access|discounts?|training|guide|manual|lessons?|support)\s+(?:only\s+)?$/i.test(text.slice(c.start, m.start)) && !(project && overlaps(project.at, m)) || add("audience", { start: m.start, end: Math.min(c.end, near(text, { start: m.start, end: c.end }, m, 10).end) }));
    }
    comparisons(text, c).forEach((m) => add(project?.kind === "app" ? "functions" : "look", m));

    // "No blog", "we don't need a login": a clear refusal settles something too.
    if (REFUSE.test(said.replace(NOT_A_NO, "")) && !HAVE_NOT.test(said) && words(said) <= 14 && /[\p{L}\p{M}]{3,}/u.test(said.replace(/\b(?:no|not|needed|wanted|need|want|don'?t|do|thanks?|thank you|please|sir|now|for|it|that|this)\b/gi, "")) && !/\b(?:agenc(?:y|ies)|spam|beginners?|time ?wasters?|copy[- ]paste|proposals?|bids?|upfront|experience|ai[- ]generated)\b/i.test(said) && !DATE.test(said)) {
      // "You will not be required to travel" is about the freelancer.
      if (!/^\W*(?:but )?(?:you|the (?:developer|designer|freelancer))\b/i.test(said)) add("functions", c);
      continue;
    }

    each(ATTRIBUTE, c, (m) => add("functions", m));
    if (!hiring) each(IN_LANGUAGES, c, (m) => add(kind === "other" ? "pages" : "functions", m));
    if (!hiring && project) each(LANGUAGES, c, (m) => add(kind === "other" ? "pages" : "functions", m));

    // Functions: one item per part of a list, so each can be ticked off on its own.
    if (hiring && !ABLE.test(said)) continue;
    let from = c.start, last = -1, i = 0;
    const paying: Span[] = [];
    // "It should have an admission form, a notice board…": everything on that list is something the site must have.
    const listed = bare(c) ? { index: 0, 0: "" } : said.match(/^\W*(?:please |also |kindly )?(?:show|display|include|list)\s+(?=[^.!?\n]*,)|\b(?:should|must|needs? to|has to|will|would|to|can) (?:also )?(?:have|include|contain|support|offer)\b|\b(?:features?|functions?|functionality|sections?)\s*(?:like|such as|include|are|:)|\b(?:website|site|app|store|shop|portal|platform|system)\b(?:(?!\b(?:developers?|designers?|experts?|person|people|team|agency|freelancers?|someone|like|similar)\b)[^.!?\n]){0,40}?(?:\bwith\b|:)(?=[^.!?\n]*(?:,|\band\b|&))/i);
    for (const cut of [...said.matchAll(/,|\s(?:and|&|with|plus|including|includes?|via|through)\s|[:/|]\s?|(?<!\d)\+\s?|\s\/\s/gi), null]) {
      const part = tidy(text, { start: from, end: cut ? c.start + cut.index : c.end });
      if (cut) from = c.start + cut.index + cut[0].length;
      const open = slice(text, part).search(/\s*\b(?:etc|and so on|and more)\b/i);
      if (open > 0) part.end = part.start + open;
      part.end = part.start + upTo(slice(text, part));
      // "Restaurant panel in 15k": the price is a point of its own.
      const price = slice(text, part).search(PRICE_TAIL);
      if (price > 0) part.end = part.start + price;
      let bit = slice(text, part);
      const n = i++;
      // "Make something nice so people can see the menu": the second half says what it must do.
      const able = words(bit) > 9 ? bit.search(ABLE) : -1;
      if (able > 24) {
        // "Add a login so regular customers can see old orders": the login comes first, and it is a point of its own.
        const lead = bit.slice(0, able).search(/\s+(?:so|where|which|that)\b/i), head = { start: part.start, end: part.start + (lead > 0 ? lead : able) };
        if (LOGIN.test(slice(text, head))) paying.push(tidy(text, head));
        part.start += able; bit = bit.slice(able);
      }
      if (!bit || inPages(part) || words(bit) > 18 || (words(bit) < 4 && (ONE_PAGE.test(bit) || PAGE_COUNT.test(bit) || /\bpages$/i.test(bit))) || ABOUT_US.test(bit) || /^(?:this|that|it|them|these|those|you|us|me)$|\b(?:quotation|quote|estimate|proposal)\b|\b(?:docs?|documents?|files?|details|specs?)\b.*\b(?:will|to|can) be (?:shared|sent|provided|given|supplied)\b/i.test(bit)) continue;
      if (/\b(?:(?:web ?)?site|app|page|store|shop)\b.{0,20}\b(?:developed|built|made|designed|created|finished|completed|done)$/i.test(bit)) continue; // "looking to have a website developed"
      if (project && part.start >= project.at.start && part.end <= project.at.end) continue;
      if (project && FUNCTION.test(bit) && !FUNCTION.test(bit.replace(slice(text, project.at), ""))) continue; // "an app for our delivery boys"
      if ((PAY.test(bit) && !NOT_PAYING.test(said)) || LOGIN.test(bit)) {
        // Neighbours on a list are one point ("UPI and cash on delivery"), others stay apart.
        if (last === n - 1 && paying.length) paying[paying.length - 1].end = part.end; else paying.push(part);
        last = n;
      }
      else if (ATTRIBUTE.test(bit) || (SUPPLY.test(bit) && (TEXT_PART.test(bit) || IMAGE_PART.test(bit)))) continue;
      else if ((FUNCTION.test(bit) || STEP.test(bit)) && !HOSTING.test(bit) && !AFTERCARE.test(bit) && !(out.some((p) => p.field !== "project" && overlaps(p.at!, part) && !["look", "platform", "audience"].includes(p.field) && !(p.field === "pages" && PAGE_FOR.test(p.quote))))) add("functions", words(bit) > 11 ? near(text, part, span(text, part, FUNCTION.test(bit) ? FUNCTION : STEP), 8) : part);
      else if ((ABLE.test(bit) && words(bit) > 4 && !/\b(?:to|will|should|can) (?:\w+ )?(?:trust|know|feel|love|like|remember|choose|believe|notice|recogni[sz]e|think)\b/i.test(bit)) || ROLE_DOES.test(bit) || (listed && part.end > c.start + listed.index! + listed[0].length && part.start < c.start + listed.index! + listed[0].length + 200 && words(bit) <= 9 && !LIST_OPEN.test(bit) && !VAGUE.some((v) => v.test.test(bit)) && !/^Does not/.test(gapIn("functions", bit) ?? ""))) add("functions", part);
    }
    paying.forEach((p) => add("payments", p));
    if (/\b(?:need|want|design|create|make|also)\b[^.!?\n]{0,20}\blogos?\b/i.test(said) && project?.kind !== "other") each(/\b(?:a |the |new )*logos?\b/i, c, (m) => add("functions", m));
    // An idea the client is unsure about should never vanish: "maybe an app later".
    if (/\b(?:maybe|perhaps|may (?:also )?(?:want|need|add)|might (?:also )?(?:want|need|add))\b(?!\s+(?:about |around )?\d+\W*$)/i.test(said) && words(said) <= 14 && !out.some((p) => p.field !== "project" && overlaps(p.at!, c)))
      add(project?.kind === "other" ? "pages" : "functions", c);
    each(LIST_OPEN, c, (m) => { if (!inPages(m) && out.some((p) => p.field === "functions" && overlaps(p.at!, c))) add("functions", m); });
  }
  // "Fix the header, make the logo bigger, change the phone number": a list of small jobs. One of them alone may be anything.
  if (kind !== "other") {
    const jobs = sentences(text).flatMap((x) => [...slice(text, x).matchAll(/(?:^|,|;|\band\b|&|\bthen\b)\s*(?:please |also |pls )?((?:fix|change|replace|update|remove|delete|move|rename|correct|resize|increase|decrease|swap|hide|align|make the|make our|make it)\b[^,;.!?\n]*?)(?=\s*(?:$|[,;.!?\n]|\band\b\s+(?:please |also )?(?:fix|change|replace|update|remove|delete|move|rename|correct|resize|increase|decrease|swap|hide|align|make|add)\b))/gi)].map((m) => { const start = x.start + m.index + m[0].length - m[1].length; return tidy(text, { start, end: start + m[1].length }); })).filter((s) => words(slice(text, s)) > 1 && words(slice(text, s)) < 10);
    if (jobs.length > 1) for (const s of jobs) if (!out.some((p) => p.field !== "project" && overlaps(p.at!, s) && p.at!.end - p.at!.start >= s.end - s.start)) { for (const p of out.filter((q) => q.field === "functions" && overlaps(q.at!, s))) out.splice(out.indexOf(p), 1); add("functions", s); }
  }
  // A finished design may already hold the text and the photos.
  if (kind !== "other" && !out.some((p) => p.field === "content")) for (const c of all) {
    const said = slice(text, c), m = said.match(GIVEN);
    if (m && /\b(?:figma|psd|xd|designs?|mock-?ups?)\b/i.test(m[0]) && !NOT_A_SITE_FUNCTION.test(said) && !REFUSE.test(said)) { add("content", near(text, c, { start: c.start + m.index!, end: c.start + m.index! + m[0].length })); break; }
  }
  // HTML or PHP next to WordPress is a skill the client lists, not a second platform.
  const TECH = /^(?:html5?|css|php|python|java|bootstrap|javascript|node|react)$/i;
  const named = out.some((p) => p.field === "platform" && !TECH.test(p.quote));
  return named ? out.filter((p) => p.field !== "platform" || !TECH.test(p.quote)) : out;
}

const span = (text: string, s: Span, re: RegExp): Span => {
  const m = slice(text, s).match(re)!;
  return { start: s.start + m.index!, end: s.start + m.index! + m[0].length };
};

function budgetSpan(text: string, c: Span, hit: Span): Span {
  // "15-20k": the figure with the "k" is only the upper end.
  const low = text.slice(c.start, hit.start).match(/(?:₹|rs\.?|inr|\$)?\s?\b\d[\d,.]*\s?(?:k|lakhs?|thousand)?\s?(?:-|–|to)\s?$/i)?.[0].length ?? 0, m = { start: hit.start - low, end: hit.end };
  const lead = text.slice(c.start, m.start).match(/\b(?:my |our |the |total |max(?:imum)? )*budget\b[^.!?\n]*$/i)?.[0].length ?? 0;
  const range = text.slice(m.end, c.end).match(/^\s*(?:-|–|to)\s*(?:₹|rs\.?|inr|\$)?\s?\d[\d,.]*\s?(?:k|lakhs?|thousand)?/i)?.[0].length ?? 0;
  const per = text.slice(m.end + range, c.end).match(/^\s*(?:per|a|an|\/|each|every)\s*(?:day|week|month|year|hour|post|page|video|item|piece|design)\b/i)?.[0].length ?? 0;
  const tail = lead ? 0 : text.slice(m.end + range + per, c.end).match(/^\s*(?:max(?:imum)? |total )?budget\b/i)?.[0].length ?? 0;
  return { start: m.start - lead, end: m.end + range + per + tail };
}
