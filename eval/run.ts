/**
 * Scores BriefReady on 100 real client requests that were labelled by hand.
 *   python eval/reproduce.py upwork-jobs.csv    (once, inside eval/, writes posts.json)
 *   npm run eval                                 keyword rules only, no key needed
 *   npm run eval -- --ai                         with Gemini, needs GEMINI_API_KEY in .env.local (about 10 minutes on the free tier)
 *   add --limit 10 for a quick try, or -v to see every miss
 */
import fs from "node:fs";
import { model, readWithGemini } from "../src/lib/gemini";
import { review } from "../src/lib/review";
import { hideContacts } from "../src/lib/text";
import type { Point } from "../src/lib/types";

type Post = { no: number; text: string; stated: Record<string, [number, number]> };
try { process.loadEnvFile(".env.local"); } catch { /* no key file: keyword rules only */ }
const wait = (s: number) => new Promise((ok) => setTimeout(ok, s * 1000));
/** The free tier allows a few requests a minute, so wait and try again when it says stop. */
async function ask(text: string, tries = 6): Promise<Awaited<ReturnType<typeof readWithGemini>> | null> {
  try { await wait(4); return await readWithGemini(text, 40_000); }
  catch (e) {
    if (tries && /429|503/.test(String(e))) { await wait(20); return ask(text, tries - 1); }
    failed++; console.log(`AI failed: ${e}`);
    return null;
  }
}

const all100: Post[] = JSON.parse(fs.readFileSync(new URL("./posts.json", import.meta.url), "utf8"));
const limit = Number(process.argv[process.argv.indexOf("--limit") + 1]);
const posts = process.argv.includes("--limit") && limit > 0 ? all100.slice(0, limit) : all100;
const useAi = process.argv.includes("--ai"), verbose = process.argv.includes("-v");
const FIELDS: Record<string, string[]> = { pages: ["pages"], functions: ["functions", "payments"], content: ["content"], deadline: ["deadline"], definition_of_done: ["done"] };

const plain = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const score = Object.fromEntries(Object.keys(FIELDS).map((k) => [k, { stated: 0, found: 0, missed: 0, silent: 0, wrong: 0 }]));
let noQuote = 0, shown = 0, failed = 0;
for (const { no, text, stated } of posts) {
  const safe = hideContacts(text);
  const ai = useAi ? await ask(safe) : null;
  if (useAi && no % 10 === 0) console.log(`...post ${no}`);
  const { points } = review(text, ai, safe);
  for (const p of points) if (p.label !== "missing") { shown++; if (!p.quotes.length || p.quotes.some((q) => !text.includes(q))) noQuote++; }
  for (const [name, fields] of Object.entries(FIELDS)) {
    const mine = points.filter((p: Point) => fields.includes(p.field) && p.label !== "missing"), s = score[name], at = stated[name];
    if (at) {
      s.stated++;
      // The same words elsewhere in the post count too: "landing page" in the title settles the same thing.
      const wanted = plain(text.slice(at[0], at[1]));
      const hit = mine.some((p) => p.spans.some((x) => x.start < at[1] && at[0] < x.end) || p.quotes.some((q) => wanted.includes(plain(q)) || plain(q).includes(wanted)));
      if (hit) s.found++; else if (!mine.length) { s.missed++; if (verbose) console.log(`missed  #${no} ${name}: ${text.slice(at[0], at[1])}`); }
      else if (verbose) console.log(`other   #${no} ${name}: wanted «${text.slice(at[0], at[1])}» got ${mine.map((p) => `«${p.quotes.join(" ")}»`).join(" ")}`);
    } else {
      s.silent++;
      const wrong = mine.filter((p) => p.label === "confirmed" && !p.excluded);
      if (wrong.length) { s.wrong++; if (verbose) console.log(`extra   #${no} ${name}: ${wrong.map((p) => `«${p.quotes.join(" ")}»`).join(" ")}`); }
    }
  }
}
const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "-").padStart(4);
console.log(`\n${useAi ? `${model()} + quote check` : "Keyword rules only"}, ${posts.length} real requests${failed ? `, AI failed on ${failed}` : ""}`);
console.log("decision              stated  found  wrongly Missing | not stated  wrongly Confirmed");
const all = { stated: 0, found: 0, missed: 0, silent: 0, wrong: 0 };
for (const [k, s] of [...Object.entries(score), ["TOTAL", all] as const]) {
  if (s !== all) for (const f of Object.keys(all) as (keyof typeof all)[]) all[f] += s[f];
  console.log(`${k.padEnd(22)}${String(s.stated).padStart(5)} ${String(s.found).padStart(6)} ${pct(s.found, s.stated)} ${String(s.missed).padStart(6)} ${pct(s.missed, s.stated)}    |${String(s.silent).padStart(8)} ${String(s.wrong).padStart(10)} ${pct(s.wrong, s.silent)}`);
}
console.log(`Points shown with a quote that is not in the message: ${noQuote} of ${shown}`);
