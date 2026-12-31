/** "But we agreed on that!" Does the look-up name the right place in the conversation? npx tsx eval/claims.ts [--ai] [-v]. --ai uses what Gemini said on the live site. */
import fs from "node:fs";
import { agreedText } from "../src/lib/brief";
import { readChat } from "../src/lib/chat";
import type { Case } from "../src/lib/claim";
import { checkLater, type Draft, newDraft } from "../src/lib/draft";
import { reviewChat } from "../src/lib/reply";
import { review } from "../src/lib/review";
import type { Field, Kind, Proposal } from "../src/lib/types";

type Want = "brief" | "client" | "asked" | "you" | "none" | "quiet";
const { projects, messages } = JSON.parse(fs.readFileSync(new URL("./claims.json", import.meta.url), "utf8")) as { projects: Record<string, { client?: string; chat?: string; message?: string }>; messages: { p: string; m: string; want: Want; quote?: string }[] };
type Said = { kind: Kind; points: [Field, string, string, Proposal["stance"]][] };
const said = JSON.parse(fs.readFileSync(new URL("./claims-answers.json", import.meta.url), "utf8")) as { projects: Record<string, Said>; messages: Said[] };
const asAi = (x: Said) => ({ kind: x.kind, proposals: x.points.map(([field, quote, value, stance]): Proposal => ({ field, quote, value, stance, by: "ai" })) });

/** What the screen says about a claim, in one word. */
export const saysOf = (c?: Case): Want => (!c ? "quiet" : c.agreed ? "brief" : !c.found.length || c.near ? "none" : c.found[0].by === "client" ? "client" : c.found[0].answer ? "asked" : "you");
export function agreedProject(name: string, ai = false): Draft {
  const { client, chat, message } = projects[name], text = chat ?? message!, c = chat ? readChat(chat) : null, a = ai ? asAi(said.projects[name]) : null;
  const d = newDraft(text, c && client ? reviewChat(text, c, client, a) : review(text, a), client);
  return { ...d, agreed: { on: "15 January 2027", text: agreedText(d) } };
}
export function run(ai = false) {
  const all = Object.fromEntries(Object.keys(projects).map((n) => [n, agreedProject(n, ai)]));
  return messages.map((x, i) => {
    const [c] = (checkLater(all[x.p], x.m, ai ? asAi(said.messages[i]).proposals : null).cases ?? []).filter((k) => k.claimed), got = saysOf(c), place = [c?.brief, ...(c?.found ?? []).flatMap((f) => [f.quote, f.answer])].filter(Boolean).join(" | ");
    return { ...x, got, place, right: got === x.want && (!x.quote || place.toLowerCase().includes(x.quote.toLowerCase())) };
  });
}
if (process.argv[1]?.endsWith("claims.ts")) {
  const out = run(process.argv.includes("--ai")), wrong = out.filter((x) => !x.right);
  if (process.argv.includes("-v")) for (const x of out) console.log(`${x.right ? "ok   " : "WRONG"} ${x.p}: ${x.m}\n      want ${x.want}${x.quote ? ` «${x.quote}»` : ""}, got ${x.got}${x.place ? ` «${x.place}»` : ""}`);
  console.log(`${out.length - wrong.length} of ${out.length} right`);
}
