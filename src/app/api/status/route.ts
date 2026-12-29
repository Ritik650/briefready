import { NextResponse } from "next/server";
import { aiIsOn, model } from "@/lib/gemini";

export const dynamic = "force-dynamic";
/** Lets the team check a deployment. It never shows the key. */
export const GET = () => NextResponse.json({ ok: true, ai: aiIsOn() ? model() : "off" });
