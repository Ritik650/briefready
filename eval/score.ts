import type { Review } from "../src/lib/types";

export type Post = { no: number; text: string; stated: Record<string, [number, number]> };
/** A label may be met under a neighbouring decision: "pay online" is a function in the labels and a payment in the app. */
const FIELDS: Record<string, string[]> = { pages: ["pages"], functions: ["functions", "payments"], content: ["content"], deadline: ["deadline"], definition_of_done: ["done"] };
const plain = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "-").padStart(4);

/** Compare reviews with the hand-made labels. */
export function score(posts: Post[], read: (p: Post) => Pick<Review, "points"> | null) {
  const names = Object.keys(FIELDS), zero = () => ({ stated: 0, found: 0, missed: 0, silent: 0, wrong: 0 });
  const by = Object.fromEntries(names.map((n) => [n, zero()])), all = zero(), notes: string[] = [];
  let shown = 0, noQuote = 0, used = 0;
  for (const post of posts) {
    const r = read(post);
    if (!r) continue;
    used++;
    const { no, text, stated } = post;
    for (const p of r.points) if (p.label !== "missing") { shown++; if (!p.quotes.length || p.quotes.some((q) => !text.includes(q))) noQuote++; }
    for (const name of names) {
      const mine = r.points.filter((p) => FIELDS[name].includes(p.field) && p.label !== "missing"), s = by[name], at = stated[name];
      const got = mine.map((p) => `«${p.quotes.join(" ")}»`).join(" ");
      if (at) {
        s.stated++;
        // The same words elsewhere in the post count too: "landing page" in the title settles the same thing.
        const wanted = plain(text.slice(at[0], at[1]));
        const hit = mine.some((p) => p.spans.some((x) => x.start < at[1] && at[0] < x.end) || p.quotes.some((q) => wanted.includes(plain(q)) || plain(q).includes(wanted)));
        if (hit) s.found++;
        else { if (!mine.length) s.missed++; notes.push(`${mine.length ? "other " : "missed"} #${no} ${name}: ${text.slice(at[0], at[1])}${got && ` -> ${got}`}`); }
      } else {
        s.silent++;
        const wrong = mine.filter((p) => p.label === "confirmed" && !p.excluded);
        if (wrong.length) { s.wrong++; notes.push(`extra  #${no} ${name}: ${wrong.map((p) => `«${p.quotes.join(" ")}»`).join(" ")}`); }
      }
    }
  }
  const row = (n: string, s: ReturnType<typeof zero>) => `${n.padEnd(20)}${String(s.stated).padStart(7)} ${String(s.found).padStart(6)} ${pct(s.found, s.stated)} ${String(s.missed).padStart(6)} ${pct(s.missed, s.stated)}    |${String(s.silent).padStart(8)} ${String(s.wrong).padStart(10)} ${pct(s.wrong, s.silent)}`;
  for (const n of names) for (const f of Object.keys(all) as (keyof typeof all)[]) all[f] += by[n][f];
  const table = [`${used} real requests`, "decision             stated  found  wrongly Missing | not stated  wrongly Confirmed", ...names.map((n) => row(n, by[n])), row("TOTAL", all), `Points shown without the client's words: ${noQuote} of ${shown}`];
  return { table, notes, all, by, shown, noQuote };
}
