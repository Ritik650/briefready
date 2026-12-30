import { gloss } from "./hindi";
import { languageOf } from "./words";

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
/** Festivals that move with the moon, for 2027. The others come back on the same day. Eid can shift by a day. */
const FEASTS: [RegExp, string][] = [
  [/holi\b/, "2027-03-22"], [/eid\b/, "2027-03-10"], [/rakhi|raksha ?bandhan/, "2027-08-17"], [/ganesh|ganpati/, "2027-09-04"],
  [/navratri/, "2027-09-30"], [/dussehra|dasara/, "2027-10-09"], [/diwali|deepavali/, "2027-10-29"],
  [/christmas|xmas/, "12-25"], [/new year/, "01-01"], [/valentine/, "02-14"], [/republic day/, "01-26"], [/independence day/, "08-15"],
];

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** Written out, because 02/03 is one day in India and another in the US. */
export const dayText = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
export function dayFrom(text: string): Date | null {
  const m = text.match(/^(\d{1,2}) (\w+) (\d{4})$/), month = m ? MONTHS.indexOf(m[2]) : -1;
  return m && month >= 0 ? new Date(Number(m[3]), month, Number(m[1])) : null;
}

/**
 * "By Friday" is a real phrase, but it names no date. These are the days it can mean, so the client can tap one.
 * They are only ever offered as an answer. Nothing is filled in for the client.
 */
export function daysFor(words: string, today = new Date()): string[] {
  const said = (languageOf(words) === "hi" ? gloss(words).out : words).toLowerCase();
  const plus = (n: number, from = today) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + n), out: Date[] = [];
  const day = said.match(/\b(sun|mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?)(?:day)?s?\b/), count = said.match(/\b(\d{1,2}|an?|one|two|three|four|six)[ -](day|week|month)s?\b/), feast = FEASTS.find(([re]) => re.test(said));
  if (/\btoday\b|\btonight\b/.test(said)) out.push(today);
  else if (/\btomorrow\b/.test(said)) out.push(plus(1));
  else if (day) {
    const gap = (DAYS.indexOf(day[1].slice(0, 3)) - today.getDay() + 7) % 7 || 7;
    out.push(plus(gap), plus(gap + 7));
  } else if (count) {
    const n = Number(count[1]) || { one: 1, two: 2, three: 3, four: 4, six: 6 }[count[1]] || 1;
    out.push(count[2] === "month" ? new Date(today.getFullYear(), today.getMonth() + n, today.getDate()) : plus(n * (count[2] === "week" ? 7 : 1)));
  } else if (/\b(?:end of (?:the |this )?month|month[ -]?end)\b/.test(said)) out.push(new Date(today.getFullYear(), today.getMonth() + 1, 0));
  else if (/\bend of (?:the |this )?year\b/.test(said)) out.push(new Date(today.getFullYear(), 11, 31));
  else if (/\bnext week\b/.test(said)) { const mon = plus((8 - today.getDay()) % 7 || 7); out.push(mon, plus(4, mon)); }
  else if (/\bweekend\b/.test(said)) { const sat = plus((6 - today.getDay() + 7) % 7 || 7); out.push(sat, plus(1, sat)); }
  else if (feast) {
    const [y, m, d] = feast[1].length === 10 ? feast[1].split("-").map(Number) : [today.getFullYear(), ...feast[1].split("-").map(Number)];
    let at = new Date(y, m - 1, d);
    if (at < today && feast[1].length < 10) at = new Date(y + 1, m - 1, d);
    if (at >= today) out.push(/\bbefore\b/.test(said) ? plus(-1, at) : at);
  }
  return [...new Set(out.map(dayText))];
}
