import type { Span } from "./types";

/*
 * A voice note or a picture reaches us through an AI, so its words can be wrong before we check anything. Two models read
 * it on their own. Where they disagree on a number, a date, a "no", a "maybe" or a "later", nobody knows what the client
 * said until a person has listened or looked. Such words can never be Confirmed.
 */
export interface Doubt { at: Span; /** What the other reader made of it. Empty when it found nothing there. */ other: string }

const COUNT: Record<string, number> = {
  two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100,
  do: 2, teen: 3, tin: 3, char: 4, chaar: 4, panch: 5, paanch: 5, chah: 6, chhe: 6, chhah: 6, saat: 7, sat: 7, aath: 8, ath: 8, nau: 9, das: 10, dus: 10, gyarah: 11, barah: 12, pandrah: 15, pandra: 15, bees: 20, pachees: 25, pachis: 25, pacchis: 25, tees: 30, chalis: 40, chalees: 40, pachas: 50, pachaas: 50, sau: 100, dedh: 1.5, dhai: 2.5, adhai: 2.5,
  "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "छह": 6, "छः": 6, "सात": 7, "आठ": 8, "नौ": 9, "दस": 10, "बारह": 12, "पंद्रह": 15, "पन्द्रह": 15, "बीस": 20, "पच्चीस": 25, "तीस": 30, "चालीस": 40, "पचास": 50, "सौ": 100, "डेढ़": 1.5, "ढाई": 2.5,
};
const TIMES: [RegExp, number][] = [[/^(?:k|thousand|hazaa?r|haja+r|हज़ार|हजार)$/i, 1e3], [/^(?:lakhs?|lacs?|laakh|लाख)$/i, 1e5], [/^(?:million)$/i, 1e6], [/^(?:crores?|karod|करोड़)$/i, 1e7]];
const MONTHS = ["jan(?:uary|vari)?|जनवरी", "feb(?:ruary|ravari|rwari)?|farvari|फरवरी", "mar(?:ch)?|मार्च", "apr(?:il)?|अप्रैल", "may|मई", "june?|जून", "july?|जुलाई", "aug(?:ust)?|अगस्त", "sept?(?:ember)?|सितंबर|सितम्बर", "oct(?:ober)?|अक्टूबर", "nov(?:ember)?|नवंबर|नवम्बर", "dec(?:ember)?|दिसंबर|दिसम्बर"];
const DAYS = ["mon(?:day)?|somvar|somwar|सोमवार", "tue(?:s|sday)?|mangalvar|mangalwar|मंगलवार", "wed(?:nesday)?|budhvar|budhwar|बुधवार", "thu(?:rs|rsday)?|guruvar|guruwar|गुरुवार", "fri(?:day)?|shukravar|shukrawar|शुक्रवार", "sat(?:urday)?|shanivar|shaniwar|शनिवार", "sun(?:day)?|ravivar|raviwar|itwar|रविवार"];
const SIGNS: [RegExp, string][] = [
  [/^(?:no|not|never|without|don['’]?t|doesn['’]?t|didn['’]?t|won['’]?t|isn['’]?t|aren['’]?t|can['’]?t|cannot|nahi+n?|nahee|nhi+n?|mat|bina|bagair|नहीं|नही|मत|बिना)$/i, "no"],
  [/^(?:maybe|perhaps|probably|possibly|shaa?yad|sayad|शायद)$/i, "maybe"],
  [/^(?:later|baad|बाद)$/i, "later"],
  [/^(?:now|abhi|अभी)$/i, "now"],
  [/^(?:today|aaj|आज)$/i, "today"],
  [/^(?:tomorrow|kal|कल)$/i, "tomorrow"],
  ...MONTHS.map((m, i): [RegExp, string] => [new RegExp(`^(?:${m})$`, "i"), `month ${i + 1}`]),
  ...DAYS.map((d, i): [RegExp, string] => [new RegExp(`^(?:${d})$`, "i"), `day ${i + 1}`]),
];

const LETTERS: Record<string, string> = { क: "k", ख: "k", ग: "g", घ: "g", ङ: "n", च: "c", छ: "c", ज: "j", झ: "j", ञ: "n", ट: "t", ठ: "t", ड: "d", ढ: "d", ण: "n", त: "t", थ: "t", द: "d", ध: "d", न: "n", प: "p", फ: "f", ब: "b", भ: "b", म: "m", र: "r", ल: "l", व: "v", श: "s", ष: "s", स: "s", "ं": "n", "ँ": "n" };
/** Two people never spell Hinglish the same way: "chahiye", "chahie", "chaiye". The consonants stay. */
const bones = (w: string) => [...w.normalize("NFD").replace(/[\u0300-\u036f]/g, "")].map((c) => (/\p{Script=Devanagari}/u.test(c) ? LETTERS[c] ?? "" : c)).join("").toLowerCase()
  .replace(/[^a-z0-9]/g, "").replace(/ph/g, "f").replace(/ch/g, "c").replace(/ck|q/g, "k").replace(/c(?=[aou])/g, "k").replace(/w/g, "v").replace(/z/g, "j").replace(/x/g, "ks").replace(/(?<=.)[aeiouyh]/g, "").replace(/(.)\1+/g, "$1");

interface Word { at: Span; sign: string; bones: string; text: string }
/** Every word with its place. "25 hazaar", "25k" and "25,000" are one word each, with the same value. */
export function wordsOf(text: string): Word[] {
  const raw = [...text.matchAll(/\d+(?:[.,:]\d+)*|[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)?/gu)].map((m) => ({ text: m[0], at: { start: m.index, end: m.index + m[0].length } }));
  const out: Word[] = [];
  for (const w of raw) {
    const last = out.at(-1), near = last && text.slice(last.at.end, w.at.start), low = w.text.toLowerCase();
    const times = TIMES.find(([re]) => re.test(low))?.[1], value = last?.sign.startsWith("=") ? Number(last.sign.slice(1)) : NaN;
    if (last && times && value < 1e5 && near !== undefined && /^\s?$/.test(near)) { last.sign = `=${value * times}`; last.at.end = w.at.end; last.text = text.slice(last.at.start, w.at.end); continue; }
    // A phone number is often written in groups.
    if (last && /^\d{4,}$/.test(w.text) && /^\d[\d\s]{3,}$/.test(last.text) && near === " ") { last.sign += w.text; last.at.end = w.at.end; last.text = text.slice(last.at.start, w.at.end); continue; }
    const number = /^\d/.test(w.text) ? (/:/.test(w.text) ? w.text : String(Number(w.text.replace(/,/g, "").replace(/\.(?=.*\.)/g, "")))) : COUNT[low] !== undefined ? String(COUNT[low]) : "";
    out.push({ ...w, bones: bones(w.text), sign: number ? `=${number}` : SIGNS.find(([re]) => re.test(w.text))?.[1] ?? "" });
  }
  // "12 March", "March 12th" and "the 12th of March" are the same day.
  for (let i = 0; i < out.length; i++) {
    const day = (w?: Word) => (w && /^=(?:[1-9]|[12]\d|3[01])$/.test(w.sign) ? w.sign.slice(1) : ""), month = (w?: Word) => (w?.sign.startsWith("month ") ? w.sign.slice(6) : "");
    let j = i + 1;
    while (j < out.length && j < i + 4 && /^(?:st|nd|rd|th|of|ki|ka|ko)$/i.test(out[j].text)) j++;
    const d = day(out[i]) || day(out[j]), m = month(out[i]) || month(out[j]);
    if (!d || !m || (day(out[i]) && day(out[j])) || !(day(out[i]) || month(out[i]))) continue;
    if (/^(?:st|nd|rd|th)$/i.test(out[j + 1]?.text ?? "")) j++;
    out.splice(i, j - i + 1, { at: { start: out[i].at.start, end: out[j].at.end }, sign: `on ${d}.${m}`, bones: "", text: text.slice(out[i].at.start, out[j].at.end) });
  }
  return out;
}

/** One wrong consonant in a longer word is spelling, not another word. */
function near(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 3 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1);
}
/** "ek website" and "a website", "one page" and "1 page". */
const ONE = /^(?:1|ek|one|a|an|एक)$/i;
const alike = (a: Word, b: Word) => (a.sign || b.sign ? a.sign === b.sign || (ONE.test(a.text) && ONE.test(b.text)) : near(a.bones, b.bones) || (ONE.test(a.text) && ONE.test(b.text)));
const matters = (w: Word) => w.sign !== "" && w.sign !== "=1";

/** Compare what the first reader wrote with what the second one wrote, and return the places in the first text that nobody can be sure of. */
export function doubts(first: string, second: string): Doubt[] {
  const a = wordsOf(first), b = wordsOf(second);
  // The longest run of words that both have, in the same order.
  const best = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) best[i][j] = alike(a[i], b[j]) ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < a.length && j < b.length;) { if (alike(a[i], b[j])) pairs.push([i++, j++]); else if (best[i + 1][j] >= best[i][j + 1]) i++; else j++; }
  const out: Doubt[] = [];
  let [i, j] = [0, 0];
  for (const [x, y] of [...pairs, [a.length, b.length] as [number, number]]) {
    const mine = a.slice(i, x), theirs = b.slice(j, y);
    // A different number, date or "no". Or a stretch of words where the two heard something else altogether.
    const signs = mine.some(matters) || theirs.some(matters), long = (l: Word[]) => l.filter((w) => w.bones.length > 1).length;
    if (signs || (long(mine) > 3 && long(theirs) > 1) || (long(mine) > 5 && !theirs.length)) {
      // Only the second one heard a "no" here: the words on both sides of the gap are in doubt.
      const from = mine[0] ?? a[Math.max(0, i - 1)], to = mine.at(-1) ?? a[Math.min(a.length - 1, x)];
      if (from && to) out.push({ at: { start: Math.min(from.at.start, to.at.start), end: Math.max(from.at.end, to.at.end) }, other: theirs.length ? second.slice(theirs[0].at.start, theirs.at(-1)!.at.end) : "" });
    }
    [i, j] = [x + 1, y + 1];
  }
  return out;
}
