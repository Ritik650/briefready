import type { Decision, Field, Kind } from "./types";
import { COMPARE, HURRY, NUM, numbersIn, QUALITY, VAGUE } from "./words";

const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DAY = "(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?";
const rx = (s: string) => new RegExp(s, "i");
const COLOURS = "red|blue|green|black|white|gold|golden|silver|pink|purple|yellow|orange|teal|navy|maroon|beige|cream|brown|grey|gray|pastel|earthy|neutral|dark|light";
const RANGE = `${NUM}\\s*(?:-|–|to|or)\\s*${NUM}`;

export const DATE = rx(`\\b(?:\\d{1,2}\\s*(?:-|–|to)\\s*)?\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTH}|may)\\b(?:,?\\s*\\d{4})?|\\b(?:${MONTH}|may)\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?:,?\\s*\\d{4})?|\\b\\d{1,4}[/.-]\\d{1,2}[/.-]\\d{2,4}\\b|\\b(?:mid|early|late|end of|start of|beginning of|first week of|last week of)[- ](?:${MONTH}|may)\\b|\\b(?:by|before|in|till|until)\\s+${MONTH}\\b(?!\\.?\\s+\\d{1,2}(?!\\d))(?: end\\b)?|\\b(?:by|before|on)\\s+(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)\\b`);
export const DURATION = rx(`\\b(?:(?:${RANGE}|${NUM}|a|an|couple of|few)[\\s-]+(?:(?:working|business|full)\\s+)?(?:hours?|hrs?|days?|weeks?|wks?|weekends?|months?))\\b`);
export const RELATIVE = rx(`\\b(?:today(?!['’]s)|tonight|tomorrow|(?:this|next|coming)\\s+(?:week(?:end)?|month|${DAY})|(?:by|before|on|till|until|due)\\s+(?:the\\s+|on\\s+|by\\s+)?${DAY}\\b|end of (?:the |this |next )?(?:day|week|month|year))\\b`);
export const EVENT = /\b(?:diwali|deepavali|holi|eid|christmas|xmas|new year'?s?|navratri|dussehra|pongal|onam|rakhi|ganesh|ramadan|easter|black friday|valentine'?s?|festival|festive|(?:summer|winter|monsoon|hotel|wedding|admission|sale|tourist|holiday) season|wedding|exhibition|conference|opening|grand opening|semester|exams?|summer|winter|monsoon|holidays|vacations?)\b/i;

/** "Launch by Q2": three months wide. */
export const QUARTER = /\bq[1-4]\b|\b(?:first|second|third|fourth|last|this|next) quarter\b/i;
/** "I'd like to see the first draft next week" is a step on the way, not the day it must be finished. */
export const FIRST_LOOK = /\b(?:(?:first|1st|rough|initial) (?:draft|version|look|design|concept|preview|demo|mock-?up)|(?:see|show me|send me) (?:a |the |some )?(?:drafts?|demo|preview|mock-?ups?|samples?))\b/i;

export const PAGE_NAMES = "home(?:[ -]?page)?|about(?: us| me)?(?!\\s+(?:\\d|the|a|an|this|that|it|how|what|your|my|our)\\b)|(?:our )?services?|contacts?(?: us| me)?(?!\\s+(?:numbers?|details|info|information|person|forms?|buttons?)\\b)|menu|gallery|blogs?|portfolio|shop|products?|faqs?|testimonials?|(?:our )?team|careers?|pricing|events?|news|projects?|case studies|privacy(?: policy)?|terms(?: (?:and|&) conditions)?|rooms?|bookings?|courses?|admissions?|facilities|doctors?|resources|our story|reviews?|locations?|clients?|partners?|photos?|client stories|packages?|destinations?|offers?|downloads?|support";
export const LIST_OPEN = /\b(?:etc|et cetera|and so on|and more|many more|and others?|and such|and stuff|and all that|or something)\b/i;
const FEW_PAGES = /\b(?:few|some|several|multiple|multi|many|various|couple of|all|usual|basic|standard|necessary|required|relevant|different|other|additional|inner)[- ](?:\w+ ){0,2}pages?\b/i;
/** Clients say "webpage" for one page and for a whole site. */
export const WEB_PAGE = /\ba (?:\w+ ){0,3}?web ?page\b/i;
export const ONE_PAGE = /\b(?:(?:one|single|1)[- ]?page(?:r|s)?|landing page|one[- ]?pager|home ?page)\b/i;
export const PAGE_COUNT = rx(`\\b${NUM}[\\s-]*(?:\\w+\\s){0,2}?(?:pages?|pagers?|screens?)\\b`);

/** "Redesign our homepage only": the page itself is the job. "Instagram feed on the homepage" is about something else. */
export const THIS_PAGE = /\b(?:re-?)?(?:design|do|make|build|creat|develop|updat|improv|chang|refresh|fix)\w*\s+(?:(?:my|our|the|a|an|only|just|new|existing|current)\s+)*home ?page\b/i;
/** "A page where customers see the prices": named by what it is for. */
export const PAGE_FOR = /(?<!\b(?:landing|web|home|single|one|1|each|every|per|this|that|the|first|main|sales|facebook|instagram|linkedin|google) )\bpages? (?:(?:to|where|listing|showing) (?!you\b|me\b|it\b|be\b|build\b|make\b|design\b|create\b)|for (?!an?\b|the\b|my\b|our\b|your\b|us\b|me\b|it\b|this\b|that\b|each\b|every\b|all\b|now\b|free\b))\w+/i;
/** "I want to change the menu myself": the client, not a visitor, must be able to do this. */
export const SELF_EDIT = /\b(?:i|we|us|me|(?:my|our) (?:staff|team))\b[^.!?\n]{0,30}\b(?:edit|update|change|manage|upload|add|tweak|control)\b[^.!?\n]{0,60}?\b(?:(?:my|our|them)sel(?:f|ves)|on (?:my|our|their) own|easily|in (?:the )?future|over time|without (?:any |needing (?:to |a )?)?(?:cod\w+|developer|help))\b/i;

/** "We are getting married on 14 February" gives the day of the event, not the day the work is needed. */
const EVENTS = "(?:wedding|marriage|ceremony|birthday|anniversary|reception|event|exams?|exhibition|festival|fest|match|camp|workshop|seminar|webinar|meet ?up|party|tournament|concert|marathon|race|conference|hackathon|inauguration|opening|convocation|farewell|pooja|puja|function|fair)";
export const EVENT_DAY = rx(`\\b(?:getting married|${EVENTS} (?:(?:is|are|starts?) (?:on|from)?|dates?|days?|(?:on|from)(?= (?:the )?(?:\\d|${MONTH}|may\\b))))\\b|\\b${EVENTS}\\s?[,:(–-]\\s*(?=(?:\\d{1,2}|${MONTH})\\b)`);
/** "12 Feb wedding" is the day of the wedding. "Before the 12 Feb wedding" does say when it is needed. */
export const DAY_OF = new RegExp(`(?<!\\b(?:before|by|until|till)\\s+(?:(?:the|our|my)\\s+)?)(?:${DATE.source})\\s+(?:is (?:the |our |my )?)?${EVENTS}\\b`, "i");
/** "12 posts a month" says how often, not when. */
export const HOW_OFTEN = /\b\d+\+? (?:[\w-]+ ){1,3}(?:a|per|each|every) (?:day|week|month|year)\b|\b(?:per|every|each) (?:day|week|month|year)\b/i;

/** For a logo, video or poster: how many, how big, which file type. */
export const DELIVER = rx(`\\b${NUM}\\s+(?:(?!per\\b|an?\\b|each\\b|every\\b)\\w+\\s){0,2}?(?:pages?|sides?|copies|pieces|sizes|posts?|articles?|videos?|reels?|designs?|logos?|banners?|posters?|flyers?|images?|photos?|slides?|options?|versions?|concepts?|variations?|products?|cards?|illustrations?)\\b|\\b(?:${NUM}\\s*(?:-|–|to)\\s*)?${NUM}\\s*(?:words|seconds?|secs?|minutes?|mins?)\\b|\\b(?:png|svg|jpe?g|pdf|psd|mp4|eps|vector|a[345]|(?:one|two|single|double|both)[- ]sided?|bi-?lingual|in (?:english|hindi|hinglish|marathi|tamil|telugu|gujarati|bengali|kannada|malayalam|punjabi|urdu|arabic|french|spanish|german))\\b|\\b\\d{2,5}\\s?[x×]\\s?\\d{2,5}\\b`);

/** What a text, a video or a print must be like: "SEO friendly", "with subtitles". */
export const QUALITIES = /\b(?:seo|sub-?titles?|captions?|voice-?overs?|background music|animated|transparent|editable|hd|4k|high[- ]res\w*|vertical|horizontal|square|landscape|portrait|tri-?fold|bi-?fold|glossy|matte|laminated)\b/i;
export const MONEY = /(?:₹|\brs\.?|\binr|\$|\busd|€|\beur|£|\bgbp|\baed)\s?\d[\d,.]*\s?(?:k|lakhs?|lacs?|thousand|crores?|m)?\b|\b\d[\d,.]*\s?(?:k|lakhs?|lacs?|thousand|crores?|rs\.?|rupees|inr|usd|dollars|euros?|pounds|bucks)\b/i;
export const PAY = /\b(?:pay(?:ments?|ing|s)?|fees? online|online fees?|donat\w+ online|online donat\w+|collect(?:ing)? (?:the |all )?fees?|fees? collection|checkout|razorpay|stripe|paypal|upi|paytm|phonepe|gpay|google pay|cash on delivery|cod|(?:credit|debit) cards?|net ?banking|usdt|crypto)\b/i;
/** "Need payment" says that people pay, but not how. */
const PAY_HOW = /\b(?:online|on the (?:site|website|app)|gateway|checkout|razorpay|stripe|paypal|upi|paytm|phonepe|gpay|google pay|cash|cod|cards?|net ?banking|usdt|crypto|bank transfer|emi|wallets?|on (?:delivery|arrival)|(?:at|in) (?:the |our |my )?(?:check-?in|check-?out|shop|store|pick ?up|counter|reception|desk|clinic|hospital|restaurant|cafe|salon|studio|gym|hotel|hostel|property|venue|office|school|cent(?:re|er)|hall|location|door|table)|in (?:advance|person|cash)|pay(?:s|ing)? (?:(?:the|our|their|your) )?(?:driver|rider|delivery (?:boy|man|person)|shop(?:keeper)?|owner|host|staff|waiter|doctor|teacher|seller|vendor)s?|directly|when (?:they|we|you|people|customers|guests|patients|students|clients) (?:arrive|come|collect|receive|pick|check|get))\b/i;
export const LOGIN = /\b(?:log[- ]?ins?|logging in|(?<!\b(?:e-?mail|newsletter|mailing list|waitlist|waiting list) )sign(?:ing)?[- ]?(?:up|in)s?(?! forms?)|(?:user|member|student|online|event|customer|guest|patient) registrations?|registration (?:form|page)s?|(?:can|to|must|should|could) register|(?:user|customer|member|student|client) accounts?|accounts? for|(?:need|have|create|make|open|want|get)s? (?:an? |their own |own )?(?<!bank )(?<!google )accounts?(?! (?:details|number|manager))|members? (?:area|only|login|section)|membership(?! (?:plans?|fees?|prices?|pricing|cards?|options?|details))|passwords?|otps?|user profiles?)\b/i;
export const SELLS = /\b(?:order(?:s|ing)?|sell(?:s|ing)?|online (?:store|shop)|e-?commerce|buy(?:ing)?|purchas\w+|cart|checkout|donat\w+|tickets?|shopify|woocommerce|subscriptions?|bookings?|(?<!\b(?:my|our|your|his|her|their|of|the|all|some|any|new|old|audio|e|text|school|library|children['’]?s) )books?)\b/i;

const STUFF = "(?:content|copy|text|words|scripts?|(?:item |product |price |menu )?lists?|catalog(?:ue)?s?|descriptions?|articles?|images?|photos?|pictures?|pics|graphics|videos?|clips?|footage|material|assets|visuals?|details|information|narration|everything|files)";
export const SUPPLY = new RegExp(`(?:^|[.;:•\\n-]\\s*)(?:create|produce|write|source|supply)\\s+(?:(?!web|site|page|app|store|shop|design)[\\w-]+[\\s,]+(?:and\\s+)?){0,4}(?:graphics|illustrations|visual elements|visuals|images|photos|copy|content)\\b|\\b(?:i|we|you|they|he|she|client|designer|developer|writer|photographer|freelancer|my \\w+|our \\w+|(?:my|our) \\w+ \\w+(?='ll|’ll| will| can| is going))(?:'ll|’ll| will| can| need to| needs to| must| should| shall| would| are going to| am going to| is going to| already)?\\s+(?:also\\s+|then\\s+|be\\s+)?(?:provid|suppl|send|giv|shar|writ|creat|prepar|draft|tak|shoot|sourc|handl|whats ?app|e?mail|forward|attach)(?:e|es|ing|y|ies|ed|ten|s)?\\b[^.!?\\n]{0,45}?\\b${STUFF}\\b|\\b(?:i|we)(?:'ll|’ll| will| have)(?: \\w+)? upload(?:ed)?\\b[^.!?\\n]{0,30}?\\b${STUFF}\\b|\\b(?:content|copy|text|scripts?|images?|photos?|pictures|videos?|material|assets|everything|docs?|documents?|specs?)\\b[^.!?\\n]{0,30}\\b(?:(?:will be |is |are |to be )?(?:provided|supplied|sent|shared|given|ready|final(?:i[sz]ed)?|attached|enclosed|completed|written|available|done))\\b|\\b(?:design|copy|content|visuals?|text|images?|photos?)\\b(?:[,\\s]+(?:and|\\w+)){0,4}\\s+(?:is|are|has been|have been|will be)\\s+(?:\\w+\\s+)?(?:completed?|ready|done|finali[sz]ed|provided|given|supplied)\\b|\\b(?:given|provided with|receive|package of|based on) (?:\\w+\\s+){0,5}?(?:copy|content|images?|photos?|assets|text)\\b|\\b(?:have|got|already have|has)\\b(?! to\\b)[^.!?\\n]{0,30}\\b(?:content|copy|text(?! (?:back|messag|alert|remind|notif|us|me))|images?|photos?|pictures|videos?|clips?|footage|branding|material|assets)\\b|\\b(?:stock|placeholder|dummy|existing|current|same|old|ai[- ]generated|sample)\\s+(?:\\w+\\s)?(?:content|copy|text|images?|photos?|pictures|videos?)\\b|\\b(?:content|copy|text|images?|photos?|pictures|pics|videos?|material|details|logo)\\s+(?:of (?:\\w+\\s+){1,3})?(?:also\\s+|too\\s+)?(?:(?:i|we|you|(?:my|our) \\w+(?: \\w+)?)(?:'ll|’ll| will| can| shall)\\s+(?:give|send|share|provide|supply|write|take|whats ?app|e?mail|forward|bring)|(?:i|we) (?:already )?have)\\b|\\b(?:with|use|using) (?:our|my) (?:own )?(?:photos?|images?|pictures?|pics|videos?|clips|footage|content|text)\\b|\\b(?:content|copy|text|images?|photos?|pictures|videos?)\\b[^.!?\\n]{0,15}\\bcom(?:e|es|ing) from\\b(?! (?:the |a |an )?(?:api|database|feed|server|sheet|excel|instagram))|\\blorem ipsum\\b`, "i");
/** Once a phrase is known to be about text or images, these also say where it comes from. */
const SUPPLIER = /^\W*(?:text|copy|content|photos?|images?|pictures?|logo|videos?)\s*[:=–-]\s*(?!(?:none|no|not|yes|later|tbd|tbc|missing|pending|needed|required|nothing|\d)\b)[\p{L}][\p{L} '’-]{1,40}\W*$|\b(?:is|are) with (?:our|my|the) \w+|\byou (?:can |will |should |may |please |must )?(?:find|get|arrange|choose|pick|select|buy|use|do)\b|\b(?:we|i)(?: already)?(?: have|['’]ve)(?: got| already)?\b(?! (?:to|no|not|never|been)\b)|\b(?:from|on|by) (?:your|my|our) (?:side|end)\b|\b(?:need|want|arrange|provide) (?:a |an )?(?:copywriter|content writer|writer|photographer)\b|\b(?:copywriter|content writer|photographer) (?:is )?(?:needed|required)\b|\b(?:is|are) (?:all |already )?(?:ready|there|available)\b(?! (?:to|by|on|in)\b)/iu;
export const TEXT_PART = /\b(?:content|copy|text|scripts?|lists?|words|descriptions?|write[- ]?ups?|articles?|copywriting|(?<!hand)writing|material|details|narration|everything|information)\b/i;
export const IMAGE_PART = /\b(?:content|images?|photos?|photography|pictures?|pics|graphics|videos?|clips?|footage|illustrations?|visuals?|material|assets|everything|branding elements)\b/i;

export const DONE = /\b(?:approv\w*|print[- ]ready|ready (?:to|for) print(?:ing)?|signs?(?: (?:it|this|everything))?[- ]?off|final (?:yes|ok(?:ay)?|say|word|decision)|acceptance|revisions?|rounds? of (?:changes|edits|feedback)|mock-?ups?|hand(?:ed)?[- ]?(?:over|off)|source (?:files?|code)|own(?:s|ing|ership of)? (?:all |of )?(?:the |our )?(?:source )?code|final files|figma files?|psd|page ?speed|lighthouse|gtmetrix|load(?:s|ing)? (?:in|under|within|time)|pixel[- ]perfect|exact(?:ly)? (?:like|same|as|copy|replica|design)|replica(?:te)?|copy (?:the|this|of) [^.!?\n]{0,30}(?:site|website|page|design|layout)|documentation|(?:done|complete|finished|happy|over) (?:when|once|if)|consider(?:ed)? (?:it )?(?:done|complete|finished)|deliverables?|milestones?|based (?:on|off)(?: of)? (?:(?:the|our|my|a|these) )?(?:designs?|figma|mock-?ups?)|(?:final|last) (?:changes|improvements|edits|payment)|my feedback|(?:will|must|has to|needs to) (?:\w+ )?(?:test|review|check) (?:it|this|the|everything)|(?:match|follow|implement)(?:e?s|ing)? (?:the|our|my|this|these) (?:\w+ ){0,2}(?:designs?|figma|mock-?ups?|wireframes?|layouts?)|(?:accurately|faithfully|closely|exactly) (?:represent|match|follow|reflect|reproduce|copy)\w*|true to (?:the|our|my)|(?:over|above|under|below|at least) \d+(?:\.\d+)? ?(?:seconds?|secs?|points?|percent))\b|\b(?:over|above|under|below|at least) \d+(?:\.\d+)? ?%/i;

/** "Patients book, doctors approve" is something the app does. "The principal will approve" ends the work. */
export const STEP = /\b(?:doctors|patients|users|customers|admins?|teachers|parents|students|managers|staff|vendors|sellers|members|drivers|agents|moderators)\b[^.!?\n]{0,20}?\bapprov\w*(?! (?:it|this|the (?:site|website|app|design|work|final))\b)|\b\w{3,} approves\b(?! (?:it|this|everything|all|the (?:site|website|app|design|work|final))\b)|\bapprov\w* (?:bookings?|appointments?|orders?|requests?|leaves?|users?|members?|listings?|posts?|comments?|payments?|reviews?)\b/i;
const MADE = "(?:figma(?: (?:designs?|files?|links?))?|psd|adobe xd|sketch files?|designs?|mock-?ups?|wireframes?|prototypes?|layouts?)";
/** A design the client has already is where the work starts. It is the finish line only when the result must match it. */
export const GIVEN = rx(`\\b(?:i|we)(?:['’]ve| have| already have| got| will| can|['’]ll)\\b[^.!?\\n]{0,40}\\b${MADE}\\b(?!\\W+(?:(?:is|are) )?(?:totally |completely |all |fully )?(?:up to you|you|yours?)\\b)|\\b${MADE}\\b[^.!?\\n]{0,20}\\b(?:is|are|will be|(?:has|have)(?: already)? been)\\s+(?:\\w+\\s)?(?:ready|attached|done|available|provided|shared|completed?|finished|finali[sz]ed|given|sent)\\b|\\b(?:convert|turn|translat|transform|deploy)\\w*\\b[^.!?\\n]{0,60}\\b${MADE}\\b|\\bfrom (?:a |an |the |our |my )?${MADE}\\b[^.!?\\n]{0,20}\\b(?:to|into)\\b|\\b(?:figma|psd|xd|sketch) to \\w+`);
const MUST_MATCH = /\b(?:pixel[- ]perfect|exact(?:ly)?|match(?:es|ing)?|identical(?:ly)?|accurate(?:ly)?|faithful(?:ly)?|true to|same as|as per|follow(?:s|ing)?|implement(?:s|ing|ed)?|replicat\w+|based (?:on|off))\b/i;
export const IN_DESIGN = "May be in the design already, so please check";
export const NO_MATCH = "Does not say if the result must match the design";
export const NO_COPY = "Does not say if every detail must be the same";
/** "Clone it from another site": the other site says when the work is done, if every detail must be the same. */
export const CLONE = /\bclon(?:e|ed|ing)\b["”']?(?: (?:it|this|that|one))? (?:of|from) [^.!?\n]{0,40}?\b(?:web ?site|site|page|store|shop)\b/i;

export const PLATFORM = /\b(?:wordpress|elementor|woocommerce|shopify|wix|squarespace|webflow|framer|hubspot|kajabi|kartra|clickfunnels|go ?high ?level|bubble|odoo|magento|prestashop|bigcommerce|drupal|joomla|react(?: native|js|\.js)?|next\.?js|vue(?:\.?js)?|nuxt|angular|svelte|laravel|php|django|flask|fastapi|python|node(?:\.?js)?|express\.?js|ruby on rails|asp\.net|\.net|java|kotlin|swift|flutter|firebase|supabase|bootstrap|tailwind|html5?|css|mern|android|ios|iphone|notion|ghost)\b/i;
/** "Windows laptop" is clear. "Windows" alone may be what the client sells. */
const DEVICE = /\bwindows (?:\d+|laptops?|pcs?|computers?|desktops?|app|phones?)\b|\b(?:on|for|under) windows\b|\bmac(?:book|os)?\b|\blinux\b|\b(?:web|desktop) app\b|\bchrome\b|\b(?:in|on) (?:the |a |any |every )?(?:web )?browsers?\b|\bbrowser[- ]based\b|\bon the web\b|\bpower ?bi\b|\btableau\b|\blooker\b|\bairtable\b|\bgoogle sheets\b|\bexcel\b/i;
export const ANY_PLATFORM = /\b(?:any (?:platform|technology|tech|tool|framework)|(?:platform|technology|tech|stack)[^.!?\n]{0,20}(?:up to you|your choice|you (?:choose|decide)|does not matter|doesn'?t matter)|no (?:platform )?preference)\b/i;
export const AUDIENCE = /\b(?:target(?:ing|ed|s)?(?: audience| market| customers?| users?)?|audience|aimed at|(?:our |my |the )?(?:customers|users|visitors|clients|readers|buyers) are|(?:meant|intended|designed) for|for (?:kids|children|nurses|lawyers|engineers|artists|athletes|drivers|job ?seekers|shoppers|writers|musicians|photographers|designers|\w+ (?:owners|lovers|seekers)|students?|parents?|teachers?|doctors?|patients?|women|ladies|men|seniors?|the elderly|professionals|businesses|small businesses|start-?ups?|farmers?|tourists?|travell?ers?|gamers?|developers?|freelancers?|recruiters?|employees|staff|members|investors|buyers|sellers|homeowners|couples|families|teen\w*|young \w+|local \w+|(?:our|my|the) (?:(?!where|that|which|who|so|and|when)[\w-]+ ){0,3}(?:customers|clients|members|students|patients|staff|team|guests|residents|employees)|people (?:who|looking|in|living)))\b/i;
/** Words for people that say who they are: "mothers", "students", "our delivery boys". */
const PEOPLE = /\b(?:kids|children|men|women|ladies|boys|girls|teens?|adults|couples|families|parents|students?|staff|teams?|businesses|companies|start-?ups?|schools|shops|agencies|brands|patients|residents|expats|professionals|seniors|people (?:who|from|in|with|looking)|\w{3,}(?:ers|ors|ists|ants|ians|ees))\b/i;
/** "Only I will use it", "for internal use". */
const ONLY_US = /\b(?:only|just) (?:me|i|us|we|(?:my|our) \w+)\b|\b(?:i|we)(?: will|['’]ll)? (?:only )?use it\b|\b(?:internal|personal|private|own) use\b|\bfor (?:me|myself)\b/i;
/** "Our target audience" and "new customers" do not. */
const ANYONE = /\b(?:our|my|the|your|their|new|more|potential|target(?:ed|ing|s)?|existing|all|for|to|of|and|attract\w*|engag\w*|reach\w*|audience|market|customers?|users?|visitors?|clients?|members?|people|public|everyone|guests?|buyers?)\b/gi;
export const HOSTING = /\b(?:domains?(?: name)?|host (?:it|this|that|the (?:web ?site|site|app|page))|(?<!\b(?:video|event|image|file) )hosting|new host|ssl|hosted|godaddy|hostinger|bluehost|namecheap|siteground|cpanel|server)\b/i;
/** "Site is www.example.in": the domain is there already. */
const ADDRESS = /\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|in|co\.in|org|net|shop|store|edu|ac\.in)\b/i;
export const AFTERCARE = /\b(?:(?<!\b(?:pay|pays|paying|paid|collect|society|flat) )maintenance(?! (?:fees?|bills?|dues|charges?|payments?|online))|(?:will|can|to) (?:update|maintain|run) (?:it|the (?:site|website|app))|maintain(?:ed|ing)?|(?:ongoing|monthly|after[- ]sales?|post[- ]launch|technical) (?:support|updates?|changes)|support (?:after|for)|after (?:launch|delivery|it (?:is|goes) live|going live)|train(?:ing)? (?:us|me|on|for|our)|training|(?:teach|show|help) (?:me|us) (?:\w+ ){0,4}?how\b|amc|warranty|update (?:it|the site|the website|content|pages?) (?:our|my)sel(?:f|ves)|updates? (?:every|each|monthly|weekly))\b/i;
export const LOOK = /\b(?:(?:have|has|use|using|our|my|existing|current|attached|provide|send|share) (?:\w+ ){0,3}?logos?|logos? (?:is |are |and \w+ (?:is |are )?)?(?:ready|attached|done|provided|finali[sz]ed|available)|logo colou?rs?|brand(?:ing)? (?:book|guidelines?|colou?rs?|kit|identity|elements?|style|manual)|colou?rs? (?:of|from) (?:our|my|the) \w+|colou?rs?\s*:\s*\w+|colou?rs? (?:are|is|should be|like|scheme (?:is|of))\s+\w+|colou?rs? (?:only |theme )?(?:red|blue|green|black|white|gold|golden|silver|pink|purple|yellow|orange|teal|navy|maroon|beige|cream|brown|grey|gray|pastel|earthy|neutral|dark|light)\b|(?:red|blue|green|black|white|gold|golden|pink|purple|yellow|orange|teal|navy|beige|pastel|dark|light|earthy|neutral)(?: and \w+)? (?:theme|colou?rs?|background|palette|tones?|mode)|figma(?: (?:design|file|link|mock-?up)s?)?|(?:mock-?ups?|wireframes?|designs?) (?:is |are |will be |have been )?(?:ready|attached|done|provided|finali[sz]ed|supplied)|(?:have|provide|supply|send|share|follow|use) (?:\w+ ){0,3}(?:mock-?ups?|wireframes?|designs?|theme|template)|dark mode|style guide|(?:large|big|bigger) (?:text|fonts?|letters|photos?|pictures?|images?|buttons?|headings?)|white ?space|(?:fonts?|letters|text)(?: size)?(?: should be| must be| is)? (?:large|big|bigger)|(?:same|old|existing|current) (?:colou?rs?|branding|theme|logo)|(?:keep (?:the |our |my )?(?:same |current |existing |old )?|the same )(?:design|look|layout|style)|keep(?:ing)? (?:(?:the|our|my|same|current|existing|old) )*(?:colou?rs?|colou?r scheme|branding|theme|fonts?|logo))\b|#[0-9a-f]{6}\b/i;

/** Rough English from the phrase book has another word order: "photos I will send", "colour light green and white". */
const HINDI_OK: Partial<Record<Field, RegExp>> = {
  content: /\bI (?:will (?:send|write)|have)\b|\b(?:will (?:send|write|arrange|stay)|already have|is ready|you will use)\b|^\W*(?:[\p{L}\p{M}]+ ){0,2}(?:photos?|images?|pictures?|videos?|text|content|menu|list|data)(?: [\p{L}\p{M}]+)? is\W*$/iu,
  look: new RegExp(`\\bcolou?rs?\\b.*\\b(?:${COLOURS})\\b|\\b(?:${COLOURS})\\b.*\\bcolou?rs?\\b|\\blogo\\b.*\\b(?:is ready|already have|I (?:have|will send))\\b`, "i"),
  payments: /\bpay\b.*\b(?:on|at)\b|\b(?:registration|donation)\b|\bonline\b.*\bpay\b|\bpay\b.*\bonline\b|\bat the counter\b/i,
  budget: /\d+\s*(?:thousand|k|lakh|rupees|hundred)\b/i,
  aftercare: /\bmaintenance\b/i,
};
/** "Opening 12 January ko hai", "shadi 9 Feb ki hai": the word before the date is an event, so it is not the deadline. */
export const HINDI_EVENT = /\b(?:wedding|marriage|birthday|anniversary|opening|event|exams?|function|festival|Diwali|Holi|Eid)\b(?: \w+)?\W*$/i;

/** "Blue and white", as an answer or as a sentence of its own. */
const ONLY_COLOURS = new RegExp(`^\\W*(?:in |only )?(?:(?:light|dark|deep|pale|royal|sky|off)[- ])?(?:${COLOURS})(?:(?:\\s*,\\s*|\\s+(?:and|&|with|on|or)\\s+)(?:(?:light|dark|deep|pale|royal|sky|off)[- ])?(?:${COLOURS}))*\\W*$`, "i");
/** "Theme is retro" settles something. "Theme is modern" does not. */
const THEME = /\b(?:theme|style|vibe|mood|palette)\b\s*(?:is|are|should be|will be|must be|:|-)?\s*\w{3,}|\b(?!(?:good|same|this|that|some|great|best|overall|different|certain|other|your|what|which|with|have|need|want|like)\b)[a-z]{4,} (?:style|theme|look)\b/i;

const GENERIC = /\b(?:users?|provid(?:e|es|ing)|the|a|an|and|or|of|for|to|in|on|with|that|this|it|is|are|be|we|i|you|my|our|your|me|us|need|needs|want|wants|would|should|must|can|will|could|have|has|having|like|some|all|any|good|great|nice|new|fresh|more|proper|full|fully|complete|working|functional|functionalit(?:y|ies)|features?|functions?|options?|things?|stuff|necessary|required|relevant|various|different|other|important|add(?:ing)?|extra|additional|integrat(?:e|ing|ion)|implement(?:ing)?|plug-?ins?|website|web|site|sites|page|pages|apps?|application|store|design(?:ed|er|ing)?|develop(?:ed|er|ment|ing)?|build|built|building|create|creating|make|making|help|someone|looking|please|project|work|job|expert|experience[d]?|skilled?|needed|only|also|such|now|very|do|what)\b/gi;

/** What the client hopes for, or work for the builder. Neither says what people can do on the site. */
const AIM = /^\W*(?:(?:to|and|help(?:s|ing)? (?:us )?(?:to )?)\s*)?(?:(?:e-?commerce|online|digital|retail) (?:realm|industry|sector|space|world)\b|integrating content\b|attract|engag|convert|driv|boost|increas|captivat|grow|rank|generat\w+ (?:\w+ ){0,2}(?:leads|sales|traffic|interest)|ensur|configur|install|customi[sz](?:e|ing)\b|optimi[sz](?:e|ing)\b|finali[sz]|improv|enhanc|conduct|test(?:ing)?\b(?! (?:series|papers?|results?|reports?|bookings?|prep\w*))|troubleshoot|debug|custom cod(?:e|ing)|(?:effectively )?(?:showcas|promot)\w* (?:our|my|the)\b|provid\w* (?:\w+ )?information about (?:our|my|the)\b|adding (?:custom |new )(?:functionality|features|sections)|(?:creat|design|develop|build|produc|draft)\w* (?:[\w-]+ ){0,3}(?:wireframes?|prototypes?|layouts?|mock-?ups?|user flows?|brochures?|infographics?|banners?|flyers?|graphics|illustrations)\b|display\w* (?:the |our |my )?(?:brand|values?|expertise|professionalism|quality)\b|(?:build|creat|design|develop)\w* (?:the|a|our|my) (?:\w+ )?(?:web ?site|site|store|page)\b)/i;
/** A real function inside such a phrase still counts: "generate leads through a contact form". */
const REAL = /\b(?:forms?|log[- ]?in|sign[- ]?up|register|cart|checkout|pay\w*|book(?:ing)?s?|order(?:s|ing)?|search(?! engine)|filters?|chat\w*|maps?|newsletters?|downloads?|uploads?|reviews?|calendar|admin|dashboard|cms|notifications?|track(?:ing)?|analytics|multi-?lingual|languages?|gallery|blog|api|quiz\w*|calculators?|subscri\w+|can|able)\b/i;
/** "Convert leads to bookings" is a hope. "Generate leads through a contact form" names the form. */
const HOPE = /^\W*(?:to |and |help(?:s|ing)? (?:us )?(?:to )?)*(?:attract|convert|boost|increas|captivat|grow|engag|driv)\w*\b(?![\s\S]*\b(?:through|via|with|using|by)\b)/i;
/** "Replicate my site exactly" and "work the same way" point at something else, like a comparison. */
const SAME = /\b(?:replicate|duplicate|clone|copy) (?:my|our|the|this|that|an?)(?: \w+){0,2} (?:web ?site|site|page|store|app)\b|\bworks? (?:in )?the same (?:way|as)\b/i;
export const AN_AIM = "Says the aim or the work, not what the site must do";

/** Words that sound like a feature and name none: "clear navigation", "a custom layout", "easy access to information". */
const NO_FEATURE = /\b(?:navigat\w+|systems?|experiences?|layouts?|information|eas(?:y|ily)|access|third[- ]party|custom\w*|clear|sizes?|screens?|devices?|interfaces?|themes?|templates?|types?|tablets?|desktops?)\b/gi;

/** "Must work on tablets" is something anyone can check. */
const WORKS_ON = /\bworks? (?:\w+ )?on (?:\w+ ){0,3}(?:mobiles?|phones?|smart ?phones?|tablets?|ipads?|laptops?|computers?|desktops?|devices?|screens?)\b/i;
/** Is anything left once the general and the vague words are gone? */
function namesSomething(said: string): boolean {
  let rest = said;
  for (const v of VAGUE) rest = rest.replace(new RegExp(v.test.source, "gi"), " ");
  return /[\p{L}\p{M}]{3,}/u.test(rest.replace(GENERIC, " "));
}

/** "Load fast" or "be secure" is a promise to test at the end, not something people do on the site. */
export const onlyQuality = (said: string) => QUALITY.test(said) && !/[a-z]{3,}/i.test(said.replace(new RegExp(QUALITY.source, "gi"), " ").replace(/\b(?:load(?:s|ing)?|open(?:s|ing)?|runs?|speeds?|times?|performance|highly|super|very|(?:on )?(?:phones?|mobiles?|all devices))\b/gi, " ").replace(GENERIC, " "));

const PAGES_ARE = "(?:needed|make|must be|must have|required|only|max(?:imum)?|(?:in )?total|enough|please)";
/**
 * Page names inside a phrase, in order. A client may use any name ("Classes, Fees"),
 * so a short list after "pages:" or next to a well-known name counts as it stands.
 */
export function pageNames(said: string): string[] {
  const list = said
    // Spoken lists have no colon: "3 pages, home, prices and contact", "5 pages. Home, Shop and Contact", "4 pages needed, Home, Classes and Contact".
    .replace(new RegExp(`^\\W*${NUM}[\\s-]+(?:\\w+\\s){0,2}?pages?(?:\\s*,|(?:\\s+${PAGES_ARE})?\\s*[,.](?=[^.!?\\n]*(?<![\\w-])(?:${PAGE_NAMES})(?![\\w-]))|\\s+${PAGES_ARE}\\s+(?=(?:${PAGE_NAMES})\\s*,))\\s*(?:(?:they are|namely|like)\\s+)?`, "i"), "")
    .replace(/^[\s\S]*?(?:\bpages?|पेज|पन्ने)(?: [\p{L}\p{M}]+){0,3}\s*[:–-]\s*/iu, "").replace(/\s*[,;—–-]?\s*(?:\b(?:bas|sirf|chahiye|needed|only)\b|बस|सिर्फ|चाहिए|यही)[\s\S]*$/iu, "")
    .replace(/^[\s\S]*?\bpages?\b\s*(?:[:\-–(]|like|such as|including|includes?|are|will be|would be|namely)\s*/i, "")
    // "Home, Fees and Contact, these 3 pages": the count can stand at the end as well.
    .replace(new RegExp(`(?<=[\\p{L}\\p{M}])\\s*(?:,\\s*(?:(?:ye|yeh|these|it|so|total)\\s+)?|\\s(?:ye|yeh|these)\\s+)${NUM}\\s*(?:pages?|पेज)(?:\\s+(?:${PAGES_ARE}|chahiye|in all|in total|total|please))?\\W*$`, "iu"), "")
    .replace(/\([^)]*\)/g, "").replace(/terms (?:and|&) conditions/i, "Terms");
  const known = [...list.matchAll(new RegExp(`(?<![\\w-])(?:${PAGE_NAMES})(?![\\w-])`, "gi"))].map((m) => m[0].trim());
  const parts = list.split(/\s*(?:[,;\n•/+&]|\b(?:and|aur)\b|(?<=\s)और(?=\s))\s*/i).map((p) => p.replace(/^(?:the|an?|\d+[.)])\s+|[\s.):]+$/gi, "")).filter(Boolean);
  // Nobody says a comma: "4 pages needed home classes fees and contact". Four words for four pages, and one of them a well-known name.
  const spoken = said.match(new RegExp(`^\\W*(${NUM})[\\s-]+(?:\\w+\\s){0,2}?pages?(?:\\s+${PAGES_ARE})?[\\s,.:–-]+([^.!?;:\\n]+?)\\W*$`, "i")), words = spoken?.[2].split(/[\s,]+(?:(?:and|aur|or)\s+)?/i).filter(Boolean) ?? [];
  if (spoken && parts.length !== words.length && words.length > 1 && words.length === Number(numbersIn(spoken[1])[0]) && new RegExp(`(?<![\\w-])(?:${PAGE_NAMES})(?![\\w-])`, "i").test(spoken[2])) return words;
  const isList = parts.length > 1 && parts.every((p) => p.split(/\s+/).length <= 4) && (known.length > 0 || list !== said);
  return isList ? parts : known;
}

/** After "make it 6 pages": the names from before and the new ones, when together they make exactly that many. */
export function keptPages(pages: { quotes: string[]; was?: string[] }[]): string[] {
  const unique = (x: string[]) => [...new Map(x.map((n) => [n.toLowerCase().replace(/\s+pages?$/, ""), n])).values()];
  const old = pages.flatMap((p) => p.was ?? []).flatMap((q) => pageNames(q)), all = unique([...old, ...pages.flatMap((p) => p.quotes.flatMap((q) => pageNames(q)))]);
  const count = pages.flatMap((p) => p.quotes).map((q) => Number(numbersIn(q.match(PAGE_COUNT)?.[0] ?? "")[0])).filter((n) => n > 1).at(-1);
  return old.length && count === all.length ? all : [];
}

export const OWN_PAGE = "Not clear if this is a page of its own";
/** "20k or 30k", "10 Feb or 15 Feb". */
const EITHER = /\d[^.!?\n]{0,14}\bor\b[^.!?\n]{0,14}\d/i;
/** "Something nice for our restaurant": the client never says what kind of thing. */
export const NO_THING = "Does not say if it is a website, an app or something else";
/** Null when the phrase settles the decision. Otherwise a short reason why it does not. */
export function gapIn(field: Field, said: string, kind: Kind = "site", hindi = false): string | null {
  if (hindi && field === "content" && /\bwho\b/i.test(said)) return "Does not say who supplies it";
  if (hindi && HINDI_OK[field]?.test(said)) return null;
  const vague = VAGUE.find((v) => v.test.test(said))?.why;
  switch (field) {
    case "project": return null;
    case "pages": {
      if (kind === "other") return DELIVER.test(said) || QUALITIES.test(said) ? null : "Does not say how many, what size or which format";
      if (LIST_OPEN.test(said)) return "The list is left open";
      if (rx(`\\b${RANGE}[\\s-]*(?:\\w+\\s){0,2}?(?:pages?|screens?)\\b`).test(said)) return "A range, not a number";
      const names = pageNames(said), count = said.match(PAGE_COUNT);
      const n = count && !ONE_PAGE.test(count[0]) ? Number(numbersIn(count[0])[0]) : 0;
      if (n > 1 && names.length > 1 && names.length !== n) return `Says ${n} pages but names ${names.length}`;
      if (!count && /\bpages? for (?:each|every|all)\b/i.test(said)) return "Does not say how many that is";
      // "Showcasing our events" is not an Events page. "Events" and "events page" are.
      if (!count && names.length === 1 && said.trim().split(/\s+/).length > names[0].split(/\s+/).length + 1 && !(/\b(?:pages?|sections?|screens?|tabs?|home|about|contact)\b/i.test(said) || THIS_PAGE.test(said))) return OWN_PAGE;
      if (count || names.length || ONE_PAGE.test(said) || PAGE_FOR.test(said)) return null;
      if (WEB_PAGE.test(said)) return "Could mean one page or a whole site";
      if (FEW_PAGES.test(said)) return "No number or list of pages";
      // "Sponsors section" names a page that is not on our list of names. "Speaker profiles" may be one.
      const name = !vague && said.split(/\s+/).length <= 5 && !/\b(?:is|are|was|will|be)\b/i.test(said) && namesSomething(said.replace(/\b(?:sections?|screens?|tabs?|existing|current|old|same|landing)\b/gi, " "));
      if (name) return /\b(?:pages?|sections?|screens?|tabs?)\b/i.test(said) ? null : "Not clear if this is a page of its own";
      return `Does not say which ${kind === "app" ? "screens" : "pages"}`;
    }
    case "functions": {
      if (COMPARE.test(`site ${said}`) || SAME.test(said)) return "Names a site to follow, not what to copy";
      if (/^\W*(?:etc|and more|and so on)\W*$/i.test(said)) return "The list is left open";
      if (WORKS_ON.test(said)) return null;
      if (!namesSomething(said.replace(/\be-?commerce\b/i, " ").replace(new RegExp(PLATFORM.source, "gi"), " ").replace(NO_FEATURE, " "))) return vague ?? "Does not say what it must do";
      return HOPE.test(said) || (AIM.test(said) && !REAL.test(said)) ? AN_AIM : null;
    }
    case "content":
      if (GIVEN.test(said) && !TEXT_PART.test(said) && !IMAGE_PART.test(said)) return IN_DESIGN;
      return SUPPLY.test(said) || SUPPLIER.test(said) ? null : "Does not say who supplies it";
    case "deadline":
      if (EITHER.test(said) && (said.match(new RegExp(DATE.source, "gi")) ?? []).length > 1) return "Two dates, so please check which one";
      if (DATE.test(said)) return null;
      if (DURATION.test(said)) return rx(RANGE).test(said) || /\b(?:few|couple)\b/i.test(said) ? "A range, not a date" : null;
      if (RELATIVE.test(said)) return "Depends on the day it was sent";
      if (EVENT.test(said)) return "Names an event, not a date";
      if (QUARTER.test(said)) return "A quarter of the year, not a date";
      return HURRY.test(said) ? "No date given" : "Does not say when";
    case "done":
      if (STEP.test(said) && !DONE.test(said.replace(new RegExp(STEP.source, "gi"), " "))) return "A step inside the work, not how it ends";
      if (CLONE.test(said) && !MUST_MATCH.test(said)) return NO_COPY;
      if (GIVEN.test(said) && !MUST_MATCH.test(said)) return NO_MATCH;
      return DONE.test(said) || /\bdecides?\b/i.test(said) ? null : QUALITY.test(said) ? "Cannot be checked as written" : "Does not say how you will know it is finished";
    case "payments":
      if (PAY.test(said)) return PAY_HOW.test(said) ? null : "Does not say how customers will pay";
      return LOGIN.test(said) ? null : "Does not mention paying or logging in";
    case "look":
      if (COMPARE.test(`site ${said}`)) return "Names a site to follow, not what to copy";
      return LOOK.test(said) || ONLY_COLOURS.test(said) || /https?:|www\./i.test(said) || (!vague && THEME.test(said)) ? null : vague ?? "Does not say how it should look";
    case "audience":
      if (ONLY_US.test(said)) return null;
      if (!/[a-z]{3,}/i.test(said.replace(ANYONE, " "))) return "Does not say who they are";
      return AUDIENCE.test(said) || PEOPLE.test(said) ? null : "Does not say who will use it";
    case "platform": {
      if (ANY_PLATFORM.test(said)) return null;
      if (hindi && PLATFORM.test(said) && /\bon is\b|\bexisting\b|\bis now\b/i.test(said)) return "Says what is there now, not what to use";
      if (/\b(?:current(?:ly)?|existing|old|right now|at the moment|from)\b/i.test(said) && !/\bto\b/i.test(said) && PLATFORM.test(said)) return "Says what is there now, not what to use";
      if (DEVICE.test(said)) return null;
      const all = said.match(new RegExp(PLATFORM.source, "gi")) ?? [];
      if (new Set(all.map((x) => x.toLowerCase())).size > 1 && /\bor\b|\/|\beither\b/i.test(said)) return "More than one option named";
      return all.length ? null : "Does not name a platform";
    }
    case "budget": return EITHER.test(said) && numbersIn(said).length > 1 ? "Two figures, so please check which one" : MONEY.test(said) || (/budget|price|cost/i.test(said) && /\d{3,}/.test(said)) || /\b(?:for|in|under|within|around|max|up ?to|only|at|pay)\s+(?!20[2-4]\d\b)\d[\d,]{3,}\b/i.test(said) ? null : "No figure given";
    case "hosting": return HOSTING.test(said) || ADDRESS.test(said) ? null : "Does not mention a domain or hosting";
    case "aftercare": return AFTERCARE.test(said) ? null : "Does not say what happens after launch";
  }
}

interface Info { title: string; cost: number; kinds: Kind[] }
/** Cost of a wrong guess, highest first. 90+ stops work or changes the price, 50+ causes rework, the rest can wait. */
export const INFO: Record<Decision, Info> = {
  pages: { title: "Pages", cost: 100, kinds: ["site", "app", "other"] },
  functions: { title: "Must do", cost: 98, kinds: ["site", "app"] },
  content: { title: "Text and images", cost: 96, kinds: ["site", "app", "other"] },
  deadline: { title: "Deadline", cost: 94, kinds: ["site", "app", "other"] },
  done: { title: "Finish line", cost: 92, kinds: ["site", "app", "other"] },
  payments: { title: "Payments and logins", cost: 80, kinds: ["site", "app"] },
  look: { title: "Look and feel", cost: 70, kinds: ["site", "app", "other"] },
  audience: { title: "Audience", cost: 65, kinds: ["site", "app", "other"] },
  platform: { title: "Platform", cost: 60, kinds: ["site", "app"] },
  budget: { title: "Budget", cost: 55, kinds: ["site", "app", "other"] },
  hosting: { title: "Domain and hosting", cost: 30, kinds: ["site"] },
  aftercare: { title: "After launch", cost: 20, kinds: ["site", "app"] },
};
export function titleOf(field: Field, kind: Kind): string {
  if (field === "project") return "Project";
  if (field === "pages" && kind !== "site") return kind === "app" ? "Screens" : "What to deliver";
  if (field === "aftercare" && kind === "app") return "After release";
  return INFO[field].title;
}
