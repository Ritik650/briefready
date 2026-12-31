import { check, isPoint } from "./check";
import type { Chat } from "./chat";
import { DATE, DURATION, gapIn, IMAGE_PART, MONEY, NO_THING, pageNames, PAY, PLATFORM, SUPPLY, TEXT_PART, titleOf } from "./decisions";
import { gloss } from "./hindi";
import type { Given } from "./link";
import { bare } from "./questions";
import { names, propose } from "./rules";
import { clauses, locate, sentences, slice, tidy, view } from "./text";
import type { Field, Kind, Point, Span } from "./types";
import { HEDGE, languageOf, NEGATE, REFUSE } from "./words";

/** What was asked, and the point in the brief that the question is about. */
export interface Asked {
  field: Field; text: string; title?: string; about?: Point;
  /** The person wrote this question, so we do not know which decision it is about. */
  custom?: boolean;
}

const FILL = "(?:[\\s,]*(?:please|pls|all (?:good|fine|ok(?:ay)?|set|clear|right)|(?:everything|it) is (?:good|fine|ok(?:ay)?|correct|perfect)|go ahead|looks (?:good|great|fine|perfect)|sir|ji|bhai|yaar|bro|boss|dear|madam|ma'?am|sure|ok(?:ay)?|perfect|great|good|fine|done|correct|right|sounds good|that(?:'s| is) (?:fine|ok|okay|good|right|correct|perfect)|it is|we do|i do|we have|i have|(?:the+k|thik|sahi)(?: hai)?|chalega|bilkul|thanks?(?: you)?|👍|👌|🙏|✅|🙂))*";
/** A whole answer that only says yes, or only says no. */
const YES = new RegExp(`^\\W*(?:yes|yeah|yep|yup|ya|sure|ok(?:ay)?|correct|right|exactly|done|fine|perfect|agreed|confirmed|of course|definitely|go ahead|sounds good|(?:that )?works(?: for me)?|(?:no|koi) (?:problem|issues?|worries|dikkat)(?: nahi)?|haa?n+|ha|han ji|ji(?: haa?n)?|bilkul|the+k(?: hai)?|thik(?: hai)?|sahi(?: hai)?|chaleg[ai]|हाँ|हां|जी|ठीक है|बिल्कुल|चलेगा|👍|👌|✅)${FILL}[\\s.!,]*$`, "iu");
const NO = /^\W*(?:no|nope|nah|nahi+n?|nhi|na|not (?:needed|required|now|at all)|no need|nahi chahiye|नहीं|नही|ना)(?:\s*(?:thanks?(?: you)?|please|sir|ji|bhai|need|abhi nahi|chahiye|चाहिए))*[\s.!,]*$/iu;
/** "Haan" alone settles nothing until you know the question. */
export const onlyYesOrNo = (said: string) => YES.test(said.trim()) || NO.test(said.trim());
/** A whole reply that only says yes: "Yes, all good", "haan sahi hai". */
export const saysYes = (reply: string) => YES.test(reply.trim());
const LATER = /^\W*(?:(?:not now|no|nahi|abhi nahi)[\s,]*)?(?:(?:maybe|shaa?yad|sayad|शायद)\s*)?(?:later(?: on)?|in (?:the )?future|next (?:year|phase|version|time)|baad (?:me|mein)|phase 2|बाद में)\b[^.!?\n]{0,30}[\s.!]*$/iu;
const NOW = /^\W*(?:(?:yes|haan?|ji)[\s,]*)?(?:now|right now|from (?:the )?(?:start|beginning)|in (?:the )?(?:first|this) version|abhi(?: chahiye)?|अभी)[\s.!]*$/iu;
/** "Me and my partner" is not a list of pages. */
const PERSON = /\b(?:me|i|my|you|he|she|main|hum)\b/i;
/** "App next year": decided, but not for now. */
const PUT_OFF = /\b(?:later|next (?:year|month|phase|version|time)|(?:in (?:the )?)?future|phase (?:2|two)|after (?:the )?launch|not now|not needed for now)\b/i;
const NOW_OR_LATER = /now, later, or not at all|abhi chahiye, baad me/i;
const WHO = /\b(?:i|me|we|us|you|my|our|he|she|they|myself|ourselves|yourself|designer|writer|photographer|developer|team|staff|manager|partner|sister|brother|wife|husband|son|daughter|friend|cousin|father|mother|boss|office|agency)\b/i;
const FREE = /\b(?:you (?:can )?(?:choose|decide|pick|suggest|tell|say|know)|your (?:choice|call|wish)|up to you|as you (?:like|wish|think|want|feel)|whatever you|anything (?:is fine|works|ok)|no preference|not particular|any(?: is)? (?:fine|ok))\b|^\W*any(?: one)?\W*$/i;
const FREE_HINDI = /\b(?:(?:koi|kuch|kuchh) bhi|jo (?:bhi|aap\w*)|aapki marzi|aapke hisa+b)\b|(?:कोई|कुछ) भी|जो आप/iu;
/** "We'll see" and "will check" put the answer off. */
const OPEN = /\b(?:(?:will|'ll|let'?s|let us) see|depends?|not (?:sure|decided|fixed|final\w*|yet)|tb[dc]|no idea|(?:don'?t|dont|do not) know|idk|(?:will|'ll|let me|need to|have to) (?:check|discuss|think|ask|confirm|decide|tell|let you know|get back)|get back to you|dekhte|dekhenge|dekhege|sochte|sochenge|puch ?k[ae]r?|pooch ?k[ae]r?)\b/i;
/** "Everything" and "the usual" name nothing. */
const GENERAL = /^\W*(?:(?:just|only|the|all|very) )*(?:everything|all|anything|something(?: \w+)?|normal|basic|standard|usual|regular|general|simple|nothing (?:special|much|extra|fancy)|same(?: (?:as|like) (?:before|usual|always|(?:the |our |my )?(?:old|last|current) \w+))?|whatever|sab|sab kuch)(?: (?:ones?|things?|stuff|features?|pages?|people|site|website))*\W*$/i;
const HOW_TO_PAY = /\b(?:online|cash|cod|upi|cards?|both|counter|delivery|deliver|pick ?up|in person|store|shop|when (?:they|customers?) (?:receive|collect|get|come|pick))\b/i;
const COLOUR = /\b(?:red|blue|green|yellow|orange|pink|purple|violet|black|white|gr[ae]y|brown|gold(?:en)?|silver|cream|beige|maroon|navy|teal|turquoise|peach|mint)\b/i;
/** Decisions that a "no" does not settle: a site has pages, a date and a reader anyway. */
const NEEDED = new Set<Field>(["pages", "deadline", "done", "budget", "look", "audience"]);
/** "Yes with date and time" agrees and adds a detail. A number or a doubt behind the yes is not a detail. */
const YES_AND = /^\W*(?:yes|yeah|yep|haa?n|ji|sure|ok(?:ay)?)[\s,]+(?:with|for|using|via|through|only|and|also|ke saath|including)\s[^\d?]*$/i;
/** "But make it 6" takes the yes back. */
const BUT = /^\W*(?:but|except|only if|lekin|magar|par|bas|instead|actually|लेकिन|मगर)\b/i;

/** "10 Feb" is no answer to "Which pages?". The client may have skipped a question, so such words are read on their own instead. */
function elsewhere(field: Field, said: string): boolean {
  const is: Partial<Record<Field, boolean>> = {
    deadline: DATE.test(said) || DURATION.test(said), budget: MONEY.test(said), platform: PLATFORM.test(said),
    content: SUPPLY.test(said) || SENDS.test(said), payments: PAY.test(said), functions: CAN.test(said),
  };
  if (is[field] || ["project", "functions", "content"].includes(field) && (is.payments || is.platform)) return false;
  if (field === "content" && is.deadline) return false; // "I will send the photos by Monday"
  if (field === "look" && /\b(?:logos?|brand|examples?|colou?rs?)\b/i.test(said)) return false; // "I will send the logo"
  if (["content", "aftercare"].includes(field) && /\b(?:check|test|approve|review)\b/i.test(said)) return true;
  return Object.values(is).some(Boolean);
}
/** "My sister will send both" is about the text and photos, "they can book a table" is about what the site must do. */
export const SENDS = /\b(?:i|we|you|he|she|(?:my|our) \w+(?: \w+)?)(?:'ll| will| can) (?:send|give|write|provide|share|supply|arrange)\b/i;
const CAN = /\b(?:they|people|(?:my |our |the )?(?:customers?|users?|visitors?|clients?|patients?|students?|members?|guests?|parents?)) (?:can|could|should|must|need to|want to|will be able to)\b(?! (?:check|approve|pay))/i;

/**
 * An answer to a question. "Me" says nothing alone, but it settles "Who will write the text?".
 * `at` is where the answer stands in the whole conversation.
 */
export function answerPoint(asked: Asked, text: string, at: Span, kind: Kind, message = slice(text, at)): Point | null {
  const whole = answerOnce(asked, text, at, kind, message);
  if (whole?.label === "confirmed" && !whole.excluded) return whole;
  // "Home, Menu and Contact. No login": the second sentence says no to something else.
  const parts = sentences(slice(text, at)).map((s) => ({ start: at.start + s.start, end: at.start + s.end }));
  if (parts.length > 1) for (const part of parts) {
    const p = answerOnce(asked, text, part, kind, message);
    if (p?.label === "confirmed" && !p.excluded) return p;
  }
  return whole;
}

function answerOnce(asked: Asked, text: string, at: Span, kind: Kind, message: string): Point | null {
  const place = tidy(text, at), own = slice(text, place), said = languageOf(own, message) === "hi" ? gloss(own).out : own;
  if (!own) return null;
  const { field, about } = asked;
  const point = (label: Point["label"], why: string, over: Partial<Point> = {}): Point =>
    ({ id: `${field}-${place.start}`, field, title: asked.title ?? titleOf(field, kind), label, spans: [place], quotes: [own], why, by: "rules", asked: asked.text, ...over });
  const yes = YES.test(own), no = NO.test(own);
  if (/^\s*\?/.test(text.slice(place.end))) return point("unclear", "The client asks you something back");
  if (elsewhere(field, said)) return null;

  // "Do you want this now, later, or not at all?"
  if (about && about.label === "unclear" && NOW_OR_LATER.test(asked.text)) {
    const one = { title: about.title, spans: [...about.spans, place], quotes: [...about.quotes, own] };
    if (no || (LATER.test(own) || PUT_OFF.test(said)) && !NOW.test(own)) return LATER.test(own) || PUT_OFF.test(said)
      ? point("confirmed", "Not now, maybe later", { ...one, excluded: true, title: "Not now" }) : point("confirmed", "The client said no to this", { ...one, excluded: true, title: "Not needed" });
    if (yes || NOW.test(own)) return point("confirmed", "The client’s exact words", one);
    if (!new RegExp(REFUSE.source, "i").test(said) && !/\b(?:yes|haa?n|now|abhi|want|need|chahiye)\b/i.test(own)) return point("unclear", "Does not say if you want it now");
  }
  if (field === "platform" && no || FREE.test(said) || FREE_HINDI.test(own) || /\byou decide\b/.test(said))
    return field === "platform" ? point("confirmed", "The client leaves this to you") : point("unclear", "The client leaves this to you, so agree on it first");
  const checks = field === "done" && /\b(?:will|'ll) (?:check|confirm|approve|test|review)\b/i.test(said); // "I will check it" is who approves
  if (!checks && (OPEN.test(said) || OPEN.test(own))) return point("unclear", "Not decided yet");
  if (GENERAL.test(said)) return point("unclear", "Too general to build from");
  if (field === "hosting" && (yes || no || /\b(?:have|bought|got|own|don't|not|yes|no)\b/i.test(said))) return point("confirmed", "The client’s exact words");
  if (/\b(?:yes|haa?n)\b/i.test(own) && /\b(?:no|nahi)\b/i.test(own)) return point("unclear", "Says yes to one part and no to another");
  if (field === "project" && !names(said) && !(/^(?:Is this a new website|Ye nayi website hai)/.test(asked.text) && !yes && !no && /[\p{L}\p{M}]{3,}/u.test(said))) return point("unclear", NO_THING);
  if (yes) return point("unclear", "A yes, but to which part?");
  if (no) return field === "payments" || field === "aftercare" || field === "functions"
    ? point("confirmed", "The client said no to this", { excluded: true, title: field === "payments" ? "Payments and logins" : "Not needed" })
    : point("unclear", "A no, so this is still open");

  if (field === "pages" && PERSON.test(said) && !/\d|\b(?:pages?|home|contact)\b/i.test(said)) return point("unclear", "Does not say which pages");
  const r = check({ field, quote: own, at: place, by: "rules" }, text, kind);
  if (isPoint(r) && r.excluded && (NEEDED.has(field) || (field === "content" && !/\b(?:need|want)/i.test(said)))) return point("unclear", "A no, so this is still open");
  if (isPoint(r) && (r.label === "confirmed" || /not sure|leaves this|^Two /.test(r.why))) return { ...r, asked: asked.text, title: r.excluded ? r.title : asked.title ?? r.title };
  const short = said.split(/\s+/).length <= 12;
  const ok = {
    project: true,
    pages: /^\W*(?:(?:only|just|around|about|maybe|max|yes|make it|it is)\s+){0,2}\d{1,2}(?:\s*(?:pages?|screens?|only|max|enough|is|of|are|hi|fine|ok))*\W*$/i.test(said) || (short && !/\b(?:now|later|next|app|website|site|year|month|not?|will|is|are|should|can)\b/i.test(said) && pageNames(`Pages: ${said.replace(/^\W*(?:only|just)\s+/i, "")}`).length > 1),
    functions: false,
    content: short && WHO.test(said),
    deadline: false,
    done: short && WHO.test(said) && !/\b(?:happy|satisfied|like|love|good|nice|great|perfect)\b/i.test(said),
    payments: HOW_TO_PAY.test(said),
    look: COLOUR.test(said),
    audience: said.split(/\s+/).length <= 7 && /[\p{L}\p{M}]{4,}/u.test(said) && !/^\W*(?:(?:all|the|general|any|sab|sabhi)\s+)*(?:everyone|everybody|anyone|anybody|all|public|people|sab|sabhi)\W*$|\b(?:layout|colou?rs?|design|will|should|make|is|think|know)\b/i.test(said),
    platform: false,
    budget: /\d{3,}|\d\s?(?:k|lakh|lac|thousand)/i.test(said),
    hosting: true,
    aftercare: short && WHO.test(said),
  }[field];
  if (ok) return point("confirmed", "The client’s exact words");
  return isPoint(r) ? { ...r, asked: asked.text, title: asked.title ?? r.title } : point("unclear", "Does not settle it yet");
}

/**
 * An answer that was tapped needs no reading: every ready answer has one fixed meaning.
 * Only what was typed beside it is read like any other reply.
 */
export function tapPoints(asked: Asked, text: string, { taps, own, many }: Pick<Given, "taps" | "own" | "many">, kind: Kind): Point[] {
  const { field, about } = asked;
  const point = (at: Span[], over: Partial<Point> = {}): Point => ({
    id: `${field}-${at[0].start}`, field, title: asked.title ?? titleOf(field, kind), label: "confirmed", spans: at, quotes: at.map((s) => slice(text, s)),
    why: "The client’s exact words", by: "rules", asked: asked.text, ...over,
  });
  const said = own ? slice(text, own) : "", doubt = new RegExp(`${HEDGE.source}|${NEGATE.source}|${OPEN.source}`, "i").test(languageOf(said) === "hi" ? gloss(said).out : said);
  const yes = [...taps.filter((t) => t.means === "yes").map((t) => t.at), ...(many && own && !doubt ? [own] : [])], out = yes.length ? [point(yes, { list: yes.length > 1 || undefined })] : [];
  for (const { at, means } of taps) {
    const pair = about ? { spans: [...about.spans, at], quotes: [...about.quotes, slice(text, at)] } : {};
    if (means === "with") out.push(point([at], about ? { ...pair, title: about.title } : {}));
    else if (means === "full") out.push(point([at], { ...pair, excluded: true, title: "Nothing else", why: "The list is complete" }));
    else if (means === "later") out.push(point([at], { ...pair, excluded: true, title: "Not now", why: "Not now, maybe later" }));
    else if (means === "no") out.push(NEEDED.has(field) ? point([at], { label: "unclear", why: "A no, so this is still open" })
      : point([at], { ...pair, excluded: true, title: field === "payments" && !about ? "Payments and logins" : "Not needed", why: "The client said no to this" }));
    else if (means !== "yes") out.push(point([at], { label: "unclear", why: means.open }));
  }
  return out;
}

const HAVE_IT = /\b(?:do|did) you (?:\w+ )?have\b|\bhave you (?:got|already)\b|\b(?:aapke|apke) paa?s\b|आपके पास/i;
/** Do these words belong to the decision by themselves, without the question? "10 Feb" does, "me" does not. */
export function speaksOf(field: Field, words: string, kind: Kind, message: string): boolean {
  const hindi = languageOf(words, message) === "hi", said = hindi ? gloss(words).out : words;
  if (field === "functions") return CAN.test(said);
  if (field === "content" && SENDS.test(said) || field === "done" && /\b(?:changes?|revisions?|rounds?)\b/i.test(said)) return true;
  if (field === "pages" && PERSON.test(said)) return false;
  return gapIn(field, said, kind, hindi) === null || (field === "look" && COLOUR.test(said)) || (field === "payments" && HOW_TO_PAY.test(said));
}

/** What a question in a chat is about: "How many pages?", "Kab tak chahiye?" */
const TOPICS: [Field, RegExp][] = [
  ["budget", /\b(?:budget|how much (?:can|will|do) you|kitna (?:paisa|budget)|price range)\b|बजट/i],
  ["deadline", /\b(?:when|deadline|by which date|what date|how soon|kab(?: tak)?|kis date)\b|कब/i],
  ["pages", /\b(?:how many|which|what|kitne|kaun ?se|kaunse)\b[^?\n]{0,30}\b(?:pages?|sections?|screens?)\b/i],
  ["content", /\b(?:who|kaun)\b[^?\n]{0,40}\b(?:text|content|photos?|images?|write|likh\w*|copy)\b|\b(?:do you have|send me|share)\b[^?\n]{0,30}\b(?:text|content|photos?|images?)\b/i],
  ["payments", /\b(?:pay|payments?|log ?in|sign ?up|cod|upi|accounts?|register)\b/i],
  ["hosting", /\b(?:domain|hosting)\b/i],
  ["platform", /\b(?:wordpress|shopify|wix|platform|android|iphone|ios)\b/i],
  ["look", /\b(?:colou?rs?|logo|style|theme|design|look|examples?|reference)\b/i],
  ["audience", /\b(?:who (?:will|would|is going to) use|target audience|your customers)\b/i],
  ["aftercare", /\b(?:maintain|maintenance|after launch|update it|updates)\b/i],
  ["done", /\b(?:approve|sign off|final yes|finished|revisions?|rounds?)\b/i],
];

/**
 * In a chat, "yes" and "5" get their meaning from the message before them. The freelancer's words count only
 * when the client says a clear yes to them. Then both are shown: “Live by 10 Feb, ok?” “yes”.
 * `own` is the same text with only the client's words in it.
 */
export function chatAnswers(text: string, own: string, chat: Chat, client: string, kind: Kind): Point[] {
  const out: Point[] = [];
  chat.turns.forEach((turn, i) => {
    if (turn.who !== client || chat.turns[i - 1]?.who === client || !chat.turns[i - 1]) return;
    let first = i - 1;
    while (first > 0 && chat.turns[first - 1].who !== client) first--;
    const answer = slice(text, turn), [head, ...rest] = clauses(answer);
    if (!head) return;
    if (/^\s*\?/.test(answer.slice(head.end)) && answer.split(/\s+/).length < 4) return; // "ok?" asks, it does not agree
    const lead = slice(answer, head), after = rest.length ? answer.slice(head.end) : "";
    // The last thing that was asked is what the answer is about.
    const asked = chat.turns.slice(first, i).flatMap((t) => sentences(slice(text, t)).map((s) => ({ start: t.start + s.start, end: t.start + s.end + (text[t.start + s.end] === "?" ? 1 : 0) })));
    let last = asked.length - 1;
    while (last >= 0 && !/\?\s*$/.test(slice(text, asked[last]))) last--;
    const q = last >= 0 ? slice(text, asked[last]).trim() : "", topics = TOPICS.filter(([, re]) => re.test(q));
    // "Will parents pay the fees online?" "Haan online": a word from the question adds nothing to the yes. In "online or cash?" it is the answer.
    const bareLead = /\b(?:or|ya)\b|\bया\b/i.test(q) ? lead : lead.replace(/[\p{L}\p{M}]{3,}/gu, (w) => (q.toLowerCase().split(/[^\p{L}\p{M}]+/u).includes(w.toLowerCase()) ? " " : w));
    // "Yes, but not online payment" agrees to something. We cannot be sure to what, so all of it stays open.
    const but = BUT.test(after) && YES.test(lead), later = LATER.test(lead) || LATER.test(answer), yes = YES.test(lead) || YES.test(bareLead) || (YES_AND.test(lead) && !new RegExp(`${HEDGE.source}|${NEGATE.source}`, "i").test(lead) && !OPEN.test(lead)), no = later || (NO.test(lead) && !BUT.test(after));
    // "Do you have a domain?" "No" says what the client has, not what they want.
    const have = HAVE_IT.test(q) || /^\W*(?:and|aur|or)?\s*(?:a|an|any|the)?\s*(?:logo|brand colou?rs?|domain|hosting)(?: (?:name|and hosting|or hosting))?\W*$/i.test(q);
    if (no && have) {
      const field = topics[0]?.[0], place = tidy(own, turn);
      if (field === "hosting") out.push({ id: `hosting-${place.start}`, field, title: titleOf(field, kind), label: "confirmed", spans: [place], quotes: [slice(own, place)], why: "The client’s exact words", by: "rules", asked: q });
      else if (field === "content" || field === "look") out.push({ id: `${field}-${place.start}`, field, title: titleOf(field, kind), label: "unclear", spans: [place], quotes: [slice(own, place)], why: "The client does not have this yet", by: "rules", asked: q });
      return;
    }
    if (yes || no) {
      const mark = tidy(text, { start: turn.start + head.start, end: turn.start + head.end });
      // "Ok? 5 pages, live by 10 Feb" and "5 pages, live by 10 Feb. Ok?" ask about the same things.
      const parts = asked.filter((_, n) => last < 0 || n >= last - (/^\W*(?:ok(?:ay)?|right|correct|is that (?:ok|right|fine)|shall i|theek|thik|sahi)\b/i.test(slice(text, asked[last])) ? 2 : 0));
      for (const s of parts) {
        const words = slice(text, s), seen = view(words);
        for (const found of propose(seen.out)) {
          // "Do you need a blog?" is about a part of the site, not about another project.
          const p: typeof found = found.field === "project" && kind !== "other" && /^\W*(?:an? )?(?:blog|forum|newsletter|chat ?bot|online shop|shop|store)s?\W*$/i.test(found.quote) ? { ...found, field: "functions" } : found;
          if (p.field === "project") continue;
          const at = seen.back(p.at!.start, p.at!.end), r = check({ ...p, quote: words.slice(at.start, at.end), at }, words, kind);
          if (!isPoint(r) || (r.label !== "confirmed" && !(no && r.field === "payments"))) continue;
          const spans = [...r.spans.map((x) => ({ start: s.start + x.start, end: s.start + x.end })), mark], quotes = spans.map((x) => slice(text, x));
          const either = /\b(?:or|ya)\b/i.test(words);
          const base = { ...r, id: `${r.field}-${spans[0].start}`, spans, quotes, asked: words.trim() };
          if (but) out.push({ ...base, label: "unclear", excluded: undefined, title: titleOf(r.field, kind), why: "The client said yes with a “but”, so please check this one" });
          else if (either) out.push({ ...base, label: "unclear", excluded: undefined, title: titleOf(r.field, kind), why: `“${slice(text, mark)}” does not say which one` });
          else if (yes) out.push({ ...base, label: "confirmed", why: r.excluded ? r.why : "You asked, and the client said yes", agreed: true });
          else if (["functions", "payments", "platform", "aftercare", "hosting"].includes(r.field) && !r.excluded) out.push({ ...base, label: "confirmed", excluded: true, title: later ? "Not now" : "Not needed", why: later ? "You asked, and the client said later" : "You asked, and the client said no", agreed: true });
        }
      }
      // "Do you have a logo?" "Yes": there is something to go by, although a logo alone says nothing about the style.
      if (yes && !but && have && /\b(?:logo|brand(?:ing)?|colou?rs?)\b/i.test(q) && !out.some((p) => p.asked === q)) {
        const spans = [tidy(text, asked[last]), mark];
        out.push({ id: `look-${spans[0].start}`, field: "look", title: titleOf("look", kind), label: "confirmed", spans, quotes: spans.map((x) => slice(text, x)), why: "You asked, and the client said yes", by: "rules", asked: q, agreed: true });
      }
      return;
    }
    // "How many pages?" "5"
    if (topics.length !== 1 || answer.split(/\s+/).length > 14) return;
    const field = topics[0][0], title = field !== "content" || kind === "other" ? undefined : !IMAGE_PART.test(q) ? "Page text" : TEXT_PART.test(q) ? undefined : "Images";
    const r = answerPoint({ field, text: q, title }, own, turn, kind, own);
    if (r) out.push(r);
  });
  return out;
}

const GREETING = /^\W*(?:yes|haa?n|hi+|hello|hey|dear .*|good (?:morning|evening|afternoon)|thanks?(?: you)?|thank you.*|regards|namaste|here (?:are|is) .{0,30}|sure|ok(?:ay)?)[\s,.!:]*$/i;

/** Match a reply with the questions that were sent: by number, by the repeated question, or line by line, which is less sure. */
export function splitAnswers(reply: string, asked: string[]): { n: number; at: Span; sure: boolean }[] {
  const starts: { n: number; from: number; at: number }[] = [];
  asked.forEach((q, n) => {
    // The client copied the question above the answer, with or without our “You wrote …” in front.
    const s = [q, bare(q)].filter((x) => x.length > 12).map((x) => locate(x, reply)).find((x) => x);
    if (s) starts.push({ n, from: s.start, at: s.end });
  });
  if (!starts.length) {
    let want = 0;
    for (const m of reply.matchAll(/(?<=^|\n|[\s,;])(?:q|ans?(?:wer)?|no)?\.?\s?(\d{1,2})\s?[).:\-–]\s*(?=[^\s\d]|\d)/gi)) {
      const n = Number(m[1]) - 1, line = reply.lastIndexOf("\n", m.index - 1) + 1;
      // "10.30" is a time and "2-3 pages" is a range. A real number comes in order, at the start of a line or after another one.
      const first = !reply.slice(line, m.index).trim(), next = /^\s*\d/.test(reply.slice(m.index + m[0].length)) && !/\s$/.test(m[0]);
      if (n < want || n >= asked.length || next || (!first && n !== want)) continue;
      if (!first && !starts.length && n !== 0) continue;
      starts.push({ n, from: m.index, at: m.index + m[0].length });
      want = n + 1;
    }
  }
  if (starts.length) {
    starts.sort((a, b) => a.from - b.from);
    return starts.map((s, i) => {
      const at = tidy(reply, { start: s.at, end: starts[i + 1]?.from ?? reply.length });
      // "3. me", and on the next line "And please make it 6 pages": the answer ends where a new sentence starts.
      const next = slice(reply, at).search(/\n\s*\n|\n(?=(?:\S+[ \t]+){4,}\S)/);
      return { n: s.n, at: next > 0 ? { start: at.start, end: at.start + next } : at, sure: true };
    }).filter((x) => x.at.end > x.at.start);
  }
  const lines = [...reply.matchAll(/[^\n]+/g)].map((m) => ({ start: m.index, end: m.index + m[0].length })).filter((s) => !GREETING.test(slice(reply, s)));
  if (asked.length && lines.length === asked.length && (lines.length > 1 || slice(reply, lines[0]).split(/\s+/).length <= 14)) return lines.map((at, n) => ({ n, at: tidy(reply, at), sure: false }));
  return [];
}
