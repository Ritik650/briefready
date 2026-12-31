import { getCache } from "@vercel/functions";
import { NextResponse } from "next/server";
import { mayPost, visitor } from "@/lib/limit";
import { isBox, isLocked, KEPT_FOR } from "@/lib/relay";

/*
 * A letter box for answers that come back by themselves. A letter was locked on the client's phone, and its key stands only
 * in their link, behind the "#", which no browser ever sends. So this server passes on something that it cannot read. There
 * is no database: the letter waits in the host's cache until it is picked up, and for 12 hours at the most.
 */
export const dynamic = "force-dynamic";
const box = () => getCache({ namespace: "letter" });
const NO_STORE = { headers: { "cache-control": "no-store" } };

export async function POST(req: Request) {
  const x = await req.json().catch(() => null);
  if (!isBox(x?.box) || !isLocked(x?.data)) return NextResponse.json({ error: "This is not a locked letter." }, { status: 400 });
  if (!mayPost(visitor(req))) return NextResponse.json({ error: "Too many letters. Please send it on WhatsApp." }, { status: 429 });
  await box().set(x.box, x.data, { ttl: KEPT_FOR });
  // Only say "sent" when it is really there.
  return (await box().get(x.box)) === x.data ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "The letter was not kept." }, { status: 503 });
}

export async function GET(req: Request) {
  const names = [...new Set((new URL(req.url).searchParams.get("boxes") ?? "").split(","))].filter(isBox).slice(0, 12);
  const found = await Promise.all(names.map(async (n) => [n, await box().get(n).catch(() => null)] as const));
  return NextResponse.json({ letters: Object.fromEntries(found.filter(([, d]) => isLocked(d))) }, NO_STORE);
}

/** It was picked up, so it is thrown away. Only someone with the link knows the name of the box. */
export async function DELETE(req: Request) {
  const name = new URL(req.url).searchParams.get("box");
  if (isBox(name)) await box().delete(name);
  return NextResponse.json({ ok: true }, NO_STORE);
}
