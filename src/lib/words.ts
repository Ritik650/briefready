/**
 * Vague words, most common first. The share is how many of 1,574 real website
 * requests on Upwork (February 2024) use a word from that group. See eval/README.md.
 */
export const VAGUE: { name: string; share: number; test: RegExp; why: string }[] = [
  { name: "ease", share: 26.0, test: /\b(?:user[- ]?friendly|easy[- ]to[- ](?:use|navigate)|easily navigable)\b/i, why: "Cannot be checked as written" },
  { name: "appeal", share: 23.3, test: /\b(?:visually (?:appealing|stunning|attractive|pleasing|captivating)|attractive|eye[- ]catching|catchy|good[- ]looking|(?:look|looks|looking) (?:good|great|nice|amazing)|beautiful|stunning|nice|cool|awesome|amazing|classy|fancy)\b/i, why: "Means different things to different people" },
  { name: "flow", share: 14.3, test: /\b(?:seamless(?:ly)?|intuitive|smooth(?:ly)?)\b/i, why: "Cannot be checked as written" },
  { name: "simple", share: 12.3, test: /\b(?:simple|basic|straight ?forward|normal|standard|minimal(?:ist(?:ic)?)?)\b/i, why: "Does not say what to leave out" },
  { name: "modern", share: 11.2, test: /\b(?:modern|contemporary|latest design|up[- ]to[- ]date look|trendy|futuristic)\b/i, why: "Means different things to different people" },
  { name: "unique", share: 10.4, test: /\b(?:unique|creative|innovative|stand(?:s)? out|out of the box)\b/i, why: "Means different things to different people" },
  { name: "engaging", share: 10.2, test: /\b(?:engaging|dynamic|captivating|compelling|interactive)\b/i, why: "Cannot be checked as written" },
  { name: "quality", share: 8.5, test: /\b(?:high[- ]quality|top[- ]quality|top[- ]notch|best quality|world[- ]class|premium|perfect|the best)\b/i, why: "Cannot be checked as written" },
  { name: "professional", share: 7.2, test: /\bprofessional(?:ly)?[- ](?:look\w*|website|web ?site|site|design\w*|landing|page|feel|store)\b|\b(?:look|looks|be|is|feel) (?:more )?professional\b|\bprofessional\b(?=[\s,.]*(?:and|,|$|\.))/i, why: "Means different things to different people" },
  { name: "clean", share: 6.2, test: /\b(?:clean|sleek|elegant|crisp)\b/i, why: "Means different things to different people" },
];

/** Promises about quality that nobody can test: how fast, how secure? */
export const QUALITY = /\b(?:(?<!\b(?:it|this|done|ready|finished|very|as|super|really) )fast(?:er|est)?(?:[- ](?:loading|website|site|app|performance))?(?! (?:turn|deliver|food|track|as|project|job|please|pls))|high[- ]performance|robust|scalable|secured?(?! (?:payment|checkout))|reliable|lightweight|bug[- ]free|error[- ]free)\b/i;

/** Time words that name no date. */
export const HURRY = /\b(?:asap|a\.s\.a\.p|(?:as|very|really|pretty|quite) (?:soon|fast|quick(?:ly)?|early)(?: as (?:possible|you can))?|urgent(?:ly)?|(?<!\b(?:loads?|loading|open|opens|run|runs|respond|responds|reply|navigate|find)\s)quickly|(?:quick|fast) (?:turn ?around|delivery|job|project|completion|start)|(?:done|finished|ready|completed?|it|this|deliver(?:ed|y)?) (?:super |very |really )?(?:fast|quick)|(?<!\b(?:from you|you|reply|respond|talk|speak|coming|back|chat|touch|discuss)\s)soon|immediately|right away|straight ?away|at the earliest|in a hurry|promptly|swiftly|(?:tight|short|strict) (?:deadline|timeline)|no rush|yesterday)\b/i;

export const HEDGE = /\b(?:maybe|may be|may (?:also )?(?:want|need|add|like)|perhaps|possibly|probably|might|if possible|if you can|ideally|preferably|not (?:yet )?(?:sure|decided|certain|finali[sz]ed)|unsure|undecided|don'?t know|do not know|either|kind of|sort of|something like|some sort of|or so|later(?: on)?|eventually|in (?:the )?future|someday|open to|would be nice|nice to have|good to have|optional(?:ly)?|thinking (?:of|about)|considering|i guess|i think|we think|roughly|approx(?:imately)?|around|about(?= \d)|tbd|tbc|to be (?:decided|confirmed))\b/i;

/** Phrases that contain "no" or "not" without refusing anything. */
export const NOT_A_NO = /\b(?:no later than|no more than|not more than|not less than|no less than|no rush|no problem|no issues?|no worries|not only|not just|whether or not|can'?t wait|cannot wait|(?:don'?t|do not) (?:hesitate|worry|mind|forget)|no doubt|no matter|not limited to|no\. ?\d|no longer)\b/gi;

export const NEGATE = /\b(?:no|not|never|without|don'?t|do not|doesn'?t|does not|didn'?t|won'?t|will not|isn'?t|is not|aren'?t|cannot|can'?t|exclude|excluding|except|skip|avoid)\b/i;

/** A clear refusal, as opposed to "we don't have a logo". */
export const REFUSE = /\b(?:don'?t|do not|doesn'?t|does not|won'?t|will not|didn'?t) (?:\w+ ){0,2}?(?:need|want|require|like|include|add|use|interested)\b|\b(?:no|without|exclude|excluding|skip|avoid|never)\b|\bnot (?:\w+ )?(?:need(?:ed)?|want(?:ed)?|require[ds]?|necessary|interested|looking for|important|include[ds]?)\b|\b(?:isn'?t|is not|aren'?t|are not) (?:\w+ )?(?:need(?:ed)?|required|necessary|wanted)\b/i;

export const HAVE_NOT = /\b(?:don'?t|do not|doesn'?t|does not|haven'?t|have not) (?:\w+ ){0,2}?(?:have|got|own|know)\b|\b(?:no|not) (?:\w+ ){0,3}?(?:yet|so far|right now|at the moment)\b/i;

export const COMPARE = /\blike (?!(?:an?|any|most|other|some|all|the|this|that|my|our|your) )[\w&.-]+(?:['’]s)? (?:web ?site|site|app|store|page|platform)\b|(?:(?<=\b(?:website|websites|site|app|apps|application|store|shop|platform|portal|something|design|page|marketplace|look|looks|looking|work|works|exactly|just|be|feel|feels|functionality|it)\s)like|\b(?:similar(?: functionality)? to|same as|(?:a )?clone of|inspired by|in the style of))\s+(?:the |our competitor )?((?:https?:\/\/|www\.)\S+|[\w-]+\.(?:com|in|co|org|net|io|app|ai)\b\S*|[A-Z][\w&'-]+(?:\s[A-Z][\w&'-]+)?|this (?:one|site|website|page|link)|these (?:sites|websites|pages)|amazon|flipkart|airbnb|uber|ola|zomato|swiggy|blinkit|facebook|instagram|netflix|youtube|tinder|myntra|apple|unacademy|linkedin|whatsapp|upwork|fiverr|meesho|paytm|bookmyshow|oyo|nykaa|udemy|spotify)|\blike\s+(?:amazon|flipkart|airbnb|uber|ola|zomato|swiggy|blinkit|facebook|instagram|netflix|youtube|tinder|myntra|apple|unacademy|linkedin|whatsapp|upwork|fiverr|meesho|paytm|bookmyshow|oyo|nykaa|udemy|spotify)\b/i;

/** Letters that are not Latin, or common words of romanised Hindi and a few other languages. */
const OTHER_LANGUAGE = /(?=\p{L})\P{Script=Latin}|\b(?:nahi+n?|nhi|chahiy?e|chaiy?e|chiye|mujhe|mujhko|humko|hume|hum?ein|hamein|mera|meri|apna|apni|apne|hamar[aie]|hain|hoga|hogi|karn[aie]|karo|karke|banani|banwan[aie]|shayad|baad (?:me|mein)|jaldi|jais[aie]|wal[aie]|aur|bhi|liye|dunga|doonga|denge|dega|degi|kuch|thod[aie]|sirf|dukaa?n|necesit(?:o|amos)|quier(?:o|e)|queremos|tal vez|quiz[aá]s?|por favor|nous|besoin|peut-[eê]tre|nicht|vielleicht|brauche[n]?|und)\b|(?<=\w\s)hai\b/iu;
/** Our "maybe" and "not" checks read English. Anywhere else a refusal could hide, so nothing there may be Confirmed. */
export const notEnglish = (s: string) => OTHER_LANGUAGE.test(s);

const NUMBER_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
export const NUM = `(?:\\d+(?:[.,]\\d+)*|${Object.keys(NUMBER_WORDS).join("|")})`;
/** Every number in a piece of text, with "five" and "5" treated as the same thing. */
export const numbersIn = (s: string) =>
  (s.toLowerCase().match(new RegExp(`\\d+(?:[.,]\\d+)*|\\b(?:${Object.keys(NUMBER_WORDS).join("|")})\\b`, "g")) ?? [])
    .map((n) => String(NUMBER_WORDS[n] ?? n.replace(/,/g, "")));
