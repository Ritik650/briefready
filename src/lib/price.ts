import type { Draft } from "./draft";
import { valueOf } from "./review";
import { dayFrom, dayText } from "./when";

/** "₹4,000", "4k" or "$250": the sign and the number. Null when there is no number in it. */
export function money(text: string): { sign: string; amount: number } | null {
  const m = text.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(k|thousand|hazaa?r|lakhs?|lacs?)?\b/i);
  if (!m) return null;
  const many = /^l/i.test(m[2] ?? "") ? 100_000 : m[2] ? 1000 : 1, sign = text.match(/[$€£]/)?.[0] ?? (/\busd\b|dollar/i.test(text) ? "$" : /\beur|euro/i.test(text) ? "€" : /\bgbp\b|pound/i.test(text) ? "£" : "₹");
  return { sign, amount: Number(m[1]) * many };
}
const days = (text: string) => { const n = Number(text.replace(",", ".").match(/\d+(?:\.\d+)?/)?.[0]); return n > 0 && n <= 365 ? n : 0; };
const plural = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/** The price and the new date for extra work, from the days it takes and what one day costs. Nothing is guessed: no days, no price. */
export function workOut(d: Pick<Draft, "review" | "words">, extra: { days: string; rate: string }, today = new Date()): { price?: string; date?: string } {
  const n = days(extra.days), rate = money(extra.rate), out: { price?: string; date?: string } = {};
  if (!n) return out;
  if (rate) out.price = `${rate.sign}${Math.round(rate.amount * n).toLocaleString(rate.sign === "₹" ? "en-IN" : "en-US")} more (${plural(n)})`;
  const live = agreedDay(d, today);
  if (live) out.date = dayText(new Date(live.getFullYear(), live.getMonth(), live.getDate() + Math.ceil(n)));
  return out;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** The day the client agreed to. "25 January" without a year is the next one that comes. */
export function agreedDay({ review, words }: Pick<Draft, "review" | "words">, today = new Date()): Date | null {
  const p = review.points.find((x) => x.field === "deadline" && x.label === "confirmed" && !x.excluded), value = p ? valueOf("deadline", p.quotes, words) : "", m = value.match(/^(\d{1,2})([a-z]{3})(20\d\d)?$/), month = m ? MONTHS.indexOf(m[2]) : -1;
  if (!m || month < 0) return p ? dayFrom(p.quotes[0] ?? "") : null;
  const on = (y: number) => new Date(y, month, Number(m[1]));
  return m[3] ? on(Number(m[3])) : on(today.getFullYear()) < new Date(today.getFullYear(), today.getMonth(), today.getDate()) ? on(today.getFullYear() + 1) : on(today.getFullYear());
}
