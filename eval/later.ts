/**
 * After the client's yes: does the check on later messages let extra work slip through?
 * npx tsx eval/later.ts           keyword rules only
 * npx tsx eval/later.ts --ai      with the answers Gemini gave on 31 December 2026, kept in later-answers.json
 */
import { readFileSync } from "node:fs";
import { applyReply, checkLater, newDraft } from "../src/lib/draft";
import { isExtra } from "../src/lib/later";
import { review } from "../src/lib/review";
import type { Field, Proposal } from "../src/lib/types";

type Set = { name: string; first: string; answers: string; messages: { text: string; extra: string[]; price?: boolean }[] };
const { sets } = JSON.parse(readFileSync(new URL("./later.json", import.meta.url), "utf8")) as { sets: Set[] };
const ai = process.argv.includes("--ai") ? (JSON.parse(readFileSync(new URL("./later-answers.json", import.meta.url), "utf8")) as [Field, string, string][][]) : null;
const has = (list: string[], word: string) => list.some((x) => x.toLowerCase().includes(word.toLowerCase()));

let line = 0;
for (const { name, first, answers, messages } of sets) {
  const agreed = applyReply(newDraft(first, review(first, null)), answers, null);
  let asked = 0, named = 0, handed = 0, missed = 0, calm = 0, falseAlarm = 0;
  messages.forEach((m, n) => {
    const said = ai?.[line++], l = checkLater(agreed, m.text, said ? said.map(([field, quote, value]): Proposal => ({ field, quote, value, by: "ai" })) : null);
    const flagged = l.rows.filter((r) => isExtra(r) || r.kind === "open" || r.kind === "settled").map((r) => r.now), notes: string[] = [];
    for (const x of m.extra) {
      asked++;
      if (has(flagged, x)) named++;
      else if (has(l.unread, x)) { handed++; notes.push(`handed over: ${x}`); }
      else { missed++; notes.push(`MISSED: ${x}`); }
    }
    if (!m.extra.length) { if (l.rows.some(isExtra)) { falseAlarm++; notes.push("FALSE ALARM"); } else calm++; }
    if (notes.length || process.argv.includes("-v")) console.log(`${n + 1}. ${m.text}\n   ${notes.join(", ")} | ${l.rows.map((r) => `${r.kind} “${r.now}”`).join(", ")}${l.unread.length ? ` | to read: ${l.unread.map((r) => `“${r}”`).join(", ")}` : ""}`);
  });
  console.log(`\n${name}, ${ai ? "with Gemini" : "keyword rules only"}: ${messages.length} later messages\nThings beyond the brief: ${asked}. Named by the app: ${named}. Handed to a person to read: ${handed}. Missed without a word: ${missed}.\nMessages that ask for nothing new: ${calm + falseAlarm}. Left alone: ${calm}. False alarms: ${falseAlarm}.\n`);
}
