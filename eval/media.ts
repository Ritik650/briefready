/*
 * How well are voice notes and pictures read? 20 of each, made for this test, with the facts written down before anything read
 * them. The answers of the live site are kept in this folder, so this runs without a key:  npx tsx eval/media.ts voice|pictures
 */
import { readFileSync } from "node:fs";
import { readChat } from "../src/lib/chat";
import { layOutMedia, type Opened, type Piece, sourcesOf } from "../src/lib/media";
import { reviewChat } from "../src/lib/reply";
import { review } from "../src/lib/review";
import { hideContacts } from "../src/lib/text";
import type { Field, Kind, Point, Proposal } from "../src/lib/types";

const FIELDS: Field[] = ["project", "pages", "functions", "content", "deadline", "done", "payments", "look", "audience", "platform", "budget", "hosting", "aftercare"], STANCE = { w: "wants", r: "refuses", u: "unsure" } as const;
/** Number, milliseconds, "1" when one model answered, the pieces, the doubts, what is to be built, and what Gemini found in the text. */
type Kept = [string, number, 0 | 1, (string | number | number[])[][], [number, number, string][], Kind, [number, number | string, number, "w" | "r" | "u" | ""][], string?];
type Fact = [Field | "any", "yes" | "no" | "open" | "notyes", string];

const what = process.argv[2] === "pictures" ? "pictures" : "voice", dir = `eval/${what}`, from = process.argv[3] ?? `${dir}/answers.json`;
const facts: { file: string; facts: Fact[]; said: unknown }[] = JSON.parse(readFileSync(`${dir}/facts.json`, "utf8")), kept: Kept[] = JSON.parse(readFileSync(from, "utf8"));

export function rebuild([, , once, list, doubts, kind, raw, name]: Kept) {
  const pieces: Piece[] = what === "voice" ? list.map(([sec, text]) => ({ sec: sec as number, text: text as string })) : list.map(([who, time, text, box]) => ({ who: ({ l: "left", r: "right" } as Record<string, string>)[who as string] ?? ((who as string) || undefined), time: (time as string) || undefined, text: text as string, box: box as unknown as Piece["box"] }));
  const text = layOutMedia(what === "voice" ? "voice" : "picture", pieces, name).text;
  const open: Opened = { kind: what === "voice" ? "voice" : "picture", pieces, text, doubts: doubts.map(([start, end, other]) => ({ at: { start, end }, other })), ...(once ? { once: true } : {}) };
  const proposals = raw.map(([f, at, length, s]): Proposal => ({ field: FIELDS[f], quote: typeof at === "number" ? text.slice(at, at + length) : at, by: "ai", stance: s ? STANCE[s] : undefined }));
  const { from } = sourcesOf([{ id: "x", name: "x", blob: new Blob(), open }], text), chat = readChat(text);
  return { text, open, r: chat ? reviewChat(text, chat, chat.client, { kind, proposals }, from) : review(text, { kind, proposals }, hideContacts(text), undefined, from) };
}

const words = (p: Point) => [...p.quotes, p.asked ?? "", p.title].join(" ").toLowerCase().replace(/(\d)[,.](?=\d{3})/g, "$1");
const has = (p: Point, w: string) => w.toLowerCase().split("|").some((x) => new RegExp(/^\d/.test(x) ? `(?<!\\d)${x.replace(/(\d)[,.](?=\d{3})/g, "$1")}` : x, "i").test(words(p)));
let right = 0, asked = 0, wrong = 0, missed = 0, open = 0;
const lines: string[] = [], times: number[] = [];
let doubted = 0;
for (const k of [...kept].sort((a, b) => a[0].localeCompare(b[0]))) {
  const f = facts[Number(k[0]) - 1], { r, open: o } = rebuild(k);
  times.push(k[1]); doubted += o.doubts.length;
  for (const [field, want, word] of f.facts) {
    const hit = r.points.filter((p) => p.label !== "missing" && has(p, word)), here = field === "any" ? hit : hit.filter((p) => p.field === field).concat(hit.filter((p) => p.field !== field)), sure = here.filter((p) => p.label === "confirmed");
    const yes = sure.some((p) => !p.excluded), no = sure.some((p) => p.excluded);
    let mark = "";
    if (want === "yes") mark = yes ? "right" : no ? "WRONG" : here.length ? "unclear" : "not found";
    if (want === "no") mark = no ? "right" : yes ? "WRONG" : here.length ? "unclear" : "not found";
    if (want === "open") mark = yes || no ? "WRONG" : here.length ? "right" : "not found";
    if (want === "notyes") mark = yes ? "WRONG" : "right";
    if (mark === "right") right++; else if (mark === "WRONG") wrong++; else if (mark === "unclear") open++; else missed++;
    asked++;
    if (mark !== "right") lines.push(`${k[0]} ${field} ${want} “${word}”: ${mark}${here.length ? ` (${here.map((p) => `${p.label}${p.excluded ? " no" : ""} “${p.quotes.join("; ")}”${p.why ? ` ${p.why}` : ""}`).join(" | ")})` : ""}`);
  }
}
times.sort((a, b) => a - b);
console.log(`${what}: ${kept.length} read, ${asked} facts: ${right} right (${Math.round((100 * right) / asked)}%), ${wrong} wrong, ${open} Unclear, ${missed} not found. Doubts between the two readers: ${doubted}. Middle time ${(times[times.length >> 1] / 1000).toFixed(1)} s, longest ${(times.at(-1)! / 1000).toFixed(1)} s.`);
console.log(lines.join("\n"));
