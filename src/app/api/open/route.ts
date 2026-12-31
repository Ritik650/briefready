import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import { EXAMPLE_MEDIA } from "@/lib/examples";
import { AiError, readTwice } from "@/lib/gemini";
import { mayUseAi, visitor } from "@/lib/limit";
import { compare, MAX_MEDIA, type Opened, PICTURE_TYPES, VOICE_TYPES } from "@/lib/media";

export const runtime = "nodejs";
export const maxDuration = 60;

const TYPED = "Please type or paste the words instead.";
const WHY: Record<string, string> = {
  off: `The AI reader is switched off, so voice notes and pictures cannot be read. ${TYPED}`,
  busy: `You have used the AI reader a lot in the last ten minutes. Please wait a little, or type the words.`,
  "http 429": `Too many people are using the AI reader right now. Please try again in a minute, or type the words.`,
};

const read = async (kind: Opened["kind"], mime: string, data: string) => { const { first, second } = await readTwice(kind, mime, data); return compare(kind, first, second); };
/** The two examples never change, so they are read once a day. Nothing that a visitor adds is ever kept. */
const readExample = (name: string, kind: Opened["kind"], mime: string, data: string) => unstable_cache(() => read(kind, mime, data), ["example-media-1", name], { revalidate: 86_400 })();

/** Write down a voice note, or copy the text of a picture. What it settles is checked later, like any other message. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null), kind = body?.kind as Opened["kind"], mime = body?.mime, data = body?.data;
  const known = kind === "voice" ? Object.values(VOICE_TYPES) : kind === "picture" ? PICTURE_TYPES : [];
  if (!known.includes(mime) || typeof data !== "string" || data.length < 100 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return NextResponse.json({ error: "This file cannot be read here. Please choose a voice note or a picture." }, { status: 400 });
  if (data.length > MAX_MEDIA * 1.34) return NextResponse.json({ error: "This file is too big. Please send a shorter voice note or a smaller picture." }, { status: 413 });

  const example = Object.entries(EXAMPLE_MEDIA).find(([, hash]) => hash === createHash("sha256").update(data, "base64").digest("hex"))?.[0];
  let reason = "busy";
  const started = Date.now();
  if (example || mayUseAi(visitor(req), 2)) {
    try {
      const opened = await (example ? readExample(example, kind, mime, data) : read(kind, mime, data));
      if (!opened.pieces.length) return NextResponse.json({ error: kind === "voice" ? "We could not hear any words in this voice note." : "We could not find any words in this picture." }, { status: 422 });
      return NextResponse.json(opened, { headers: { "cache-control": "no-store", "server-timing": `ai;dur=${Date.now() - started};desc="${opened.once ? "one reader" : "two readers"}"` } });
    } catch (e) {
      reason = e instanceof AiError ? e.message : "unknown";
      if (reason !== "off") console.warn(`AI reader failed on a ${kind}: ${reason}`); // the reason only
    }
  }
  return NextResponse.json({ error: WHY[reason] ?? `The AI reader could not open this ${kind === "voice" ? "voice note" : "picture"} just now. Please try again, or type the words.` }, { status: 503 });
}
