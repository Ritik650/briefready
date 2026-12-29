import {
  AFTERCARE, ANY_PLATFORM, AUDIENCE, DATE, DELIVER, DONE, DURATION, EVENT, HOSTING, IMAGE_PART, LIST_OPEN, LOGIN, LOOK, MONEY,
  ONE_PAGE, PAGE_COUNT, PAGE_NAMES, pageNames, PAY, PLATFORM, RELATIVE, SUPPLY, TEXT_PART, WEB_PAGE,
} from "./decisions";
import { clauseOf, clauses, overlaps, sentences, slice, tidy } from "./text";
import type { Field, Kind, Proposal, Span } from "./types";
import { COMPARE, HAVE_NOT, NOT_A_NO, NUM, REFUSE, VAGUE } from "./words";

const g = (r: RegExp) => new RegExp(r.source, r.flags.includes("g") ? r.flags : r.flags + "g");
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

const PROJECT: [Kind, RegExp][] = [
  ["app", /\b(?:(?:mobile|android|ios|iphone|phone|web|flutter|delivery|booking|taxi) )*(?:web ?apps?|mobile apps?|apps?|web application|application|software|saas|portal)\b/i],
  ["site", /\b(?:(?:e-?commerce|online|wordpress|shopify|wix|webflow|squarespace|company|business|portfolio|corporate|personal|one[- ]page|single[- ]page|landing|static|small|new) )*(?:web ?sites?|web-sites?|sites?|web ?pages?|landing pages?|online stores?|online shops?|e-?commerce stores?|shopify stores?)\b/i],
  ["other", /\b(?:logos?|brochures?|flyers?|posters?|banners?|videos?|reels?|animations?|presentations?|pitch deck|e-?books?|illustrations?|menu cards?|packaging|business cards?|invitations?|thumbnails?|articles?|blog posts?|(?:social media|instagram|facebook|linkedin) posts?|photo ?shoot|jingle|t-?shirts?)\b/i],
];
const TAIL = /^\s+for\s+(?:(?!\b(?:with|that|which|who|where|and|so|by|asap|quickly|urgently|before|within|under|using|because|it|we|i|need|must|should|to|within|budget|no|not|maybe|also|please|pls|like|deadline)\b)[^.,;:!?\n()]){2,60}/i;

const FUNCTION = /\b(?:order(?:s|ing)?|buy(?:ing)?|sell(?:ing)?|cart|book(?:ing)?s?|appointments?|reservations?|rent(?:als?|ing)?|notice ?boards?|schedul\w+|reserve|forms?|enquir(?:y|ies)|inquir(?:y|ies)|search(?: bar| box)?|filters?|filtering|chat ?bot|live chat|chat|whats ?app|maps?|directions|newsletters?|subscribe|subscriptions?|downloads?|uploads?|reviews?|ratings?|comments?|calendar|admin(?: panel| dashboard| area)?|dashboard|cms|content management|notifications?|reminders?|sms|track(?:ing)?|analytics|pixel|multi-?lingual|languages?|gallery|slider|carousel|blog|social media (?:links?|icons?|feeds?)|integrat(?:e|ion|ions|ed)|api|reports?|mobile[- ](?:friendly|responsive|compatible)|responsive|seo|faqs?|pop-?ups?|wishlist|coupons?|discounts?|delivery|shipping|inventory|stock|invoices?|quiz(?:zes)?|games?|calculators?|donat\w+|apply|application forms?|listings?|vote|voting|flashcards?|compare|share|print|scan|qr code|video calls?|google login|testimonials?|feedback|registration|tickets?|edit (?:the |our |my )?(?:content|pages?|products?)|add (?:the |our |my |new )?(?:products?|posts?|items?|photos?)|phone numbers?|address|contact details|opening hours|timings|price list|show(?:case|ing)? (?:our|my|the) \w+|display(?:ing)? (?:our|my|the) \w+)\b/i;
const ABLE = /\b(?:customers?|users?|visitors?|clients?|people|ppl|they|members?|students?|patients?|guests?|parents?|admins?|staff|anyone)\s+(?:should|must|can|could|will|may|need to|want to|to)\b/i;
const WHEN = /\b(?:launch\w*|live|ready|done|finish\w*|complet\w*|deliver\w*|need(?:ed)?|deadline|timeline|time ?frame|duration|turn ?around|within|by|before|in|under|less than|max(?:imum)?|take|takes|start\w*|till|until|submit\w*|due|estimated|(?:day|week|month)s? project)\b/i;
const NOT_WHEN = /\b(?:experience|return|refund|trial|warranty|ago|old|(?:hours?|hrs|days?|times?|once|twice) (?:a|per|each|every) (?:day|week|month)|24\/7|guarantee|open|working hours|support for|free|subscription|(?:every|each)\s+(?:\d+|other|single|two|three|day|week|month)|minutes? (?:long|video))\b/i;
/** What the client does, not what they want: "We sell handmade candles". */
const ABOUT_US = /^(?:we|i)(?:'m| am| are|'re)?\s+(?:currently |already |also |mainly )?(?:sell|selling|make|run|own|offer|a|an|based)\b/i;
export const ATTRIBUTE = /\b(?:mobile[- ](?:friendly|responsive|compatible)|works? (?:well |fine |properly )?on (?:mobiles?|phones?|all devices|smartphones?)|(?:fully )?responsive|seo(?:[- ](?:friendly|optimi[sz]ed))?|multi-?lingual|bi-?lingual)\b/i;
const NOT_PAYING = /\b(?:i|we)(?:'ll| will| can| am| are)? pay(?:ing)?\b|\bpay(?:ment)?s? (?:will be|is|upon|after|terms|on completion|milestones?|company|industry|per hour)\b|\bhourly|\bpayment verified\b/i;
const NOT_A_SITE_FUNCTION = /\b(?:feel free|if you|let me know|hear from you|share with me|ideal candidate|the candidate|responsibilit(?:y|ies)|requirements?:|experience|portfolio of|proven|skills?|proficien\w+|knowledge of|familiar\w*|expertise|years?|(?:the|our) (?:designer|developer)|eye for detail|(?:my|our|your) (?:expectations?|team)|communication|candidate|applicant|cover letter|your (?:proposal|portfolio|rate)|send (?:me )?(?:your|a)|share your|please (?:share|send|include|apply)|to apply|job|hire|hiring|freelancer)\b/i;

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
  return { start, end };
}

const STOP = "a|an|the|my|our|your|his|her|their|this|that|for|of|to|on|in|with|and|or|is|are|be|i|we|you|build|create|make|design|develop|need|needs|want|get|have|new|own|small|responsive|full|entire|existing|current|good|great|nice|modern|simple|basic|professional|clean|unique|beautiful|stunning|attractive|dynamic|interactive|user-friendly|high-quality|custom|expert|developer|designer|redesign|needed|looking|proper|complete";
const LEAD = new RegExp(`(?<=\\b(?:a|an|the|my|our|your|his|her|their) )(?:(?<![\\w-])(?!(?:${STOP})\\b|\\w+ing\\b|\\w+ed\\b)[A-Za-z][\\w&'’-]+\\s){1,2}$`, "i");

/** No website, app or logo is named, but the message is clearly about something online. */
export const guessKind = (text: string): Kind => (/\b(?:online|web|internet|wordpress|shopify|wix|webflow|home ?page|domain|hosting|url)\b/i.test(text) ? "site" : "other");

export function findProject(text: string): { kind: Kind; at: Span } | null {
  const wanted = (m: RegExpMatchArray) => !REFUSE.test(slice(text, clauseOf(text, { start: m.index!, end: m.index! + m[0].length })).slice(0, -1).replace(NOT_A_NO, "").split(m[0])[0]);
  const hits = PROJECT.map(([kind, re]) => {
    const all = [...text.matchAll(g(re))].filter(wanted);
    // "website for our bakery" says more than "Website" in a title.
    return { kind, m: all.slice(0, 6).find((m) => TAIL.test(text.slice(m.index + m[0].length))) ?? all[0] };
  }).filter((h) => h.m);
  if (!hits.length) return null;
  // A site or an app wins over a logo or a photo that is only mentioned along the way.
  const main = hits.filter((h) => h.kind !== "other").sort((a, b) => a.m!.index - b.m!.index)[0];
  const other = hits.find((h) => h.kind === "other");
  const pick = other && (!main || (other.m!.index < main.m!.index && /\bfor (?:my|our|the|a)\b[^.!?\n]*$/i.test(text.slice(0, main.m!.index)))) ? other : main ?? other!;
  let at = pick.m!.index;
  const end = at + pick.m![0].length;
  // "a logo and 3 banners for my shop": start from the first of them.
  if (pick.kind === "other") for (const m of [...text.matchAll(g(PROJECT[2][1]))].reverse())
    if (m.index < at && /^(?:\s*(?:,|and|&|\+|a|an|the|some|\d+)(?=[\s\d,&+])){1,4}\s*$/i.test(text.slice(m.index + m[0].length, at))) at = m.index;
  const lead = text.slice(0, at).match(LEAD)?.[0] ?? "";
  const start = at - (VAGUE.some((v) => v.test.test(lead)) ? 0 : lead.length);
  const tail = text.slice(end).match(TAIL)?.[0].replace(/\sin\s(?![A-Z])[\s\S]*$/, "") ?? "";
  return { kind: pick.kind, at: { start, end: end + tail.length } };
}

/** "like Uber", "similar to this site": a name to follow, which never says what to copy. */
export function comparisons(text: string, within: Span = { start: 0, end: text.length }): Span[] {
  return [...slice(text, within).matchAll(g(COMPARE))]
    .filter((m) => !/\b(?:such as|like)\s+(?:home|about)/i.test(m[0]) && !new RegExp(PLATFORM.source, "i").test(m[0]))
    .map((m) => ({ start: within.start + m.index, end: within.start + m.index + m[0].length }));
}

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
      const intro = before.match(new RegExp(`(?:\\b${NUM}[\\s-]*(?:\\w+\\s){0,2}?)?\\b(?:pages?|sections?|menus?|screens?|tabs?)\\b\\s*(?:[:\\-–(]|like|such as|including|includes?|are|will be|would be|namely|for)*\\s*(?:the\\s+)?$`, "i"));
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
  pageSpans.forEach((s) => add("pages", s));
  if (project?.kind !== "other") for (const c of all) {
    each(new RegExp(`\\b${NUM}\\s*(?:-|–|to|or)\\s*${NUM}[\\s-]*(?:\\w+\\s){0,2}?(?:pages?|screens?)\\b`, "i"), c, (m) => add("pages", m));
    each(PAGE_COUNT, c, (m, hit) => { if (!/\b(?:speed|per|first|rank)\b/i.test(hit[0])) add("pages", m); });
    each(ONE_PAGE, c, (m) => { if (!project || !/landing page/i.test(slice(text, m)) || overlaps(project.at, m) || !out.some((p) => p.field === "pages")) add("pages", m); });
    if (!out.some((p) => p.field === "pages")) each(/\b(?:a )?(?:few|some|several|multiple|multi|many|various|couple of|basic|standard|necessary|required|relevant)[- ](?:\w+ )?pages?\b/i, c, (m) => add("pages", m));
  }
  if (project?.kind !== "other" && !out.some((p) => p.field === "pages")) each(WEB_PAGE, { start: 0, end: text.length }, (m) => add("pages", m));
  const inPages = (s: Span) => pageSpans.some((p) => overlaps(p, s));

  for (const c of all) {
    const said = slice(text, c);
    const hiring = NOT_A_SITE_FUNCTION.test(said) || /^\W*(?:strong |proven |demonstrated )?ability to\b/i.test(said);

    // Money and dates are easy to be exact about.
    each(MONEY, c, (m) => { if (/budget|price|cost|pay|spend|rate|₹|rs|\$|inr|usd|€|£|k\b|lakh/i.test(said) && !/\b(?:sell|order|worth|delivery|shipping|product)\w*\b/i.test(said)) add("budget", budgetSpan(text, c, m)); });
    if (!hiring) each(/\b(?:cheap(?:est)?|low[- ]cost|reasonabl[ey] (?:price[ds]?|rates?|cost)|best (?:price|rate))\b/i, c, (m) => add("budget", m));
    if (kind === "other") each(DELIVER, c, (m) => add("pages", m));
    if (/\bbudget\b/i.test(said) && !out.some((p) => p.field === "budget" && overlaps(p.at!, c))) each(/\bbudget\b/i, c, (m) => add("budget", near(text, c, m, 8)));

    const dated = [DATE, RELATIVE, DURATION, EVENT].find((re) => re.test(said));
    if (dated && !NOT_WHEN.test(said) && (dated === DATE || WHEN.test(said))) {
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
      each(DONE, c, (m) => add("done", near(text, c, m, 12)));
      each(LOOK, c, (m) => { if (!SUPPLY.test(said) || /logo|brand|colou?r|figma|wireframe/i.test(slice(text, m))) add("look", near(text, c, m, 10)); });
      each(HOSTING, c, (m) => add("hosting", near(text, c, m, 10)));
      each(AFTERCARE, c, (m) => add("aftercare", near(text, c, m, 10)));
      // "A login for staff" says who logs in, not who the site is for.
      each(AUDIENCE, c, (m) => /\b(?:log ?ins?|accounts?|panel|dashboard|area|section|access|discounts?)\s+(?:only\s+)?$/i.test(text.slice(c.start, m.start)) || add("audience", { start: m.start, end: Math.min(c.end, near(text, { start: m.start, end: c.end }, m, 10).end) }));
    }
    comparisons(text, c).forEach((m) => add(project?.kind === "app" ? "functions" : "look", m));

    // "No blog", "we don't need a login": a clear refusal settles something too.
    if (REFUSE.test(said.replace(NOT_A_NO, "")) && !HAVE_NOT.test(said) && words(said) <= 14 && /[\p{L}\p{M}]{3,}/u.test(said.replace(/\b(?:no|not|needed|wanted|need|want|don'?t|do|thanks?|thank you|please|sir|now|for|it|that|this)\b/gi, "")) && !/\b(?:agenc(?:y|ies)|spam|beginners?|time ?wasters?|copy[- ]paste|proposals?|bids?|upfront|experience|ai[- ]generated)\b/i.test(said) && !DATE.test(said)) {
      // "You will not be required to travel" is about the freelancer.
      if (!/^\W*(?:but )?(?:you|the (?:developer|designer|freelancer))\b/i.test(said)) add("functions", c);
      continue;
    }

    each(ATTRIBUTE, c, (m) => add("functions", m));

    // Functions: one item per part of a list, so each can be ticked off on its own.
    if (hiring && !ABLE.test(said)) continue;
    let from = c.start, last = -1, i = 0;
    const paying: Span[] = [];
    // "It should have an admission form, a notice board…": everything on that list is something the site must have.
    const listed = said.match(/\b(?:should|must|needs? to|has to|will|would|to|can) (?:also )?(?:have|include|contain|support|offer)\b|\b(?:features?|functions?|functionality|sections?)\s*(?:like|such as|include|are|:)/i);
    for (const cut of [...said.matchAll(/,|\s(?:and|&|with|plus|including|includes?|via|through)\s|[:/|+]\s?|\s\/\s/gi), null]) {
      const part = tidy(text, { start: from, end: cut ? c.start + cut.index : c.end });
      if (cut) from = c.start + cut.index + cut[0].length;
      const open = slice(text, part).search(/\s*\b(?:etc|and so on|and more)\b/i);
      if (open > 0) part.end = part.start + open;
      const bit = slice(text, part), n = i++;
      if (!bit || inPages(part) || words(bit) > 18 || ABOUT_US.test(bit) || /^(?:this|that|it|them|these|those|you|us|me)$/i.test(bit)) continue;
      if (/\b(?:(?:web ?)?site|app|page|store|shop)\b.{0,20}\b(?:developed|built|made|designed|created|finished|completed|done)$/i.test(bit)) continue; // "looking to have a website developed"
      if (project && part.start >= project.at.start && part.end <= project.at.end) continue;
      if (project && FUNCTION.test(bit) && !FUNCTION.test(bit.replace(slice(text, project.at), ""))) continue; // "an app for our delivery boys"
      if ((PAY.test(bit) && !NOT_PAYING.test(said)) || LOGIN.test(bit)) {
        // Neighbours on a list are one point ("UPI and cash on delivery"), others stay apart.
        if (last === n - 1 && paying.length) paying[paying.length - 1].end = part.end; else paying.push(part);
        last = n;
      }
      else if (ATTRIBUTE.test(bit)) continue;
      else if (FUNCTION.test(bit) && !HOSTING.test(bit) && !AFTERCARE.test(bit) && !(out.some((p) => p.field !== "project" && overlaps(p.at!, part) && !["look", "platform", "audience"].includes(p.field)))) add("functions", words(bit) > 11 ? near(text, part, span(text, part, FUNCTION), 8) : part);
      else if ((ABLE.test(bit) && words(bit) > 4) || (listed && part.end > c.start + listed.index! + listed[0].length && words(bit) <= 9 && !LIST_OPEN.test(bit) && !VAGUE.some((v) => v.test.test(bit)))) add("functions", part);
    }
    paying.forEach((p) => add("payments", p));
    if (/\b(?:need|want|design|create|make|also)\b[^.!?\n]{0,20}\blogos?\b/i.test(said) && project?.kind !== "other") each(/\b(?:a |the |new )*logos?\b/i, c, (m) => add("functions", m));
    // An idea the client is unsure about should never vanish: "maybe an app later".
    if (/\b(?:maybe|perhaps|may (?:also )?(?:want|need|add)|might (?:also )?(?:want|need|add))\b/i.test(said) && words(said) <= 14 && !out.some((p) => p.field !== "project" && overlaps(p.at!, c)))
      add(project?.kind === "other" ? "pages" : "functions", c);
    each(LIST_OPEN, c, (m) => { if (!inPages(m) && out.some((p) => p.field === "functions" && overlaps(p.at!, c))) add("functions", m); });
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

function budgetSpan(text: string, c: Span, m: Span): Span {
  const lead = text.slice(c.start, m.start).match(/\b(?:my |our |the |total |max(?:imum)? )*budget\b[^.!?\n]*$/i)?.[0].length ?? 0;
  const range = text.slice(m.end, c.end).match(/^\s*(?:-|–|to)\s*(?:₹|rs\.?|inr|\$)?\s?\d[\d,.]*\s?(?:k|lakhs?|thousand)?/i)?.[0].length ?? 0;
  return { start: m.start - lead, end: m.end + range };
}
