/**
 * Vague words, most common first. The share is how many of 1,574 real website
 * requests on Upwork (February 2024) use a word from that group. See eval/README.md.
 */
export const VAGUE: { name: string; share: number; test: RegExp; why: string }[] = [
  { name: "ease", share: 26.0, test: /\b(?:user[- ]?friendly|easy[- ]to[- ](?:use|navigate)|easily navigable)\b/i, why: "Cannot be checked as written" },
  { name: "appeal", share: 23.3, test: /\b(?:visually (?:appealing|stunning|attractive|pleasing|captivating)|attractive|eye[- ]catching|catchy|good[- ]looking|(?:look|looks|looking) (?:good|great|nice|amazing)|beautiful|stunning|nice|cool|awesome|amazing|classy|(?<!\bnothing (?:too )?)fancy|stylish|bold(?! (?:text|fonts?|letters))|vibrant|gorgeous|sophisticated|impressive|funky|wow(?: factor)?|(?<=\b(?:it|should|to|that|really) )pops?|(?:luxur(?:y|ious)|fresh|new|high[- ]end|rich) (?:look|feel|style|vibe)s?)\b/i, why: "Means different things to different people" },
  { name: "flow", share: 14.3, test: /\b(?:seamless(?:ly)?|intuitive|smooth(?:ly)?)\b/i, why: "Cannot be checked as written" },
  { name: "simple", share: 12.3, test: /\b(?:simple|basic|straight ?forward|normal|standard|minimal(?:ist(?:ic)?)?|nothing (?:too )?(?:fancy|complicated|complex|crazy))\b/i, why: "Does not say what to leave out" },
  { name: "modern", share: 11.2, test: /\b(?:modern|contemporary|latest design|up[- ]to[- ]date look|trendy|futuristic)\b/i, why: "Means different things to different people" },
  { name: "unique", share: 10.4, test: /\b(?:unique|creative|innovative|stand(?:s)? out|out of the box)\b/i, why: "Means different things to different people" },
  { name: "engaging", share: 10.2, test: /\b(?:engaging|dynamic|captivating|compelling|interactive)\b/i, why: "Cannot be checked as written" },
  { name: "quality", share: 8.5, test: /\b(?:high[- ]quality|top[- ]quality|top[- ]notch|best quality|world[- ]class|premium|(?<!pixel[- ])perfect|the best|high[- ]converting|that converts?)\b/i, why: "Cannot be checked as written" },
  { name: "professional", share: 7.2, test: /\bprofessional(?:ly)?[- ](?:look\w*|website|web ?site|site|design\w*|landing|page|feel|store)\b|\b(?:look|looks|be|is|feel) (?:more )?professional\b|\bprofessional\b(?=[\s,.]*(?:and|,|$|\.))|\btrustworthy\b/i, why: "Means different things to different people" },
  { name: "clean", share: 6.2, test: /\b(?:clean|sleek|elegant|crisp)\b/i, why: "Means different things to different people" },
];

/** Promises about quality that nobody can test: how fast, how secure? */
export const QUALITY = /\b(?:(?:(?<!\b(?:it|this|done|ready|finished|launch(?:ed)?|live|start(?:ed)?|deliver(?:ed)?|very|as|super|really|cheap and|cheap &|quick and|good and) )fast|faster|fastest)(?:[- ](?:loading|website|site|app|performance))?(?! (?:turn|deliver|food|track|as|project|job|please|pls))|high[- ]performance|robust|scalable|secured?(?! (?:payment|checkout))|reliable|lightweight|bug[- ]free|error[- ]free)\b/i;

/** Time words that name no date. */
export const HURRY = /\b(?:asap|a\.s\.a\.p|(?:as|very|really|pretty|quite) (?:soon|fast|quick(?:ly)?|early)(?: as (?:possible|you can))?|urgent(?:ly)?|(?<!\b(?:loads?|loading|open|opens|run|runs|respond|responds|reply|navigate|find)\s)quickly|(?:quick|fast) (?:turn ?around|delivery|job|project|completion|start)|(?:done|finished|ready|completed?|it|this|launch(?:ed)?|live|start(?:ed)?|deliver(?:ed|y)?) (?:super |very |really |cheap (?:and|&) )?(?:fast|quick)|(?<!\b(?:from you|you|reply|respond|talk|speak|coming|back|chat|touch|discuss)\s)soon|immediately|right away|straight ?away|at the earliest|in a hurry|promptly|swiftly|(?:tight|short|strict|flexible) (?:deadline|timeline)|(?:date|deadline|timeline) (?:is |are )?(?:flexible|open|negotiable|not (?:fixed|decided))|no rush|yesterday)\b/i;

export const HEDGE = /\b(?:maybe|may be|may (?:also )?(?:want|need|add|like)|perhaps|possibly|probably|might|if possible|if you can|ideally|preferably|not (?:yet )?(?:sure|decided|certain|finali[sz]ed)|unsure|undecided|don'?t know|do not know|either|kind of|sort of|something like|some sort of|or so|later(?: on)?|eventually|in (?:the )?future|someday|open to|would be nice|nice to have|good to have|optional(?:ly)?|thinking (?:of|about)|considering|i guess|i think|we think|roughly|approx(?:imately)?|around|about(?= \d)|tbd|tbc|to be (?:decided|confirmed))\b/i;

/** Phrases that contain "no" or "not" without refusing anything. */
export const NOT_A_NO = /\b(?:no later than|no more than|not more than|not less than|no less than|no rush|no problem|no issues?|no worries|not only|not just|whether or not|can'?t wait|cannot wait|(?:don'?t|do not) (?:hesitate|worry|mind|forget)|no doubt|no matter|without (?:any |an? |the )?(?:internet|net|network|wi-?fi|(?:internet )?connection|mobile data|delays?|problems?|issues?|errors?|hassle|stress|trouble|coding|code|a developer|reloading)|not limited to|no\. ?\d|no longer)\b/gi;

export const NEGATE = /\b(?:no|not|never|without|don'?t|do not|doesn'?t|does not|didn'?t|won'?t|will not|isn'?t|is not|aren'?t|cannot|can'?t|exclude|excluding|except|skip|avoid)\b/i;

/** "Remove the blog": the quote "the blog" alone would say the opposite. */
export const REMOVE = /\b(?:remove|delete|get rid of|take (?:out|down|off))\b/i;

/** A clear refusal, as opposed to "we don't have a logo". */
export const REFUSE = /\b(?:don'?t|do not|doesn'?t|does not|won'?t|will not|didn'?t) (?:\w+ ){0,2}?(?:need|want|require|like|include|add|use|interested|touch|change|alter)\b|\b(?:no|without|exclude|excluding|skip|avoid|never|nothing (?:else|more))\b|\bnot (?:\w+ )?(?:need(?:ed)?|want(?:ed)?|require[ds]?|necessary|interested|looking for|important|include[ds]?)\b|\b(?:isn'?t|is not|aren'?t|are not) (?:\w+ )?(?:need(?:ed)?|required|necessary|wanted)\b/i;

/** "Same budget please": more work is asked for at the old price. It sets no budget and refuses nothing. */
export const SAME_PRICE = /\b(?:(?:(?:in|at|for|within|on) )?(?:the )?(?:same|current|isi|usi|wahi) (?:budget|price|cost|charges?|amount|rate|fees?|paise|paison)(?: (?:me|mein|please|rahega|rahegi|rahe|rakhna|rakhiye|hi))*|(?:no|without)(?: any)? (?:extra|additional) (?:costs?|charges?|money|fees?|paise|paisa|payment)|(?:for free|free of (?:cost|charge))|budget (?:is |will be |stays? |remains? )?(?:the )?same(?: (?:please|rahega|rahegi|rahe|rakhna|rakhiye|hi))*|(?:should|must|will|does|do|would)(?: not|n['’]?t) (?:cost|be|charge|take)(?: me| us)?(?: any(?:thing)?)? (?:extra|more)(?: (?:costs?|charges?|money))?|extra (?:paise|paisa|charge) (?:nahi|nhi|mat)[\w ]{0,14})\b/i;

export const HAVE_NOT = /\b(?:don'?t|do not|doesn'?t|does not|haven'?t|have not) (?:\w+ ){0,2}?(?:have(?! to\b)|got|own|know)\b|\b(?:have|has|got) no\b(?! (?:need|use|interest|preference|problem|issue|money|budget|time))|\b(?:no|not) (?:\w+ ){0,3}?(?:yet|so far|right now|at the moment)\b/i;

/** Names people say after "like". */
export const BRANDS = "amazon|flipkart|airbnb|uber|ola|zomato|swiggy|blinkit|facebook|instagram|netflix|youtube|tinder|myntra|apple|unacademy|linkedin|whatsapp|upwork|fiverr|meesho|paytm|bookmyshow|oyo|nykaa|udemy|spotify|zepto|bigbasket|jiomart|snapdeal|ajio|etsy|ebay|alibaba|walmart|ikea|zoho|salesforce|trello|asana|slack|canva|pinterest|tik ?tok|snapchat|reddit|quora|telegram|discord|makemytrip|goibibo|cleartrip|booking\\.com|practo|urban ?(?:company|clap)|lenskart|byju'?s|vedantu|physics ?wallah|coursera|duolingo|khan academy|olx|quikr|99acres|magicbricks|naukri|indeed|shaadi\\.com|hotstar|cred|zerodha|groww|phonepe|rapido|dominos|starbucks|nike|tesla";
const LIKE = /\blike (?:(?:here|this|that|these|the one|it is here)\s*)?[:(]?\s*(?:https?:\/\/|www\.)\S{1,160}|\blike (?!(?:an?|any|most|other|some|all|the|this|that|my|our|your) )[\w&.-]+(?:['’]s)? (?:web ?site|site|app|store|page|platform)\b|(?:(?<=\b(?:website|websites|site|app|apps|application|store|shop|platform|portal|something|design|page|marketplace|look|looks|looking|work|works|exactly|just|be|feel|feels|functionality|it)\s)like|\b(?:similar(?: functionality)? to|same as|(?:a )?clone of|inspired by|in the style of))\s+(?:the |our competitor )?((?:https?:\/\/|www\.)\S{1,160}|[\w-]+\.(?:com|in|co|org|net|io|app|ai)\b\S*|[A-Z][\w&'-]+(?:\s[A-Z][\w&'-]+)?|this (?:one|site|website|page|link)|these (?:sites|websites|pages))/;
export const COMPARE = new RegExp(`${LIKE.source}|\\b(?:an? )?similar (?:web ?site|site|app|page|one|store|shop|design|platform)\\b(?! (?:to|like)\\b)|\\blike\\s+(?:${BRANDS})\\b`, "i");

// Which language a clause is in. Hindi and Hinglish go through the phrase book in hindi.ts, anything else is left to a person.
const MARATHI = /(?<![\p{L}\p{M}])(?:आहे|आहेत|नाही|पाहिजे|नको|नकोय|आणि|साठी|हवी|हवा|हवे|करायच[\p{L}\p{M}]*|माझ[\p{L}\p{M}]*|आमच[\p{L}\p{M}]*)(?![\p{L}\p{M}])/u;
const OTHER_SCRIPT = /(?=\p{L})[^\p{Script=Latin}\p{Script=Devanagari}]/u;
/** "Want" and "do not want" in other languages, in Latin letters: Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Bengali, Punjabi, Spanish, French, German. */
const OTHER_LANGUAGE = /\b(?:vend(?:am|um|a)|ven(?:am|um)|illai?|kavali|vaddu|ledu|beku|beda|pahije|nako|aahe|joiye|nathi|lagbe|dorkar|chahida|necesit(?:o|amos)|quier(?:o|e)|queremos|tal vez|quiz[aá]s?|por favor|nous|besoin|peut-[eê]tre|nicht|vielleicht|brauche[n]?|und)\b/iu;
const HINDI = /\p{Script=Devanagari}|\b(?:donon?|sab kuch|(?:koi|kuch) bhi|(?:main|mai|hum|aap|ek) (?:khud|hi)|nahi+n?|nhi|chahi?ye?n?|chaiy?e|chahie|chiye|mujhe|mujhko|hame|hume|humein|hamein|mera|meri|apn[aie]|h[ua]mar[aie]|hain|hoga|hogi|honi|hona|karn[aie]|karo|karke|kar(?:enge|eg[ai]|ung[ai])|kar (?:do|dena|lena|sake|sakte)|aap|aapko|aapk[aie]|likh(?:n[aie]|o|iye)?|bhej(?:n[aie]|o|iye)?|padeg[ai]|dijiye|lijiye|kijiye|dekhn[aie]|bana(?:na|ni|ne|o| do| dena)|banwan[aie]|shaa?yad|sayad|(?:baad|bad) (?:me|mein)|jaldi|jais[aie]|wal[aie]|aur|bhi|liye|dunga|dungi|doong[ai]|denge|dega|degi|deta|deti|kuch|thod[aie]|sirf|dukaa?n|dikh(?:e|ana|ani|ao)|rakhn[aie]|lagan[aie]|da+ln[aie]|hazaa?r|haja+r|rupaye|mahine|hafte|tareekh|tarikh|pehle|pahle|zar+oo?rat|jarurat|purani|puran[ae]|sakte|krna|krdo|rehne|rahne|rhne|hata(?:n[aie]|o|iye| do| dena)|chhod|bina|bagair|wagair[ae]h?|wagera|vagera|kaun|kitn[aei]|kais[aei]|kahan|kyun|samajh|pasand|(?:hi|bhi) mat|mat (?:kar|lag|rakh|da+l|de|do|ban|dikh|jod|hi|ho)\w*|na (?:ho|hon|rakhe|dikhe|kare|de|aaye|lage|da+le)|(?:kar|d|l|bhej|likh|aa?|ja|ho|bana|laga|rakh|dikha|mil|chal|lag|dekh|soch|bata|khol|bech|padh|ban|da+l)(?:e?ng[ea]|og[ei]|eg[ai]|ung[ai]))\b|(?<=\w\s)(?:hai|h)(?=\s*(?:$|[.,;!?\n]))|(?<=\w\s)hai\b/iu;
/** Little words that prove nothing alone. Two of them do, or one inside a message that is in Hindi. */
const HINDI_BITS = /\b(?:ka|ki|ke|ko|se|mein|bas|kar|jo|ye|yeh|wo|woh|ek|tak|abhi|sab|kya|pe|le|ho|mere|hum|na|dono|khud|do|me|de|rang|jab|tab|wahi|yahi)\b/gi;
const WEAK = /^(?:hum|do|me|de|na)$/i;
export type Language = "en" | "hi" | "other";
export function languageOf(s: string, message = ""): Language {
  if (OTHER_SCRIPT.test(s) || MARATHI.test(s) || OTHER_LANGUAGE.test(s)) return "other";
  if (HINDI.test(s)) return "hi";
  const bits = s.match(HINDI_BITS) ?? [];
  return bits.filter((b) => !WEAK.test(b)).length > 1 || (bits.length && message && languageOf(message) === "hi") ? "hi" : "en";
}

const NUMBER_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
export const NUM = `(?:\\d+(?:[.,]\\d+)*|${Object.keys(NUMBER_WORDS).join("|")})`;
/** Every number in a piece of text, with "five" and "5" treated as the same thing. */
export const numbersIn = (s: string) =>
  (s.toLowerCase().match(new RegExp(`\\d+(?:[.,]\\d+)*|\\b(?:${Object.keys(NUMBER_WORDS).join("|")})\\b`, "g")) ?? [])
    .map((n) => String(NUMBER_WORDS[n] ?? n.replace(/,/g, "")));

/** "In a week" is 1 week and 7 days, "2 months" is 60 days or 8 weeks. None of these is a new number. */
export const daysIn = (s: string): string[] => [...s.matchAll(new RegExp(`\\b(an?|the|couple of|${NUM})[\\s-]+(?:\\w+ )?(day|week|fortnight|month|year)s?\\b`, "gi"))].flatMap((m) => {
  const n = /^(?:an?|the)$/i.test(m[1]) ? 1 : /^couple/i.test(m[1]) ? 2 : Number(numbersIn(m[1])[0]);
  return ({ day: [1], week: [1, 7], fortnight: [1, 2, 14], month: [1, 4, 30], year: [1, 12, 365] } as Record<string, number[]>)[m[2].toLowerCase()].map((x) => String(x * n));
});

const TIMES: [RegExp, number][] = [[/^(?:k|thousand)$/i, 1e3], [/^(?:lakhs?|lacs?)$/i, 1e5], [/^(?:million|m)$/i, 1e6], [/^crores?$/i, 1e7]];
/** Each number in every way it can be written: "25k" is 25 and 25000. So "25,000" for "25 thousand" is not a new number. */
export function numberForms(s: string): string[][] {
  const big = new Map<string, string>();
  for (const m of s.matchAll(/(\d[\d,]*(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d[\d,]*(?:\.\d+)?))?\s?(k|m|thousand|lakhs?|lacs?|million|crores?)\b/gi))
    for (const n of [m[1], m[2]]) if (n) big.set(n.replace(/,/g, ""), String(Number(n.replace(/,/g, "")) * TIMES.find(([re]) => re.test(m[3]))![1]));
  return numbersIn(s).map((n) => (big.has(n) ? [n, big.get(n)!] : [n]));
}
