/**
 * A phrase book for Hindi and Hinglish. The checks for "no", "maybe", dates, money and "who sends the photos" are
 * written for English, so a Hindi clause is first turned into rough English: "login nahi chahiye" becomes
 * "login not needed". Nobody sees that English. It only feeds the checks, and every position maps back to the
 * client's own words.
 */

const N = "(?:nahi+n?|nahee|nhi+n?|nahe|नहीं|नही)";
/** Short forms that mean "not" only in front of "chahiye": "nai chahiye", "ni chiye". */
const NX = "(?:nahi+n?|nahee|nhi+n?|nai+|ni+|na|नहीं|नही|ना|न)";
const CH = "(?:chahi?y?en?|chaiy?e+|chahie|chaie|chiye|chahye|chayie|chiey|चाहिए|चाहिये|चाहिएं)";
const H = "(?:hai+n?|hei|he|h|है|हैं)";
const ME = "(?:me|mei|mein|में)";
const LATIN_VERB = "(?:(?:add|use|include|show|share|print|call|mail|post|mention) )?(?:kar|kr|rakh|de|d|le|l|laga|da+l|bana|ban|banva|banwa|karva|karwa|krwa|dikha|jod|ho|ja|bhej|likh|chala|khol|mang|hata|badal|bech|chhap|chhod)";
const HINDI_VERB = "(?:रख|दे|ले|कर|लगा|डाल|बना|बन|बनवा|करवा|दिखा|जोड़|हो|जा|भेज|लिख|चला|खोल|हटा)";
const INF = `(?:${LATIN_VERB}n[aie]|${HINDI_VERB}(?:ना|नी|ने))`;
const IMP = `(?:${LATIN_VERB}(?:o|na|ni|ne|iye|iyega|do|dena|dijiye|den|dein)?|${HINDI_VERB}(?:ो|ना|नी|ने|ओ|िए|इए|िएगा| दो| देना| दीजिए)?)`;

const DIGITS = "०१२३४५६७८९";
const NUMBERS: Record<string, string> = {
  ek: "1", "एक": "1", do: "2", "दो": "2", teen: "3", tin: "3", "तीन": "3", char: "4", chaar: "4", "चार": "4", panch: "5", paanch: "5", pach: "5", "पांच": "5", "पाँच": "5",
  chhe: "6", cheh: "6", chhah: "6", chai: "6", "छह": "6", "छः": "6", "छे": "6", saat: "7", "सात": "7", aath: "8", aat: "8", "आठ": "8", nau: "9", "नौ": "9", das: "10", dus: "10", "दस": "10",
  barah: "12", "बारह": "12", pandrah: "15", pandra: "15", "पंद्रह": "15", "पन्द्रह": "15", bees: "20", bis: "20", "बीस": "20", pachees: "25", pachchis: "25", pacchis: "25", "पच्चीस": "25", tees: "30", tis: "30", "तीस": "30",
  chalis: "40", chalees: "40", "चालीस": "40", pachaas: "50", pachas: "50", "पचास": "50", sau: "100", "सौ": "100", dedh: "1.5", deadh: "1.5", "डेढ़": "1.5", "डेढ": "1.5", dhai: "2.5", adhai: "2.5", "ढाई": "2.5",
};
const NW = `(?:${Object.keys(NUMBERS).join("|")}|\\d+(?:[.,]\\d+)*|[${DIGITS}]+)`;
const DAYS = "(?:din|dino|dinon|dinn|day|days|दिन|दिनों)", WEEKS = "(?:hafte|hafta|haftey|hafto|hfte|week|weeks|हफ्ते|हफ्ता|हफ्तों|सप्ताह)", MONTHS = "(?:mahine|mahina|mahino|maheene|mahne|mhine|month|months|महीने|महीना|महीनों|माह)";
const UNIT = `(?:${DAYS}|${WEEKS}|${MONTHS}|ghante|ghanta|saal|baar|page|pages|pej|screen|screens|version|versions|design|designs|logo|logos|photo|photos|post|posts|video|videos|option|options|banner|banners|hazaa?r|haja+r|hajar|hzar|lakh|lac|crore|घंटे|साल|पेज|पन्ने|डिज़ाइन|डिजाइन|फोटो|वीडियो|हज़ार|हजार|लाख|करोड़)`;
const digits = (s: string) => NUMBERS[s.toLowerCase()] ?? s.replace(/[०-९]/g, (d) => String(DIGITS.indexOf(d)));

const MONTH_NAMES: [string, string][] = [
  ["जनवरी", "January"], ["फरवरी|फ़रवरी", "February"], ["मार्च", "March"], ["अप्रैल", "April"], ["मई", "May"], ["जून", "June"], ["जुलाई", "July"], ["अगस्त", "August"], ["सितंबर|सितम्बर", "September"], ["अक्टूबर|अक्तूबर", "October"], ["नवंबर|नवम्बर", "November"], ["दिसंबर|दिसम्बर", "December"],
];
const monthOf = (s: string) => MONTH_NAMES.find(([hi]) => new RegExp(`^(?:${hi})$`).test(s))?.[1] ?? s;
const MONTH = `(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|${MONTH_NAMES.map(([hi]) => hi).join("|")})`;

type Rule = [pattern: string, english: string | ((m: RegExpMatchArray) => string)];
/** Many people type "or" for "aur" (and): "Home, Classes, Fees or Contact", or at the start of a line. Between two options nobody can tell, so there it stays "or". */
const AND = /^\W*$|,[^,.!?\d]{2,30}\s$/;

/** Tried in this order at the start of every word. The first one that fits wins, so longer phrases come first. */
const PHRASES: Rule[] = [
  // --- "nahi" that refuses nothing
  [`(?:ya|या) ${N}`, "or not, not decided"],
  [`(?:ki|kya|ke|कि|क्या) ${N}(?=\\s*(?:$|[.,;!?।]|(?:pata|pta|malum|maloom|soch|abhi|aap|decide|confirm|bata|पता|सोच|अभी|आप|बता)))`, "or not, not decided"],
  [`(?:(?:abhi|ab tak|abhi tak|अभी|अभी तक) )?(?:(?:kuch|कुछ) )?(?:decide|decided|final|finali[sz]e|fix|fixed|confirm|clear|tay|pakka|soch?a|तय|पक्का|फाइनल|सोचा) ${N}(?: (?:kiya|kiye|ki|hua|hui|kar pa\\w*|किया|हुआ|हुई))?(?: ${H})?(?: (?:abhi|अभी))?`, "not decided"],
  [`(?:pata|pta|maloom|malum|idea|मालूम|पता) ${N}(?: ${H})?`, "not sure"],
  [`(?:koi|कोई) (?:dikkat|problem|issue|baat|pareshani|tension|दिक्कत|बात|परेशानी) ${N}(?: ${H})?`, "no problem"],
  [`(?:(?:koi|कोई) )?(?:jaldi|jldi|जल्दी) ${N}(?: ${H})?`, "no rush"],
  [`(?:zyada|jyada|jada|zada|ज़्यादा|ज्यादा) ${N}(?: ${H})?(?=\\s*(?:$|[.,;!?।)]|yaar|bhai|sir\\b))`, "is not much"],
  [`(?:se|से) (?:upar|uper|zyada|jyada|jada|ऊपर|ज़्यादा|ज्यादा) (?:${N}|na|mat|मत)(?: [\\p{L}\\p{M}]+)?`, "maximum"],
  [`(?:na|nahi|nhi|ना|न|नहीं) (?:ho|हो) (?:to|toh|tab|तो|तब) (?:bhi|भी)`, "even offline"],
  [`(?:na|nahi|nhi|ना|न|नहीं) (?:bhi|भी) (?:[\\p{L}\\p{M}]+ ){0,3}?(?:to|toh|tho|तो) (?:(?:bhi|भी) )?(?:chalega|theek|thik|चलेगा|ठीक)(?: ${H})?`, "optional"],

  // --- not sure, or later
  [`(?:(?:agar|yadi|अगर|यदि) )?(?:ho sake|hosake|possible ho|mumkin ho|ban sake|हो सके|संभव हो) (?:to|toh|tho|तो)|(?:agar|अगर) (?:ho sake|possible|mumkin|हो सके)`, "if possible"],
  [`(?:ho sakta|hosakta|हो सकता) ${H}|shaa?yad|shayd|sayad|shyd|शायद`, "maybe"],
  [`(?:to|toh|tho|तो) (?:(?:bhi|भी) )?(?:(?:bahut|aur|बहुत|और) )?(?:ac+h+a|aacha|badh?iya|mast|behtar|sahi|अच्छा|बढ़िया|बेहतर) (?:rahega|rhega|hoga|lagega|rahegi|hota|${H}|रहेगा|होगा|लगेगा)`, "if possible"],
  [`(?:baad|bad|phir|fir|aage|agle [a-z]+|agli baar|बाद|फिर|अगले [\\p{L}\\p{M}]+)(?: (?:${ME}|mai|main))? (?:dekhenge|dekhege|dekhte ${H}|dekh lenge|sochenge|karenge|karwayenge|karwa lenge|banayenge|banwayenge|देखेंगे|सोचेंगे|करेंगे|बनाएंगे)`, "later, not decided"],
  [`(?:baad|bad|बाद) (?:${ME}|mai|main)|baadme|badme|aage chal ?k(?:ar|e)`, "later"],
  [`(?:soch|सोच) (?:(?:rahe|raha|rahi|rhe|rha|rhi|रहे|रहा|रही)(?: (?:hu+n?|hoon|hain?|h|हूं|हूँ|हैं|है))?|(?:ke|kar|kr|के|कर) (?:bata[a-z]*|बता[\\p{L}\\p{M}]*)(?: (?:hu+n?|hoon|hain?|h|हूं|हूँ|हैं|है))?|lenge|lunga|lungi|लेंगे)|sochenge|sochna (?:hai|padega|h)|सोचेंगे|सोचना है`, "not decided"],
  [`(?:aap|tum|आप) (?:(?:hi|log|ही) )?(?:(?:bata|soch|decide kar|suggest kar|choose kar|select kar|बता|तय कर) ?(?:do|o|dena|na|iye|iyega|lena|lo|dijiye|दो|देना|दीजिए|दें|इए|ओ|ना|लो|लेना|लीजिए|ें)|(?:dekh|देख) (?:lo|lena|lijiye|लो|लेना|लीजिए)|batao|bataiye)|jais[ai] (?:aap|aapko|tumhe)(?: ko)? (?:theek|thik|sahi|ac+h+a) (?:lage|samjh[a-z]+)|aapki marzi|आपकी मर्जी`, "you decide"],

  [`(?:(?:pooch|puch|puchh|confirm kar|check kar|discuss kar|baat kar|final kar|पूछ|पूछकर) ?(?:ke|kar|के|कर)? ?)?(?:bata|btata|बता) ?(?:du+ng[ai]|doong[ai]|denge|deta hu+n?|deti hu+n?|ta hu+n?|ti hu+n?|enge|unga|ungi|ऊंगा|एंगे|देंगे|दूंगा|दूंगी)`, "not decided"],
  [`(?:dekhna|dekhni|देखना|सोचना) (?:padega|parega|pdega|पड़ेगा)`, "not decided"],
  [`(?:agar|yadi|अगर|यदि) (?:budget|time|paise|paisa|बजट|समय|पैसे) [\\p{L}\\p{M} ]{2,24}? (?:to|toh|तो)`, "if possible"],

  // --- a clear no
  [`(?:(?:ki|ka|ke|koi|bhi|की|का|के|कोई|भी) )*(?:zar+(?:oo?|u+)rat|zarurt|jar(?:oo?|u)rat|jarurt|jrurat|zrurat|need|requirement|ज़रूरत|जरूरत|आवश्यकता) ${NX}(?: ${H})?(?: (?:abhi|अभी))?`, "not needed"],
  [`(?:(?:ka|ki|ke|koi|का|की|कोई) )*(?:matlab|fayda|faida|मतलब|फायदा) ${N}(?: ${H})?`, "not needed"],
  [`(?:(?:bilkul|kuch|kuchh|koi|abhi|कुछ|कोई|अभी) )*${NX} ${CH}(?: ${H})?(?: (?:abhi|अभी))?`, "not needed"],
  [`${N} (?:hona|honi|hone|होना|होनी|होने) ${CH}`, "not wanted"],
  [`(?:(?:abhi|अभी)(?: (?:ke liye|के लिए))? )?${N} ${INF}(?: ${H}| ${CH})?`, "not wanted"],
  [`(?:(?:hi|ही) )?(?:mat|mut|मत)(?: ${IMP})?(?=\\s*(?:$|[^\\p{L}\\p{M}\\s])|\\s)`, "not wanted"],
  // "login na ho", "price na dikhe": the wish form of a no
  [`(?:na|ना|न) (?:ho|hon|rakh[eo]n?|dikhe|dikhaye|da+l[eo]n?|lagaye|lagao|aaye|aye|de|do|kar[eo]n?|mile|jaye|jaaye|ban[ae]o?|bane|हो|रखें|दिखे|दिखाएं|डालें|लगाएं|आए|करें)(?! (?:ho|to|toh|tab|bhi|हो|तो|तब|भी))`, "not wanted"],
  [`(?:pasand|psnd|पसंद) ${N}(?: ${H})?`, "not wanted"],
  [`(?:band|बंद) (?:(?:hi|ही) )?(?:rakhna|rakho|rakhiye|karo|kar do|karna|kar dena|रखना|रखो|करो|कर दो)`, "not wanted"],
  [`(?:avoid|skip|ignore) (?:kar(?:na|o|do|dena| do| dena| lena)?|kro|krna)`, "not wanted"],
  [`(?:(?:abhi|अभी) )?(?:rehne|rahne|rhne|रहने) (?:do|de|dena|dijiye|दो|दीजिए|देना)`, "not needed for now"],
  [`(?:hata|nikal|chhod|chod|हटा|छोड़|निकाल) (?:do|dena|dijiye|dein|दो|देना|दीजिए)|hata(?:na|ni|ne|o|iye)(?: ${H})?|हटाना(?: ${H})?|हटाएं|हटाओ`, "remove"],
  [`(?:ke|के) (?:bina|bagair|बिना|बगैर)`, "not wanted"],
  ["bina|bagair|बिना|बगैर", "without"],
  [`(?:(?:hamare|humare|mere|हमारे|मेरे) (?:paas|pas|पास) )?(?:(?:abhi|kuch|koi|अभी|कुछ|कोई) )*${N} ${H}(?: (?:hamare|humare|mere|हमारे|मेरे) (?:paas|pas|पास))?(?: (?:abhi|अभी))?`, "don't have"],
  [`(?:abhi|filhal|abhi to|अभी|फिलहाल)(?: (?:ke liye|के लिए))? ${N}`, "not needed for now"],
  [`${N}(?=\\s*(?:$|[.,;!?।)…]|- ))`, "not wanted"],
  [N, "not"],

  // --- who has it, who sends it
  [`(?:mere|hamare|humare|apne|hmare|मेरे|हमारे|अपने) (?:paas|pas|पास)(?: (?:pehle se|already|ready|pad[aei]|rakh[aei]|पहले से))*(?: ${H})?`, "I have"],
  [`(?:le|khareed|kharid|ले|खरीद) (?:li|liya|liye|rakh[aei]|लिया|ली|लिए|रखा|रखी)(?: (?:hai+n?|h|hu+n?|है|हैं))?`, "already have"],
  [`(?:pad[aei]|rakh[aei]|ready|taiyar|tayyar|tayar|पड़ा|पड़ी|पड़े|रखा|रखी|तैयार) ${H}`, "is ready"],
  [`(?:ho|हो) (?:chuk[aei]|gay[aei]|चुका|चुकी|चुके|गया|गई) ${H}`, "is ready"],
  [`(?:(?:main|mai|hum|ham|मैं|हम) (?:(?:khud|hi|खुद|ही) )*)?(?:(?:likh|लिख) ?(?:kar|ke|कर|के)? )(?:dungi|dunga|doong[ai]|dug[ai]|denge|dege|de dung[ai]|bhej dung[ai]|deta hu+n?|deti hu+n?|दूंगा|दूंगी|दूँगा|दूँगी|देंगे)|(?:(?:main|mai|hum|ham|मैं|हम) (?:(?:khud|hi|खुद|ही) )*)?(?:likh(?:u+n?g[ai]|oong[ai]|enge)|लिख(?:ूंगा|ूंगी|ूँगा|ूँगी|ेंगे))`, "I will write"],
  [`(?:(?:main|mai|hum|ham|मैं|हम) (?:(?:khud|hi|खुद|ही) )*)?(?:(?:send|share|whatsapp|whats app|mail|email|upload|provide|post|drive link|भेज|दे|शेयर|मेल)(?: (?:kar|kr|कर))? ?|bhej ?|de ?|la ?)?(?:du+ng[ai]|doong[ai]|dug[ai]|denge|dege|dete hai+n?|deta hu+n?|deti hu+n?|bheju+ng[ai]|bhejenge|दूंगा|दूंगी|दूँगा|दूँगी|देंगे|देंगी|भेजूंगा|भेजूंगी|भेजेंगे)`, "I will send"],
  [`(?:bhejeg[ai]|bhej deg[ai]|deg[ai]|likheg[ai]|भेजेगा|भेजेगी|देगा|देगी|लिखेगा|लिखेगी)`, "will send"],
  [`(?:likh|लिख) (?:dena|do|dijiye|dijiyega|lena|देना|दीजिए|दो)|likhna(?: (?:hai|h|hoga|padega|parega))?|likhiye|likhiyega|likhoge|likho|लिखिए|लिखिएगा|लिखना(?: (?:है|होगा|पड़ेगा))?`, "will write"],
  [`(?:arrange|design|click|khinch|record|shoot)(?: (?:kar|kr))? ?(?:dena|do|lena|lo|karna|karwana|karo|kar dena|kar do)`, "will arrange"],
  [`(?:use|istem+a+l|इस्तेमाल|यूज) (?:kar (?:lena|lo|na|lijiye|lijiyega)|karna|karo|karlo|करना|कर लेना|कर लें|करें)`, "you will use"],
  ["(?:rahega|rahegi|rahenge|रहेगा|रहेगी|रहेंगे)", "will stay"], ["donon?|दोनों", "both"],

  // --- when
  [`(${NW}) (?:tareekh|tarikh|tareek|tarik|taarikh|tarekh|तारीख)(?: (?:ko|tak|se pehle|se pahle|को|तक|से पहले))?`, (m) => `by the ${digits(m[1])}th`],
  [`(${MONTH}) (?:(?:ke|के) )?(?:end|aakhir|akhir|last|अंत|आखिर)(?: (?:tak|me|mein|तक|में))?`, (m) => `end of ${monthOf(m[1])}`],
  [`(?<!\\d\\s?)(?<!\\d(?:st|nd|rd|th) )(${MONTH}) (?:${ME}|tak|se pehle|se pahle|ke andar|तक|से पहले|के अंदर)`, (m) => `by ${monthOf(m[1])}`],
  [MONTH, (m) => monthOf(m[0])],
  [`(?:agle|अगले) ${MONTHS}`, "next month"], [`(?:agle|अगले) ${WEEKS}`, "next week"], [`(?:is|isi|इस|इसी) ${WEEKS}`, "this week"], [`(?:is|isi|इस|इसी) ${MONTHS}`, "this month"],
  ["kal|कल", "tomorrow"], ["parso|parson|परसों", "in 2 days"], ["aaj|आज", "today"],
  ["somvar|somwar|सोमवार", "on Monday"], ["mangalvar|mangalwar|मंगलवार", "on Tuesday"], ["budhvar|budhwar|बुधवार", "on Wednesday"], ["guruvar|guruwar|veervar|गुरुवार", "on Thursday"], ["shukravar|shukrawar|शुक्रवार", "on Friday"], ["shanivar|shaniwar|शनिवार", "on Saturday"], ["ravivar|raviwar|itvar|itwar|रविवार|इतवार", "on Sunday"],
  ["jitn[ai] (?:jaldi|jald) (?:ho sake|possible|ho|हो सके)|jald(?:i)? se jaldi?|जल्द से जल्द|jaldi|jldi|turant|fatafat|जल्दी|तुरंत|फटाफट", "asap"],
  ["diwali|deepavali|दिवाली|दीपावली", "Diwali"], ["holi|होली", "Holi"], ["eid|ईद", "Eid"], ["shaa?di|vivah|शादी|विवाह", "wedding"], ["udghatan|mahurat|muhurat|उद्घाटन|मुहूर्त", "opening"], ["valentine", "Valentine's"],
  [`(${NW})[ -]+(${NW})(?= ?${UNIT})`, (m) => `${digits(m[1])} to ${digits(m[2])}`],
  [`(?:ek|एक)(?= (?!(?:hi |ही )?(?:page|pej|पेज|${DAYS}|${WEEKS}|${MONTHS}|hazaa?r|haja+r|hajar|lakh|lac|हज़ार|हजार|लाख)))`, "a"],
  [`(?:${Object.keys(NUMBERS).join("|")})(?= (?:hi |ही )?${UNIT})`, (m) => digits(m[0])],
  [`[${DIGITS}]+`, (m) => digits(m[0])],
  [DAYS, "days"], [WEEKS, "weeks"], [MONTHS, "months"], ["ghante|ghanta|घंटे|घंटा", "hours"], ["saal|साल", "years"],
  ["(?:se|ke|से|के) (?:pehle|pahle|phle|pehele|pehley|पहले)", "before"], ["pehle|pahle|phle|पहले", "first"], ["(?:ke|के) (?:baad|bad|बाद)", "after"], ["tak|takk|तक", "by"], ["(?:ke|के) (?:andar|ander|अंदर)", "within"],

  // --- money
  ["hazaa?r|haja+r|hajar|hzar|hjar|hazzar|हज़ार|हजार", "thousand"], ["lakh|laakh|lac|लाख", "lakh"], ["करोड़|karod", "crore"], ["rupa?[iy]+[ae]*|rupay|रुपये|रुपए|रुपया|रूपये|रु", "rupees"],
  ["(?:ke|के) (?:aas ?paas|kareeb|karib|आसपास|आस पास|करीब)|lagbhag|kareeb|karib|takriban|लगभग|करीब", "around"], ["kam se kam|कम से कम", "at least"], ["(?:zyada|jyada|ज्यादा) se (?:zyada|jyada|ज्यादा)|zyada se zyada", "maximum"],
  ["sast[aei]|सस्ता|सस्ती|सस्ते", "cheap"], ["bajat|बजट", "budget"],

  // --- paying and logging in
  ["(?:paisa|paise|पैसा|पैसे)(?= [\\d०-९])", "budget"],
  ["(?:counter|dukaa?n|shop|clinic|office|reception) (?:pe|par|pr|पर)", "at the counter"],
  // "Form bharna" is to fill in a form, and "din bhar" is all day. Only fees are paid that way.
  ["(?:forms?|फॉर्म|फार्म|फ़ॉर्म) (?:online )?(?:bhar|भर) ?(?:enge|ega|egi|ein|en|sake|saken|sakein|sakte|na|ni|ne|kar|सकें|सके|सकते|ना|नी|कर)?", "fill in the form"], ["(?:din|raat|saal|dino|दिन|रात|साल) (?:bhar|भर)", "all day"],
  ["(?:bhar|jama kar|pay kar|भर|जमा कर) ?(?:enge|ega|egi|ein|en|sake|saken|sakein|sakte|paye|paaye|payen|na|ni|ne|सकें|सके|सकते|पाएं|ना|नी)?|bhugtan|भुगतान|पेमेंट|पेमेन्ट|paisa|paise|paiso|पैसा|पैसे", "pay"],
  ["कैश ऑन डिलीवरी", "cash on delivery"], ["nakad|नकद|कैश", "cash"], ["daan|दान", "donation"], ["लॉगिन|लॉग इन|लोगिन", "login"], ["पासवर्ड", "password"], ["ऑनलाइन", "online"], ["यूपीआई", "upi"], ["पंजीकरण|panjikaran|रजिस्ट्रेशन", "registration"],

  // --- people
  ["buzurg|bujurg|बुजुर्ग", "seniors"], ["bach+[eo]n?|bachh?on|बच्चे|बच्चों", "children"], ["vidyarthi|chhatra|chatra|विद्यार्थी|विद्यार्थियों|छात्र|छात्रों", "students"], ["mareez|mariz|marij|मरीज|मरीज़|मरीजों", "patients"], ["mahila|mahilaon|mahilaye|aurat|auraton|महिला|महिलाएं|महिलाओं", "women"], ["ladki|ladkiyan|ladkiyon|लड़कियां|लड़कियों", "girls"], ["kisan|kisano|किसान|किसानों", "farmers"], ["abhibhavak|अभिभावक", "parents"], ["mehmaan|mehman|मेहमान", "guests"], ["kharid+a+r|खरीदार", "wholesale buyers"], ["grahak|ग्राहक|ग्राहकों", "customers"], ["log|logo(?= (?:ke|ko|ka|ki|se))|logon|लोग|लोगों", "people"],
  ["main|mai|mene|maine|mujhe|mujhko|muje|meko|mereko|मैं|मैंने|मुझे", "I"], ["hum|ham|humne|hamne|humein|hume|hamein|hame|हम|हमने|हमें", "we"], ["aap|aapko|aapne|aapse|tum|tumhe|tumko|आप|आपको|आपने", "you"],
  ["mer[aie]|मेरा|मेरी|मेरे", "my"], ["ha?mar[aie]|humar[aie]|apn[aie]|हमारा|हमारी|हमारे|अपना|अपनी|अपने", "our"], ["be?he?a?n|bahan|didi|बहन|दीदी", "sister"], ["bhai(?= (?:bhej|de|likh|karega|dega))|bhaiya(?= (?:bhej|de|likh))|भाई(?= (?:भेज|दे|लिख))", "brother"], ["beti|बेटी", "daughter"], ["beta|बेटा", "son"], ["biwi|patni|पत्नी|बीवी", "wife"], ["pati|पति", "husband"], ["papa|pitaji|पापा|पिताजी", "father"], ["mummy|maa|mata ?ji|मम्मी|माताजी", "mother"], ["dost|दोस्त", "friend"],

  // --- look
  ["rang|colour|color|colours|colors|रंग|रंगों", "colour"], ["laal|lal|लाल", "red"], ["neel[aie]|नीला|नीले", "blue"], ["peel[aie]|पीला|पीले", "yellow"], ["har[aie](?= (?:rang|aur|और|colou?r|safed)|\\s*$)|हरा|हरे", "green"], ["safed|सफेद|सफ़ेद", "white"], ["kaal[aie]|काला|काले", "black"], ["gulabi|गुलाबी", "pink"], ["sunehr[aie]|sunhera|सुनहरा|सुनहरे", "gold"], ["halk[aie]|हल्का|हल्के", "light"],
  ["([A-Z][\\w&.-]+)(?: (?:ki|ka|ke) (?:site|website|app))? jais[aie]", (m) => `similar to ${m[1]}`],
  ["jais[aie](?! (?:ki|hi|bhi|aap|hum|ye|yeh|wo|log|tum))|जैसा|जैसी|जैसे", "similar to"],
  ["akshar|अक्षर", "letters"], ["bad[aei]|बड़ा|बड़े|बड़ी", "big"], ["chhot[aei]|छोटा|छोटे|छोटी", "small"], ["khul(?:e|ni|na|ne|ti|ta|te)|खुले|खुलनी|खुलना", "load"],
  ["ac+h+[aie]|aach[ai]|badh?iya|mast|zabardast|jabardast|shandaa?r|sundar|khoobsurat|khubsurat|अच्छा|अच्छी|अच्छे|बढ़िया|सुंदर|शानदार|आकर्षक", "nice"], ["आधुनिक|मॉडर्न", "modern"], ["सरल|सिंपल|saral", "simple"],

  // --- finishing and looking after it
  ["(?:approve|pass|okay|ok|final) (?:kar(?:enge|egi|ega|ungi|unga|wa lena|wana|va lena|na)|hone|karwa(?: lena)?)|मंजूरी|manzoori", "approve"], ["(?:da+l|bana) ?(?:ke|kar) (?:dena|do)|hand ?over kar(?:na|o)", "handed over"], ["dekh ?(?:kar|ke) (?:hi|ही)|देखकर (?:ही)?", "after I approve"], ["dekh ?bhaa?l|देखभाल|रखरखाव", "maintenance"],

  // --- words the checks look for, in Devanagari
  ["वेबसाइट|वेबसाईट|साइट", "website"], ["मोबाइल ऐप|मोबाइल एप", "mobile app"], ["ऐप|एप|ऐप्प", "app"], ["पेज|पन्ने|पन्ना|pej", "pages"], ["होम", "Home"], ["संपर्क|सम्पर्क|कॉन्टैक्ट", "Contact"], ["सेवाएं|सेवाएँ|सेवा|सर्विस|सर्विसेज", "Services"], ["हमारे बारे में", "About us"], ["गैलरी", "gallery"], ["फोटो|फ़ोटो|तस्वीर|तस्वीरें|तस्वीरों|tasveer|tasveere|tasveeren|foto|fotos", "photos"], ["वीडियो", "videos"], ["लोगो", "logo"], ["ब्लॉग", "blog"], ["लेख|सामग्री|कंटेंट|samagri|lekh", "text"], ["ऑर्डर", "order"], ["बुकिंग", "booking"], ["अपॉइंटमेंट", "appointment"], ["फॉर्म|फ़ॉर्म", "form"], ["कार्ट", "cart"], ["स्टोर|दुकान", "store"], ["एंड्रॉयड|एंड्राइड|एंड्रॉइड", "android"], ["आईफोन", "iphone"], ["होस्टिंग", "hosting"], ["डोमेन", "domain"],
  ["होटल", "hotel"], ["बुक", "book"], ["कमरे|कमरा", "rooms"], ["मेनू|मेन्यू", "menu"], ["मैप|नक्शा", "map"], ["बटन", "button"], ["चैट", "chat"], ["व्हाट्सएप|व्हाट्सऐप|वॉट्सऐप", "WhatsApp"], ["रिव्यू", "review"], ["सर्च|खोज", "search"], ["लिंक", "link"], ["फीस|फ़ीस", "fees"], ["डिज़ाइन|डिजाइन", "design"], ["कीमत|दाम", "price"], ["एसएमएस", "sms"], ["ईमेल", "email"],
  ["puran[aie]|पुराना|पुरानी|पुराने", "existing"],

  // --- small words that carry no decision
  [`(?:ho|hon|honge|hog[aie]|hoga|होगा|होगी|हो|हों)(?: (?:jaye|jaaye|jana|jani|jaana|जाए|जाना))?(?: ${CH})?`, "must be"], [`(?:hona|honi|hone|होना|होनी|होने)(?: ${CH})?`, "must have"], [CH, "needed"],
  [`(?:${INF})(?: ${H}| ${CH})?`, "make"], ["(?:ban|bana|banva|banwa|kar|laga|da+l|rakh|dikha|de|jod|कर|बना|लगा|डाल|रख|दिखा|दे|जोड़) (?:do|dena|dijiye|dein|lo|lena|दो|देना|दीजिए|दें)", "make"], ["karo|kijiye|karna|kro|krdo|kardo|banao|banaiye|lagao|dalo|daalo|rakho|dikhao|chalega|chalegi|chale|बनाइए|कीजिए|करें|रखें|चलेगा", "make"],
  ["(?:kar|ho|le|de|dekh|dal|कर|हो|ले|दे|देख|डाल) (?:sak[ei]n?|sakte|sakta|sakti|paye|paaye|payen|सकें|सके|सकते|पाएं)", "can do"], ["sak[eu]n?|sakte|sakta|sakti|सकें|सके|सकते|paye|paaye|पाएं", "can"],
  ["(?:ke|के) (?:liye|lie|लिए|लिये)|liye|लिए", "for"], ["aur|tatha|evam|और|तथा|एवं|व", "and"], ["ya|या", "or"], ["or", (m) => (AND.test(m.input!.slice(0, m.index)) && !/^\s+\S*\d/.test(m.input!.slice(m.index! + 2)) ? "and" : "or")], ["lekin|magar|kintu|लेकिन|मगर", "but"], ["bhi|भी", "too"], ["kaun|kon|kisne|kisko|कौन|किसको", "who"], ["kab|कब", "when"], ["kitn[aei]|कितना|कितने|कितनी", "how much"], ["kya|क्या", "what"], ["bas|sirf|keval|kewal|बस|सिर्फ|केवल", "only"], ["ek|एक", "a"], ["hi|ही", ""], ["to|toh|तो", ""], ["wal[aie]|waal[aie]|वाला|वाली|वाले", ""], ["kuch|kuchh|koi|thod[aie]|कुछ|कोई|थोड़ा", "some"], ["wagair[ae]h?|wagera|vagairah|vagera|वगैरह", "and such"],
  [ME, "in"], ["pe|par|pr|पर|पे", "on"], ["ka|ki|ke|kaa|का|की|के", "of"], ["ko|को", "to"], ["se|से", "with"], ["ne|ने", ""], [H, "is"], ["jisme|jisse|jis|jo|जिसमें|जिससे|जो", "that"], ["ye|yeh|wo|woh|vo|ये|यह|वो|वह|usme|isme|uska|iska", "it"], ["abhi|अभी|ab|अब", "now"], ["bahut|bohot|बहुत", "very"], ["nay[aei]|nai|नया|नई|नए", "new"], ["zar+oo?ri|jaroori|jaruri|zaruri|ज़रूरी|जरूरी", "needed"], ["ji|जी|bhai|bhaiya|sir|yaar|namaste|नमस्ते|सर|भाई", ""],
];

const EDGE = "(?![\\p{L}\\p{M}\\p{N}])";
const BOOK = PHRASES.map(([p, to]) => ({ re: new RegExp(`(?:${p})${EDGE}`, "iuy"), to }));
/** Most words are plain nouns. One look at the whole book rules them out quickly. */
const ANY = new RegExp(`(?:${PHRASES.map(([p]) => p).join("|")})${EDGE}`, "iuy");

export interface Gloss {
  /** Rough English for the checks. */
  out: string;
  /** Position in the client's words → position in the rough English. */
  to: (at: number, end?: boolean) => number;
  /** And back: the client's own words behind a piece of the rough English. */
  back: (start: number, end: number) => { start: number; end: number };
}

/** English stays as it is. */
export const plain = (text: string): Gloss => ({ out: text, to: (at) => at, back: (start, end) => ({ start, end }) });

const seen = new Map<string, Gloss>();
export function gloss(text: string): Gloss {
  const known = seen.get(text);
  if (known) return known;
  const parts: { a: number; b: number; x: number; y: number }[] = [];
  let out = "", at = 0;
  const put = (from: number, to: number, words: string) => { parts.push({ a: from, b: to, x: out.length, y: out.length + words.length }); out += words; };
  while (at < text.length) {
    const word = /[\p{L}\p{M}\p{N}]/u.test(text[at]);
    if (word) {
      let hit: { end: number; words: string } | null = null;
      ANY.lastIndex = at;
      if (ANY.test(text)) for (const { re, to } of BOOK) {
        re.lastIndex = at;
        const m = re.exec(text);
        if (m) { hit = { end: at + m[0].length, words: typeof to === "string" ? to : to(m) }; break; }
      }
      const end = hit?.end ?? at + text.slice(at).match(/^[\p{L}\p{M}\p{N}]+/u)![0].length;
      put(at, end, hit?.words ?? text.slice(at, end));
      at = end;
    } else { put(at, at + 1, text[at] === "।" ? "." : text[at]); at++; }
  }
  const g: Gloss = {
    out,
    to: (pos, end) => {
      const p = parts.find((q) => (end ? pos > q.a && pos <= q.b : pos >= q.a && pos < q.b));
      return !p ? (end || pos ? out.length : 0) : p.b - p.a === p.y - p.x ? p.x + pos - p.a : end ? p.y : p.x;
    },
    back: (start, end) => {
      const hit = parts.filter((q) => q.x < end && q.y > start);
      return hit.length ? { start: hit[0].a, end: hit[hit.length - 1].b } : { start: 0, end: text.length };
    },
  };
  if (seen.size > 500) seen.clear();
  seen.set(text, g);
  return g;
}
