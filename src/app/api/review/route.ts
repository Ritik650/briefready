import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import { clientIn, readChat } from "@/lib/chat";
import { EXAMPLES } from "@/lib/examples";
import { AiError, aiIsOn, readWithGemini } from "@/lib/gemini";
import { MAX_CHARS } from "@/lib/limits";
import { reviewChat } from "@/lib/reply";
import { review } from "@/lib/review";
import { hideContacts } from "@/lib/text";

export const runtime = "nodejs";
export const maxDuration = 30;

// A small per-visitor limit on AI calls. Past it the review still works, on keyword rules.
const WINDOW = 10 * 60_000, LIMIT = 60;
const calls = new Map<string, number[]>();
function mayUseAi(ip: string): boolean {
  const now = Date.now(), recent = (calls.get(ip) ?? []).filter((t) => now - t < WINDOW);
  if (calls.size > 5000) calls.clear();
  calls.set(ip, [...recent, now]);
  return recent.length < LIMIT;
}

/** The examples never change, so Gemini reads each of them once a day and the answer is kept. Real messages are never kept. */
const readExample = unstable_cache((text: string, client?: string) => readWithGemini(text, { client }), ["example-2"], { revalidate: 86_400 });

const RULES = "Keyword rules read this message, so check anything marked Missing against the message itself.";
const WHY: Record<string, string> = {
  off: `The AI reader is switched off. ${RULES}`,
  busy: `You have used the AI reader a lot in the last ten minutes. ${RULES}`,
  "http 429": `Too many people are using the AI reader right now. ${RULES}`,
};

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text : "";
  if (!/[\p{L}\p{N}]/u.test(text)) return NextResponse.json({ error: "Paste the client’s message first." }, { status: 400 });
  if (text.length > MAX_CHARS) return NextResponse.json({ error: `That is ${text.length - MAX_CHARS} characters over the limit of ${MAX_CHARS}.` }, { status: 413 });

  // A pasted chat: only the person who was picked as the client counts.
  const chat = readChat(text), client = chat ? clientIn(chat, body?.client) : undefined;
  // A reply: the questions it answers, so that the AI understands "yes" and "5".
  const questions = (Array.isArray(body?.questions) ? body.questions : []).filter((q: unknown): q is string => typeof q === "string").slice(0, 20).map((q: string) => q.slice(0, 400));

  const readable = hideContacts(text);
  let ai = null, reason = "";
  const started = Date.now(), example = aiIsOn() && EXAMPLES.some((x) => x.text === text);
  if (example || mayUseAi(req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local")) {
    try { ai = await (example ? readExample(readable, client) : readWithGemini(readable, { client, questions })); }
    catch (e) {
      reason = e instanceof AiError ? e.message : "unknown";
      // The reason only. Messages are never logged.
      if (reason !== "off") console.warn(`AI reader failed: ${reason}`);
    }
  } else reason = "busy";

  const waited = Date.now() - started;
  const result = chat && client ? reviewChat(text, chat, client, ai) : review(text, ai, readable);
  if (!ai) result.notice = WHY[reason] ?? `The AI reader is not answering right now. ${RULES}`;
  return NextResponse.json(result, { headers: { "cache-control": "no-store", "server-timing": `ai;dur=${waited};desc="${ai ? ai.note : reason || "off"}"` } });
}
