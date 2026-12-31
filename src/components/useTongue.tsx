"use client";
import { useEffect, useState } from "react";
import type { Lang } from "@/lib/questions";
import { isTongue, leadIn, speak, type Table, tongueName, TONGUES, type Tongue, translate } from "@/lib/tongue";

const KEY = "briefready-tongue";
/** The client's page in the language that the client picks. The link itself stays in English or Hinglish. */
export function useTongue(lang: Lang | undefined) {
  const [picked, setPicked] = useState<Tongue | null>(null), [table, setTable] = useState<Table | null>(null);
  useEffect(() => { try { const t = localStorage.getItem(KEY); if (isTongue(t)) setPicked(t); } catch { /* the page starts in the language of the link */ } }, []);
  const from = lang ?? "en", want = picked ?? from;
  useEffect(() => { if (want !== from && !table) void import("@/lib/tongue-table").then(({ ROWS, HINGLISH }) => setTable({ ROWS, HINGLISH })).catch(() => setPicked(null)); }, [want, from, table]);
  // Until the words are here, the page stays in the language of the link.
  const now: Tongue = want === from || table ? want : from;
  const pick = (t: Tongue) => { setPicked(t); try { localStorage.setItem(KEY, t); } catch { /* only a convenience */ } };
  const picker = (
    <label className="ml-auto block w-fit"><span className="sr-only">Language</span>
      <select value={want} onChange={(e) => pick(e.target.value as Tongue)} className="field min-h-10 w-auto py-1.5 pr-8">
        {TONGUES.map(([code, own, , html]) => <option key={code} value={code} lang={html}>{own}</option>)}
      </select>
    </label>
  );
  return {
    /** The language on the page now, and the same for a browser. */
    now, html: TONGUES.find(([code]) => code === now)![3], picker, made: now !== "en" && now !== "hi", reads: tongueName(from),
    t: (en: string, hi: string, put?: Record<string, string | number>) => speak(table, now, en, hi, put),
    say: (text: string) => (now === from ? text : translate(table, now, text)),
    lead: (text: string) => leadIn(table, from, now, text),
  };
}
