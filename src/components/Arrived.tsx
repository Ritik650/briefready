"use client";
import { useEffect, useMemo, useState } from "react";
import type { Draft } from "@/lib/draft";
import { answered, layOut } from "@/lib/link";
import { idOf, keysOf, type Letter, letters, listen, MAIL, putIn, takeOut } from "@/lib/relay";
import { nameOf } from "@/lib/shelf";
import { pageId } from "@/lib/tour";
import { known, ME } from "./Share";

const linkOf = (drafts: Draft[], l: Letter) => { for (const d of drafts) { const link = d.links?.find((x) => x.id === idOf(l)), pact = d.pacts?.find((x) => x.id === idOf(l)); if (link || pact) return { d, link, pact }; } return null; };
/** What a verdict leaves behind in the pact, so the same answer is not offered twice. */
export const markOf = (v: NonNullable<Letter["verdict"]>) => v.code || JSON.stringify([v.yes, v.changes, v.also]);

/** Answers that came back by themselves and are not in a brief yet. The app listens while it is open. */
export function useLetters(drafts: Draft[]) {
  const [mail, setMail] = useState<Letter[]>([]), keys = keysOf(drafts).join();
  const [auto, setAuto] = useState(false);
  useEffect(() => { const look = () => setAuto(known().auto); look(); window.addEventListener(ME, look); return () => window.removeEventListener(ME, look); }, []);
  // A letter that another tab has picked up is shown here too.
  useEffect(() => { const sync = (e: StorageEvent) => { if (e.key === MAIL) setMail(letters()); }; window.addEventListener("storage", sync); return () => window.removeEventListener("storage", sync); }, []);
  useEffect(() => { setMail(letters()); return auto ? listen(keys.split(",").filter(Boolean), (text) => setMail(putIn(text))) : undefined; }, [keys, auto]);
  const waiting = useMemo(() => mail.flatMap((l) => {
    const at = linkOf(drafts, l);
    if (!at) return [];
    const done = l.back ? at.link && at.link.got === layOut(at.link.asks, l.back.list, l.back.also, at.link.lang).text : at.pact && at.pact.got === markOf(l.verdict!);
    return done ? [] : [{ l, ...at }];
  }), [mail, drafts]);
  return { waiting, take: (l: Letter) => setMail(takeOut(l)) };
}
export type Waiting = ReturnType<typeof useLetters>["waiting"][number];

function headline({ l, link, pact }: Waiting): string {
  if (l.back) { const n = l.back.list.filter(answered).length, all = link?.asks.length ?? n; return n ? `Your client answered ${n === all && n > 1 ? `all ${n} questions` : `${n} of ${all} questions`}` : "Your client sent a message with your questions"; }
  const v = l.verdict!, who = v.by || "Your client", what = pact?.extra ? "the extra work" : pact?.final ? "the finished work" : "your brief";
  if (pact?.final && (v.changes.length || v.also)) return `${who} checked the finished work, and something is still missing`;
  return !v.yes ? `${who} said no to ${what}` : v.changes.length || v.also ? `${who} wants to change something in ${what}` : `${who} said yes to ${what}`;
}
/** Nothing changes while you are typing. You open the answer when you are ready. */
export function Arrived({ waiting, open, busy, now, onOpen }: { waiting: Waiting[]; open?: string; busy: boolean; /** The page that is open as the client's phone. Its answers go straight in. */ now?: string; onOpen: (w: Waiting) => void }) {
  const [hidden, setHidden] = useState<string[]>([]), list = waiting.filter((w) => !hidden.includes(w.l.text)), w = list[0], n = list.length;
  useEffect(() => { document.title = document.title.replace(/^\(\d+\) /, ""); if (n) document.title = `(${n}) ${document.title}`; }, [n]);
  const direct = now ? waiting.find((x) => idOf(x.l) === pageId(now)) : undefined;
  useEffect(() => { if (direct && !busy) onOpen(direct); }, [direct?.l.text, busy]); // eslint-disable-line react-hooks/exhaustive-deps
  if (direct) return null;
  return (
    <div aria-live="polite" className="mx-auto max-w-[82rem] px-5 print:hidden">
      {w && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-md bg-yes px-4 py-3">
          <p><b>{headline(w)}.</b>{w.d.id !== open && <> It is for “{nameOf(w.d)}”.</>}{n > 1 && <> {n - 1} more {n === 2 ? "is" : "are"} waiting.</>}</p>
          <span className="flex items-center gap-4"><button type="button" className="btn btn-main" disabled={busy} onClick={() => onOpen(w)}>Show it in the brief</button><button type="button" className="link text-sm" onClick={() => setHidden([...hidden, w.l.text])}>Later</button></span>
        </div>
      )}
    </div>
  );
}
