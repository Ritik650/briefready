"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { type Draft, loadDraft, newDraft, saveDraft } from "@/lib/draft";
import { review as readWithRules } from "@/lib/review";
import { titleOf } from "@/lib/decisions";
import type { Review } from "@/lib/types";
import { Message } from "./Message";
import { PasteScreen } from "./PasteScreen";
import { BriefTab, ChecklistTab, QuestionsTab, ReviewTab, type Tab, TabBar } from "./Tabs";
import { Icon } from "./ui";

/** Ask the server. If it cannot answer, the same rules run here in the browser, so there is always a result. */
async function read(text: string): Promise<{ result: Review } | { error: string }> {
  try {
    const res = await fetch("/api/review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(28_000) });
    if (res.status === 400 || res.status === 413) return { error: (await res.json()).error };
    if (!res.ok) throw new Error(String(res.status));
    return { result: await res.json() };
  } catch {
    return { result: { ...readWithRules(text, null), notice: "The server did not answer, so keyword rules in your browser read this message. Check anything marked Missing against the message itself." } };
  }
}

export function App({ ai, paid }: { ai: boolean; paid: boolean }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pasting, setPasting] = useState(true);
  const [start, setStart] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("Review");
  const [active, setActive] = useState("");
  const [undo, setUndo] = useState<{ what: string; back: Partial<Draft> } | null>(null);
  const [kept, setKept] = useState(true);
  const heading = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLElement>(null);
  const fresh = useRef(false);

  // Open the brief from last time, if this browser has one.
  useEffect(() => { const d = loadDraft(); if (d) { setDraft(d); setPasting(false); } }, []);

  const save = useCallback((d: Draft | null) => { setDraft(d); setKept(saveDraft(d)); }, []);
  const change = (c: Partial<Draft>) => { if (draft) save({ ...draft, ...c }); setUndo(null); };
  const removed = (what: string, back: Partial<Draft>) => setUndo({ what, back });

  const run = async (text: string) => {
    setBusy(true); setError("");
    const r = await read(text);
    setBusy(false);
    if ("error" in r) return setError(r.error);
    save(newDraft(text, r.result));
    setPasting(false); setTab("Review"); setActive(""); setUndo(null);
    fresh.current = true;
  };
  // Once a new review is on screen, start at the top and let a screen reader hear the summary.
  useEffect(() => {
    if (!fresh.current || !heading.current) return;
    fresh.current = false;
    heading.current.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });
  const write = (text: string) => { setStart(text); setError(""); setPasting(true); window.scrollTo(0, 0); };

  const open = (t: Tab) => {
    setTab(t);
    setActive("");
    // If the page is scrolled down, start the new tab from its top.
    const top = panel.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) window.scrollBy(0, top);
  };

  const r = draft?.review;
  const count = (l: string) => r?.points.filter((p) => p.label === l).length ?? 0;

  const notice = r?.notice && (
    <p className="mt-4 rounded-md bg-panel px-4 py-3">
      {r.notice} {ai && draft && <button type="button" className="link" disabled={busy} onClick={() => run(draft.text)}>{busy ? "Trying…" : "Try the AI again"}</button>}
    </p>
  );

  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-[82rem] items-center justify-between gap-4 px-5 py-3.5">
          <button type="button" onClick={() => write("")} className="text-xl font-bold tracking-tight">BriefReady</button>
          {!pasting && <button type="button" className="btn btn-side" onClick={() => write("")}>New message</button>}
        </div>
      </header>

      {pasting || !draft || !r ? (
        <PasteScreen key={start} ai={ai} paid={paid} busy={busy} error={error} start={start} saved={!!draft} onReview={run} onOpen={() => setPasting(false)} onDelete={() => save(null)} />
      ) : (
        <main className="mx-auto max-w-[82rem] px-5 pt-6 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
          <h1 ref={heading} tabIndex={-1} className="sr-only">Review ready: {count("confirmed")} confirmed, {count("unclear")} unclear, {count("missing")} missing</h1>

          <section aria-label="Original message" className="lg:sticky lg:top-6 lg:flex lg:max-h-[calc(100vh-3rem)] lg:flex-col lg:self-start">
            <div className="flex items-baseline justify-between gap-4 pb-2">
              <h2 className="font-semibold">Client’s message</h2>
              <button type="button" className="link text-sm" onClick={() => write(draft.text)}>Edit and review again</button>
            </div>
            <Message short={tab !== "Review"} text={draft.text} points={r.points} active={active} onPick={(id) => { setTab("Review"); setActive(id === active ? "" : id); }} />
            <div className="mt-3 border-t border-line pt-3 pb-2 text-sm text-soft">
              <p className="flex flex-wrap gap-x-5 gap-y-1">
                <span><span className="hl hl-confirmed text-ink">Confirmed</span> in their words</span>
                <span><span className="hl hl-unclear text-ink">Unclear</span> or not settled</span>
              </p>
              <Checked review={r} />
            </div>
          </section>

          <section ref={panel} aria-label="Your brief" className="mt-6 min-w-0 lg:mt-0">
            <TabBar tab={tab} onTab={open} />
            {!kept && <p className="mt-4 rounded-md bg-panel px-4 py-3">This browser is not saving your work. Copy the brief before you close the page.</p>}
            <div role="tabpanel" id="panel" aria-labelledby={`tab-${tab}`}>
              {tab === "Review" && <ReviewTab review={r} active={active} onPick={(id) => setActive(id === active ? "" : id)} asks={draft.asks} onTab={open} notice={notice} />}
              {tab === "Draft brief" && <BriefTab draft={draft} set={change} onRemove={removed} onLine={setActive} />}
              {tab === "Checklist" && <ChecklistTab draft={draft} set={change} onRemove={removed} />}
              {tab === "Questions" && <QuestionsTab draft={draft} set={change} />}
            </div>
          </section>
        </main>
      )}

      <div role="status" className="fixed inset-x-0 bottom-20 z-10 mx-auto flex w-fit max-w-[92vw] items-center gap-4 rounded-md bg-ink px-4 py-2.5 text-white empty:hidden">
        {undo && <><span className="max-w-[60vw] truncate">Removed {undo.what}</span><button type="button" className="font-semibold underline underline-offset-3" onClick={() => { if (draft) save({ ...draft, ...undo.back }); setUndo(null); }}>Undo</button></>}
      </div>
    </>
  );
}

/** Everything the AI suggested and what the quote check did with it, open to anyone who wants to look. */
function Checked({ review: r }: { review: Review }) {
  if (r.engine === "rules") return null;
  const n = r.rejected.length;
  return (
    <details className="mt-3">
      <summary className="cursor-pointer font-semibold text-ink">How the AI was checked</summary>
      <p className="mt-1">
        Gemini suggested {r.suggested} {r.suggested === 1 ? "point" : "points"}. Our code compared each one with the message, moved {r.downgraded} to Unclear and refused {n === 0 ? "none" : n}.
      </p>
      <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto pr-2" tabIndex={0} aria-label="What Gemini suggested">
        {(r.raw ?? []).map((x, i) => {
          const no = r.rejected.find((y) => y.field === x.field && y.quote === x.quote);
          const near = r.points.filter((p) => p.quotes.some((q) => q.includes(x.quote) || x.quote.includes(q)));
          const p = near.find((y) => y.field === x.field) ?? near[0];
          const mark = no ? "missing" : p?.label === "confirmed" ? "confirmed" : "unclear";
          return (
            <li key={i} className="flex gap-2">
              <Icon mark={mark} />
              <span>
                <span className="sr-only">{no ? "Refused" : p?.excluded ? "Not needed" : mark}: </span>
                {titleOf(x.field, r.kind)} <span className="font-serif">“{x.quote}”</span>{no ? `: ${no.why.toLowerCase()}` : p?.excluded ? ": the client said no to this" : ""}
              </span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
