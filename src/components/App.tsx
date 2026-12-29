"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { readChat } from "@/lib/chat";
import { applyReply, askedIn, type Draft, loadDraft, newDraft, saveDraft } from "@/lib/draft";
import { reviewChat } from "@/lib/reply";
import { review as readWithRules } from "@/lib/review";
import type { Review } from "@/lib/types";
import { ask } from "./ask";
import { Checked } from "./Checked";
import { Message } from "./Message";
import { PasteScreen } from "./PasteScreen";
import { Printed } from "./Printed";
import { ReplyBox } from "./ReplyBox";
import { BriefTab, ChecklistTab, QuestionsTab, ReviewTab, type Tab, TabBar } from "./Tabs";

const OFFLINE = "The server did not answer, so keyword rules in your browser read this message. Check anything marked Missing against the message itself.";
/** Ask the server. If it cannot answer, the same rules run here in the browser, so there is always a result. */
async function read(body: { text: string; client?: string; questions?: string[] }): Promise<{ result: Review } | { error: string }> {
  try {
    const res = await ask(body);
    if (res.status === 400 || res.status === 413) return { error: (await res.json()).error };
    if (!res.ok) throw new Error(String(res.status));
    return { result: await res.json() };
  } catch {
    const chat = body.client ? readChat(body.text) : null;
    return { result: { ...(chat && body.client ? reviewChat(body.text, chat, body.client, null) : readWithRules(body.text, null)), notice: OFFLINE } };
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
  const [replying, setReplying] = useState(false);
  const [kept, setKept] = useState(true);
  const heading = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLElement>(null);
  const fresh = useRef(false);

  // Open the brief from last time, if this browser has one.
  useEffect(() => { const d = loadDraft(); if (d) { setDraft(d); setPasting(false); } }, []);

  const save = useCallback((d: Draft | null) => { setDraft(d); setKept(saveDraft(d)); }, []);
  const change = (c: Partial<Draft>) => { if (draft) save({ ...draft, ...c }); setUndo(null); };
  const removed = (what: string, back: Partial<Draft>) => setUndo({ what: `Removed ${what}`, back });
  const show = (d: Draft) => { save(d); setPasting(false); setTab("Review"); setActive(""); setUndo(null); setReplying(false); fresh.current = true; };

  const run = async (text: string, client?: string) => {
    setBusy(true); setError("");
    const r = await read({ text, client });
    setBusy(false);
    if ("error" in r) return setError(r.error);
    show(newDraft(text, r.result, client));
  };
  const reply = async (text: string, client?: string) => {
    if (!draft) return;
    setBusy(true); setError("");
    const r = await read({ text, client, questions: askedIn(draft).map((a) => a.text) });
    setBusy(false);
    if ("error" in r) return setError(r.error);
    const ai = r.result.engine === "ai" ? (r.result.raw ?? []).map((x) => ({ ...x, by: "ai" as const })) : null;
    const next = applyReply(draft, text, ai, client);
    show(r.result.notice ? { ...next, review: { ...next.review, notice: r.result.notice.replace("this message", "the reply") } } : { ...next, review: { ...next.review, notice: undefined } });
  };
  // Once a new review is on screen, start at the top and let a screen reader hear the summary.
  useEffect(() => {
    if (!fresh.current || !heading.current) return;
    fresh.current = false;
    heading.current.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });
  const write = (text: string) => { setStart(text); setError(""); setPasting(true); setReplying(false); window.scrollTo(0, 0); };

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
      {r.notice} {ai && draft && !draft.replies.length && <button type="button" className="link" disabled={busy} onClick={() => run(draft.text, draft.client)}>{busy ? "Trying…" : "Try the AI again"}</button>}
    </p>
  );

  return (
    <>
      <header className="border-b border-line print:hidden">
        <div className="mx-auto flex max-w-[82rem] items-center justify-between gap-4 px-5 py-3.5">
          <button type="button" onClick={() => write("")} className="text-xl font-bold tracking-tight">BriefReady</button>
          {!pasting && <button type="button" className="btn btn-side" onClick={() => write("")}>New message</button>}
        </div>
      </header>

      {pasting || !draft || !r ? (
        <PasteScreen key={start} ai={ai} paid={paid} busy={busy} error={error} start={start} saved={!!draft} onReview={run} onOpen={() => setPasting(false)} onDelete={() => save(null)} />
      ) : (
        <main className="mx-auto max-w-[82rem] px-5 pt-6 print:hidden lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
          <h1 ref={heading} tabIndex={-1} className="sr-only">Review ready: {count("confirmed")} confirmed, {count("unclear")} unclear, {count("missing")} missing</h1>

          <section aria-label="Original message" className="lg:sticky lg:top-6 lg:flex lg:max-h-[calc(100vh-3rem)] lg:flex-col lg:self-start">
            <div className="flex items-baseline justify-between gap-4 pb-2">
              <h2 className="font-semibold">{draft.client ? `Chat with ${draft.client}` : "Client’s message"}</h2>
              <button type="button" className="link text-sm" onClick={() => write(draft.text.slice(0, draft.replies[0]?.start).trimEnd())}>Edit and review again</button>
            </div>
            <Message short={tab !== "Review"} text={draft.text} words={draft.words} replies={draft.replies} points={r.points} active={active} onPick={(id) => { setTab("Review"); setActive(id === active ? "" : id); }} />
            <ReplyBox open={replying} known={draft.client} again={draft.replies.length > 0} busy={busy} error={pasting ? "" : error} onOpen={() => { setError(""); setReplying(true); }} onClose={() => setReplying(false)} onSend={reply} />
            <div className="mt-3 border-t border-line pt-3 pb-2 text-sm text-soft">
              <p className="flex flex-wrap gap-x-5 gap-y-1">
                <span><span className="hl hl-confirmed text-ink">Confirmed</span> in their words</span>
                <span><span className="hl hl-unclear text-ink">Unclear</span> or not settled</span>
              </p>
              <Checked review={r} words={draft.words} />
            </div>
          </section>

          <section ref={panel} aria-label="Your brief" className="mt-6 min-w-0 lg:mt-0">
            <TabBar tab={tab} onTab={open} />
            {!kept && <p className="mt-4 rounded-md bg-panel px-4 py-3">This browser is not saving your work. Copy the brief before you close the page.</p>}
            <div role="tabpanel" id="panel" aria-labelledby={`tab-${tab}`}>
              {tab === "Review" && <ReviewTab review={r} active={active} onPick={(id) => setActive(id === active ? "" : id)} asks={draft.asks} lang={draft.lang} onTab={open} notice={notice}
                changes={draft.changes} onUndo={draft.before && (() => { show(draft.before!); })} />}
              {tab === "Draft brief" && <BriefTab draft={draft} set={change} onRemove={removed} onLine={setActive} />}
              {tab === "Checklist" && <ChecklistTab draft={draft} set={change} onRemove={removed} />}
              {tab === "Questions" && <QuestionsTab draft={draft} set={change} />}
            </div>
          </section>
        </main>
      )}

      {draft && !pasting && <Printed draft={draft} />}

      <div role="status" className="print:hidden fixed inset-x-0 bottom-20 z-10 mx-auto flex w-fit max-w-[92vw] items-center gap-4 rounded-md bg-ink px-4 py-2.5 text-white empty:hidden">
        {undo && <><span className="max-w-[60vw] truncate">{undo.what}</span><button type="button" className="font-semibold underline underline-offset-3" onClick={() => { if (draft) save({ ...draft, ...undo.back }); setUndo(null); }}>Undo</button></>}
      </div>
    </>
  );
}
