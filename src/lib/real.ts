import type { Field, Review } from "./types";

/** 250 real requests from Upwork, each labelled before this app read it (eval/*.csv). `settled`: how many of them settle a point. `spread`: how many settle none, one, two… of the five. A test counts them again. */
export const REAL = { total: 250, settled: { pages: 79, functions: 133, content: 61, deadline: 41, done: 43 }, spread: [51, 96, 62, 28, 12, 1] } as const;
export type Counted = keyof typeof REAL.settled;
const SAYS: Record<Counted, string> = {
  pages: "do not say which pages", functions: "do not say what it must do", content: "do not say who sends the text and the images",
  deadline: "give no clear date", done: "do not say when it is finished",
};
/** The labels count "pay online" as something the site must do. */
const PART_OF: Partial<Record<Field, Counted>> = { pages: "pages", functions: "functions", payments: "functions", content: "content", deadline: "deadline", done: "done" };

export interface Compared { settled: number; /** Of 250 real requests, how many settle fewer of the five. */ fewer: number; open: { field: Counted; says: string; percent: number }[] }
/** How this message compares with real ones. Only for sites and apps, because that is what we counted. */
export function compared({ kind, points }: Pick<Review, "kind" | "points">): Compared | null {
  if (kind === "other") return null;
  const here = new Set(points.filter((p) => p.label === "confirmed" && !p.excluded).map((p) => PART_OF[p.field]).filter((f) => f !== undefined));
  const open = (Object.keys(REAL.settled) as Counted[]).filter((f) => !here.has(f)).map((field) => ({ field, says: SAYS[field], percent: Math.round((100 * (REAL.total - REAL.settled[field])) / REAL.total) }));
  return { settled: here.size, fewer: REAL.spread.slice(0, here.size).reduce((a, b) => a + b, 0), open: open.sort((a, b) => b.percent - a.percent) };
}
/** One sentence, with nothing in it that we did not count. */
export function comparedText({ settled, fewer }: Compared): string {
  if (settled === 0) return `None of the 5 points we count is settled here. ${REAL.spread[0]} of ${REAL.total} real requests start the same way.`;
  if (settled === 5) return `All 5 points we count are settled here. Only ${REAL.spread[5]} of ${REAL.total} real requests does that.`;
  return `${settled} of the 5 points we count ${settled === 1 ? "is" : "are"} settled here. ${Math.round((100 * fewer) / REAL.total)}% of real requests settle fewer.`;
}
