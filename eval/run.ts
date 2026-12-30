/**
 * Scores BriefReady on real client requests that were labelled before it read them.
 *   python eval/reproduce.py upwork-jobs.csv    (once, inside eval/, writes posts.json)
 *   npm run eval                                 keyword rules only, no key needed
 *   npm run eval -- --ai                         with Gemini, needs GEMINI_API_KEY in .env.local (about 10 minutes on the free tier)
 *   add --second, --third or --fourth for the 50 newer requests in each, --limit 10 for a quick try, or -v to see every miss
 */
import fs from "node:fs";
import { model, readWithGemini } from "../src/lib/gemini";
import { review } from "../src/lib/review";
import { hideContacts } from "../src/lib/text";
import type { Review } from "../src/lib/types";
import { type Post, score } from "./score";

try { process.loadEnvFile(".env.local"); } catch { /* no key file: keyword rules only */ }
const wait = (s: number) => new Promise((ok) => setTimeout(ok, s * 1000));
let failed = 0;
/** The free tier allows a few requests a minute, so wait and try again when it says stop. */
async function ask(text: string, tries = 6): Promise<Awaited<ReturnType<typeof readWithGemini>> | null> {
  try { await wait(4); return await readWithGemini(text, {}, 40_000); }
  catch (e) {
    if (tries && /429|503/.test(String(e))) { await wait(20); return ask(text, tries - 1); }
    failed++; console.log(`AI failed: ${e}`);
    return null;
  }
}

const args = process.argv, useAi = args.includes("--ai"), limit = args.includes("--limit") ? Number(args[args.indexOf("--limit") + 1]) : Infinity;
const sample = (no: number) => (no > 1300 ? "--fourth" : no > 1200 ? "--third" : no > 1000 ? "--second" : "");
const wanted = args.find((a) => ["--second", "--third", "--fourth"].includes(a)) ?? "";
const posts: Post[] = JSON.parse(fs.readFileSync(new URL("./posts.json", import.meta.url), "utf8")).filter((p: Post) => sample(p.no) === wanted).slice(0, limit);
const done = new Map<number, Review>();
for (const { no, text } of posts) {
  const safe = hideContacts(text);
  done.set(no, review(text, useAi ? await ask(safe) : null, safe));
  if (useAi && no % 10 === 0) console.log(`...post ${no}`);
}
const { table, notes } = score(posts, (p) => done.get(p.no) ?? null);
if (args.includes("-v")) console.log(notes.join("\n"));
console.log(`\n${useAi ? `${model()} + quote check` : "Keyword rules only"}${failed ? `, AI failed on ${failed}` : ""}`);
console.log(table.join("\n"));
