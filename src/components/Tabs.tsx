"use client";
import { type KeyboardEvent, type ReactNode, useMemo, useState } from "react";
import { agreedText, because, briefText, checklistText, confirmText, editLine, type Ask, type Item, type Line, questionsText, SHOWN } from "@/lib/brief";
import { saysYes } from "@/lib/answers";
import { askWhich, type Draft, inLanguage } from "@/lib/draft";
import { untested, withTests } from "@/lib/finish";
import { timeOf } from "@/lib/history";
import { clock, momentOf } from "@/lib/media";
import { bare, type Lang } from "@/lib/questions";
import { compared, comparedText } from "@/lib/real";
import { questionsFor } from "@/lib/review";
import { twoWays } from "@/lib/twoways";
import type { Change, Point } from "@/lib/types";
import { dayText } from "@/lib/when";
import { Pause, Play } from "./AddMedia";
import { AgreeBox, FinalBox, LinkBox } from "./LinkBox";
import { saveProject } from "./projects";
import { CopyButton, Field, Icon, Remove } from "./ui";
import type { Sound } from "./useSound";

export const TABS = ["Review", "Draft brief", "Checklist", "Questions"] as const;
export type Tab = (typeof TABS)[number];
type Set = (change: Partial<Draft>) => void;

export function TabBar({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  const move = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length];
    onTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };
  return (
    <div role="tablist" aria-label="Result" onKeyDown={move} className="sticky top-0 z-10 flex gap-x-4 overflow-x-auto overflow-y-hidden border-b [scrollbar-width:none] border-line bg-white sm:gap-x-7">
      {TABS.map((t) => (
        <button key={t} id={`tab-${t}`} role="tab" aria-selected={t === tab} aria-controls="panel" tabIndex={t === tab ? 0 : -1} onClick={() => onTab(t)}
          className={`-mb-px border-b-3 py-3 font-semibold whitespace-nowrap ${t === tab ? "border-blue text-ink" : "border-transparent text-soft hover:text-ink"}`}>{t}</button>
      ))}
    </div>
  );
}

const Said = ({ children }: { children: string }) => <span className="font-serif">“{children}”</span>;
const Actions = ({ children }: { children: ReactNode }) => <div className="sticky bottom-0 mt-8 flex items-center gap-2 border-t sm:gap-3 border-line bg-white py-3 sm:py-4">{children}</div>;

// ---------- Review
const HOW: Record<Change["kind"], string> = { settled: "Settled", changed: "Changed", new: "New", dropped: "Dropped", reopened: "Open again", open: "Still open" };
/** What the reply did, before anything else: this is what a freelancer needs to see first. */
function Changes({ draft, set, onPick, onUndo }: { draft: Draft; set: Set; onPick: (id: string) => void; onUndo?: () => void }) {
  const { changes, replies, words } = draft, last = replies.at(-1), yes = !changes.length && !draft.agreed && !!last && saysYes(words.slice(last.start, last.end));
  const price = changes.some((c) => c.kind === "changed" || c.kind === "new" || c.kind === "dropped");
  return (
    <section aria-label="What the reply changed" className="mt-5 rounded-lg bg-panel p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-lg font-bold">{changes.length ? "What the reply changed" : yes ? "The client said yes" : "The reply settled nothing new"}</h3>
        {onUndo && <button type="button" className="link shrink-0 text-sm" onClick={onUndo}>Undo the reply</button>}
      </div>
      {changes.length === 0 && !yes && <p className="mt-1 text-soft">Nothing in it answers an open question. It is kept below the message.</p>}
      {yes && <><p className="mt-1 text-soft">Was that a yes to your brief? Then mark it as agreed, and later messages are checked for extra work.</p><button type="button" className="btn btn-side mt-3" onClick={() => set(agreeOn(draft))}>Mark the brief as agreed</button></>}
      <ul className="-mx-2 mt-2">
        {changes.map((c, i) => (
          <li key={i}>
            <button type="button" onClick={() => onPick(c.id)} className="grid w-full gap-x-4 rounded-md px-2 py-2 text-left hover:bg-white sm:grid-cols-[6.5rem_1fr]">
              <span className={`font-semibold ${c.kind === "settled" ? "text-yes-ink" : "text-ask-ink"}`}>{HOW[c.kind]}</span>
              <span>
                {c.title}: <Said>{c.now}</Said>
                {c.was && <span className="block text-sm text-soft">Before: <Said>{c.was}</Said></span>}
                {c.why && <span className="block text-sm text-soft">{c.why}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {price && <p className="mt-2 text-sm">Something was added or changed. Check your price and your date before you agree.</p>}
    </section>
  );
}

const agreeOn = (d: Draft): Partial<Draft> => ({ agreed: { on: dayText(new Date()), text: agreedText(d) } });

interface ReviewProps { draft: Draft; files: Map<string, string>; sound: Sound; set: Set; active: string; onPick: (id: string) => void; onTab: (t: Tab) => void; notice: ReactNode; onUndo?: () => void }
export function ReviewTab({ draft, files, sound, set, active, onPick, onTab, notice, onUndo }: ReviewProps) {
  const { review, asks, lang } = draft;
  const by = (l: Point["label"]) => review.points.filter((p) => p.label === l);
  const [yes, ask, gap] = [by("confirmed"), by("unclear"), by("missing")];
  const sent = asks.filter((a) => a.on && a.text.trim()), n = sent.length;
  /** Clear words that are two different jobs. After a yes, the price stands and this comes too late. */
  const two = useMemo(() => (draft.agreed || review.kind === "other" ? [] : twoWays(review.points, draft.words, lang)), [draft.agreed, review, draft.words, lang]);
  /** The words came from a voice note, so you can hear the client say them. */
  const listen = (p: Point) => {
    const m = p.heard ? momentOf(draft.media, p.spans.at(-1)) : null, url = m && files.get(m.media.id), sec = m?.piece.sec;
    if (!url || sec === undefined) return null;
    const on = sound.on(url, sec);
    return <button type="button" aria-label={`${on ? "Stop" : "Listen to"} “${p.quotes.join(", ")}” at ${clock(sec)}`} onClick={() => sound.play(url, sec, m!.till)} className="mt-1.5 mr-3 flex shrink-0 items-center self-start rounded-md border border-line px-2.5 py-1.5 text-sm font-semibold text-blue hover:border-blue">{on ? <Pause /> : <Play />}{clock(sec)}</button>;
  };
  const row = (p: Point) => (
    <li key={p.id}>
      <div className="flex gap-2">
      <button type="button" aria-pressed={active === p.id} onClick={() => onPick(p.id)} className="grid min-w-0 flex-1 gap-x-5 rounded-md px-3 py-2.5 text-left hover:bg-panel aria-pressed:bg-tint sm:grid-cols-[8.5rem_1fr]">
        <span className="font-semibold">{p.title}</span>
        <span>
          <span className="font-serif text-[1.08rem]">{p.quotes.map((x) => `“${x}”`).join(", ")}</span>
          {p.label === "unclear" && <span className="block text-sm text-ask-ink">{p.why}</span>}
          {p.asked && <span className="block text-sm text-soft">{p.agreed ? "You asked" : "Answer to"}: {bare(p.asked)}</span>}
          {p.was && <span className="block text-sm text-soft">Before: “{p.was.join("”, “")}”</span>}
        </span>
      </button>
      {listen(p)}
      </div>
      {two.filter((t) => t.point === p.id).map((t) => {
        const at = sent.findIndex((a) => a.id === (t.covered ?? t.id));
        return <p key={t.id} className="-mt-1 px-3 pb-2.5 text-sm sm:pl-[10.5rem]"><b>Two ways to build this:</b> {t.jobs[0]}, or {t.jobs[1]}. {at >= 0 ? `Question ${at + 1} asks which one.` : <button type="button" className="link" onClick={() => set(askWhich(draft, t))}>Ask which one</button>}</p>;
      })}
    </li>
  );
  const group = (mark: "confirmed" | "unclear" | "missing", name: string, note: string, count: number, body: ReactNode) => (
    <section className="mt-8 scroll-mt-16" id={mark} aria-label={name}>
      <h3 className="flex items-center gap-2 text-lg font-bold"><Icon mark={mark} />{name} <span className="font-normal text-soft">{count}</span></h3>
      <p className="mb-2 text-soft">{note}</p>
      {body}
    </section>
  );
  const jump = (mark: "confirmed" | "unclear" | "missing", n: number) => n > 0 && <li><a href={`#${mark}`} className="flex items-center gap-1.5 rounded-sm hover:underline"><Icon mark={mark} /><span><b>{n}</b> {mark}</span></a></li>;
  return (
    <>
      <ul className="mt-5 flex flex-wrap gap-x-3.5 gap-y-1 sm:gap-x-6">{jump("confirmed", yes.length)}{jump("unclear", ask.length)}{jump("missing", gap.length)}</ul>
      {notice}
      {onUndo && <Changes draft={draft} set={set} onPick={onPick} onUndo={onUndo} />}
      {group("confirmed", "Confirmed", yes.length ? "The client’s exact words. Select one to see where they said it." : "Nothing in the message is clear enough to build from yet.", yes.length, <ul className="-mx-3">{yes.map(row)}</ul>)}
      {ask.length > 0 && group("unclear", "Unclear", "Mentioned, but not settled. Do not build from these yet.", ask.length, <ul className="-mx-3">{ask.map(row)}</ul>)}
      {gap.length > 0 && group("missing", "Missing", review.engine === "ai" ? "The message does not mention these." : "Not found by the keyword rules. Please check the message yourself.", gap.length,
        <ul className="mt-3 flex flex-wrap gap-2">{gap.map((p) => <li key={p.id} className="gap-tag">{p.title}</li>)}</ul>)}
      <Real draft={draft} />
      <Actions>
        {n > 0 && <CopyButton main label={n === 1 ? "Copy 1 question" : `Copy ${n} questions`} text={() => questionsText(asks, "chat", lang)} />}
        {n > 0 ? <LinkBox draft={draft} set={set} count={n} /> : <button type="button" className="btn btn-main" onClick={() => onTab("Draft brief")}>Open draft brief</button>}
      </Actions>
    </>
  );
}

/** How real clients start. Numbers only where we counted, and only for the first message. */
function Real({ draft }: { draft: Draft }) {
  const c = draft.replies.length || draft.agreed ? null : compared(draft.review);
  if (!c) return null;
  return (
    <section aria-label="Compared with 250 real requests" className="mt-8 rounded-lg bg-panel p-4 sm:p-5">
      <h3 className="text-lg font-bold">Compared with 250 real requests</h3>
      <p className="mt-1">{comparedText(c)}</p>
      {c.open.length > 0 && <ul className="mt-3 space-y-2.5">{c.open.map((o) => (
        <li key={o.field}>
          <span className="flex justify-between gap-4"><span>{o.percent}% {o.says}</span></span>
          <span aria-hidden className="mt-1 block h-1.5 rounded-full bg-line"><span className="block h-full rounded-full bg-blue" style={{ width: `${o.percent}%` }} /></span>
        </li>
      ))}</ul>}
      <p className="mt-3 text-sm text-soft">English job posts from Upwork, 2024. We labelled each one before this app read it. <a className="link" href="https://github.com/Ritik650/briefready/tree/main/eval" target="_blank" rel="noreferrer">See the count</a></p>
    </section>
  );
}

const Yours = () => <span className="inline-flex items-center gap-1.5 text-sm font-semibold"><Icon mark="you" />Added by you</span>;

let count = 0;
const newId = () => `new-${Date.now()}-${count++}`;

// ---------- Draft brief
/** The client's yes belongs to one exact text. When the text changes, the yes does not move with it. */
function Agreement({ draft, set }: { draft: Draft; set: Set }) {
  const { agreed } = draft, same = agreed?.text === agreedText(draft);
  return (
    <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-lg bg-panel p-4">
      <p className="min-w-60 flex-1">
        {!agreed ? <>Send the brief to your client. They say yes on their own phone, and every later message is then checked for extra work.</>
          : same ? <span className="flex items-start gap-2"><span className="pt-0.5"><Icon mark="confirmed" /></span><span><b>{agreed.by ? `${agreed.by} agreed on ${agreed.on}.` : `Agreed on ${agreed.on}.`}</b>{agreed.code && <> Check code <span className="font-mono whitespace-nowrap">{agreed.code}</span>. <a className="link" href="/agree" target="_blank" rel="noreferrer">Check a copy</a>.</>} Press “Check a later message” next to the client’s words when they write again.</span></span>
            : <span className="flex items-start gap-2"><span className="pt-0.5"><Icon mark="unclear" /></span><span><b>The brief has changed since the yes on {agreed.on}.</b> Send it to your client again.</span></span>}
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {!same && <AgreeBox draft={draft} set={set} />}
        {!same && <button type="button" className="link text-sm" onClick={() => set(agreeOn(draft))}>{agreed ? "They said yes to this version" : "The client said yes"}</button>}
        {agreed && <button type="button" className="link text-sm" onClick={() => set({ agreed: undefined })}>Not agreed after all</button>}
      </div>
    </div>
  );
}

export function BriefTab({ draft, set, onRemove, onLine }: { draft: Draft; set: Set; onRemove: (what: string, undo: Partial<Draft>) => void; onLine: (id: string) => void }) {
  const { lines, words } = draft;
  const [fresh, setFresh] = useState(""); // a new line takes the cursor as soon as it appears
  const put = (id: string, f: (l: Line) => Line) => set({ lines: lines.map((l) => (l.id === id ? f(l) : l)) });
  const remove = (l: Line) => { set({ lines: lines.filter((x) => x !== l) }); onRemove(l.title || "Line", { lines }); };
  const add = () => {
    const id = newId();
    set({ lines: [...lines, { id, field: "extra", title: "", text: "", from: "you", quote: "", why: "", note: "", start: { text: "", from: "you" } }] });
    setFresh(id);
  };
  const row = (l: Line) => {
    const changed = l.start.from === "client" && l.from !== "client";
    const mine = l.from === "you" && !!l.text.trim();
    return (
      <li key={l.id} className="grid gap-x-5 gap-y-1 border-t border-line py-3.5 first:border-t-0 sm:grid-cols-[8.5rem_1fr]">
        {l.field === "extra"
          ? <div><Field autoFocus={l.id === fresh} aria-label="Name of this line" placeholder="Name" value={l.title} onChange={(e) => put(l.id, (x) => ({ ...x, title: e.target.value }))} className="font-semibold" /></div>
          : <label htmlFor={l.id} className="sm:pt-2 font-semibold">{l.title}</label>}
        <div className="min-w-0">
          <div className="flex gap-1.5">
            <Field id={l.id} onFocus={() => onLine(l.id)} aria-label={l.title || "New line"} value={l.text} placeholder={l.field === "extra" ? "What was agreed" : "To be confirmed"} className={l.from === "client" ? "font-serif text-[1.08rem]" : ""}
              onChange={(e) => put(l.id, (x) => editLine(x, e.target.value, words))} />
            <Remove name={l.title || "this line"} onClick={() => remove(l)} />
          </div>
          {l.from === "client" && because(l) && <p className="mt-1 mr-11 text-sm text-soft">{because(l).replace(/^./, (c) => c.toUpperCase())}</p>}
          {(mine || (l.quote && l.from !== "client")) && (
            <div className="mt-1.5 mr-11 text-sm">
              {mine && <Field aria-label={`How you know: ${l.title}`} placeholder="How do you know? For example: client said it on a call" value={l.note} className="mb-1.5 text-sm" onChange={(e) => put(l.id, (x) => ({ ...x, note: e.target.value }))} />}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                {mine && <Yours />}
                {l.quote && l.from !== "client" && <span className="text-soft">Client wrote <Said>{l.quote}</Said>{l.why && l.start.from === "open" ? `. ${l.why}.` : ""}</span>}
                {changed && <button type="button" className="link" onClick={() => put(l.id, (x) => ({ ...x, text: x.start.text, from: x.start.from, note: "" }))}>Undo my change</button>}
              </div>
            </div>
          )}
        </div>
      </li>
    );
  };
  const part = (name: string, note: string, from: Line["from"]) => {
    const mine = lines.filter((l) => l.start.from === from);
    return mine.length > 0 && <section className="mt-7" aria-label={name}><h3 className="text-lg font-bold">{name}</h3><p className="text-soft">{note}</p><ul className="mt-1">{mine.map(row)}</ul></section>;
  };
  return (
    <>
      <p className="mt-6 max-w-[38rem] text-soft">Edit anything. A line you change is marked “Added by you”, so your words never pass as the client’s. “Copy for the client” is a short summary with the open questions, so they can answer in one go.</p>
      <Agreement draft={draft} set={set} />
      {part("Confirmed by the client", "Word for word from the message.", "client")}
      {part("To be confirmed", "Fill these in as answers arrive.", "open")}
      {part("Your own lines", "Not in the client’s message.", "you")}
      <div className="mt-4 flex flex-wrap gap-2 sm:gap-3">
        <button type="button" className="btn btn-side" onClick={add}>Add a line</button>
        <button type="button" className="btn btn-side" onClick={() => window.print()}>Print or save as PDF</button>
        <button type="button" className="btn btn-side" onClick={() => void saveProject(draft)}>Save as one file</button>
      </div>
      <p className="mt-2 max-w-[38rem] text-sm text-soft">The one file holds the brief, the whole conversation, and the voice notes and pictures. It opens in any browser without internet, and you can add it to BriefReady on another device to go on there.</p>
      {!!draft.log?.length && (
        <details className="mt-7">
          <summary className="w-fit cursor-pointer font-semibold">What happened so far</summary>
          <ol className="mt-2 divide-y divide-line border-y border-line">{[...draft.log].reverse().map((e, i) => <li key={i} className="grid gap-x-5 py-2 sm:grid-cols-[10.5rem_1fr]"><span className="text-soft">{timeOf(e.at)}</span><span>{e.what}</span></li>)}</ol>
        </details>
      )}
      <Actions>
        <CopyButton main label="Copy the full brief" text={() => briefText(draft)} />
        <CopyButton label="Copy for the client" text={() => confirmText(draft, draft.lang)} />
      </Actions>
    </>
  );
}

// ---------- Checklist
export function ChecklistTab({ draft, set, onRemove }: { draft: Draft; set: Set; onRemove: (what: string, undo: Partial<Draft>) => void }) {
  const { items } = draft;
  const [fresh, setFresh] = useState("");
  const put = (id: string, change: Partial<Item>) => set({ items: items.map((i) => (i.id === id ? { ...i, ...change } : i)) });
  const edit = (i: Item, text: string) => {
    const same = i.quote && i.start === "client" && i.quote.toLowerCase().replace(/\s+/g, " ").includes(text.trim().toLowerCase().replace(/\s+/g, " ").replace(/ page$/, "")) && text.trim();
    put(i.id, { text, from: same ? "client" : "you" });
  };
  const add = () => {
    const id = newId();
    set({ items: [...items, { id, text: "", from: "you", start: "you", quote: "", done: false }] });
    setFresh(id);
  };
  const row = (i: Item) => (
    <li key={i.id} className="flex items-start gap-1.5 py-1.5">
      <input type="checkbox" checked={i.done} disabled={i.from === "open"} onChange={(e) => put(i.id, { done: e.target.checked })} aria-label={`Done: ${i.text || "new item"}`} className="mt-3 mr-1.5 size-5 shrink-0 accent-blue" />
      <div className="min-w-0 flex-1">
        <Field autoFocus={i.id === fresh} aria-label="Deliverable" placeholder="What will you deliver?" value={i.text} onChange={(e) => edit(i, e.target.value)} className={i.done ? "text-soft line-through" : ""} />
        {i.test !== undefined && i.from !== "open" && <div className="mt-1.5 flex items-start gap-2.5 text-sm"><span className="shrink-0 pt-2 text-soft">Done when</span><Field aria-label={`Done when: ${i.text || "new item"}`} placeholder="What must work?" value={i.test} onChange={(e) => put(i.id, { test: e.target.value })} className="text-sm" /></div>}
        {i.from === "you" && i.text.trim() && <span className="mt-1 inline-block"><Yours /></span>}
        {i.lacks && <span className="mt-1 block text-sm text-ask-ink">Your client says it is not finished: <span className="font-serif">“{i.lacks}”</span></span>}
      </div>
      <Remove name={i.text || "this item"} onClick={() => { set({ items: items.filter((x) => x !== i) }); onRemove(i.text || "item", { items }); }} />
    </li>
  );
  // Grouped by where an item started, so it does not jump away while someone types.
  const sure = items.filter((i) => i.start !== "open"), open = items.filter((i) => i.start === "open"), bare = draft.agreed ? [] : untested(items, draft.lang);
  return (
    <>
      {draft.agreed && sure.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-lg bg-panel p-4">
          {draft.finished ? <p className="flex min-w-60 flex-1 items-start gap-2"><span className="pt-0.5"><Icon mark="confirmed" /></span><span><b>{draft.finished.by} checked the finished work and said yes on {draft.finished.on}.</b> Check code <span className="font-mono whitespace-nowrap">{draft.finished.code}</span>. <a className="link" href="/agree" target="_blank" rel="noreferrer">Check a copy</a>.</span></p>
            : <><p className="min-w-60 flex-1">Is the work done? Your client checks it point by point on their own phone.</p><FinalBox draft={draft} set={set} /></>}
        </div>
      )}
      <section className="mt-7" aria-label="Deliverables">
        <h3 className="text-lg font-bold">What you will deliver</h3>
        <p className="text-soft">Made from confirmed details only. Tick each one when it is done.</p>
        {bare.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-lg bg-panel p-4">
            <p className="min-w-60 flex-1"><b>When is each point finished?</b> 83% of real requests do not say. Give each one a small test, and your client says yes to it as well.</p>
            <button type="button" className="btn btn-side" onClick={() => set({ items: withTests(items, draft.lang) })}>Add the tests</button>
          </div>
        )}
        {sure.length ? <ul className="mt-2">{sure.map(row)}</ul> : <p className="mt-3">Nothing is confirmed yet. Send the questions first.</p>}
        <button type="button" className="btn btn-side mt-3" onClick={add}>Add a deliverable</button>
      </section>
      {open.length > 0 && (
        <section className="mt-8" aria-label="Not agreed yet">
          <h3 className="flex items-center gap-2 text-lg font-bold"><Icon mark="missing" />Not agreed yet</h3>
          <p className="text-soft">Do not start these. Write the agreed version here when the client answers.</p>
          <ul className="mt-2">{open.map(row)}</ul>
        </section>
      )}
      <Actions><CopyButton main label="Copy checklist" text={() => checklistText(items)} /></Actions>
    </>
  );
}

// ---------- Questions
export function QuestionsTab({ draft, set }: { draft: Draft; set: Set }) {
  const { asks, review, lang } = draft;
  const [fresh, setFresh] = useState("");
  const put = (id: string, change: Partial<Ask>) => set({ asks: asks.map((a) => (a.id === id ? { ...a, ...change } : a)) });
  const original = useMemo(() => new Map([...questionsFor(review.points, draft.words, review.kind, lang), ...twoWays(review.points, draft.words, lang)].map((a) => [a.id, a.text])), [review, draft.words, lang]);
  const on = asks.filter((a) => a.on && a.text.trim()).length;
  const row = (a: Ask) => (
    <li key={a.id} className="flex items-start gap-3 py-1.5">
      <input type="checkbox" checked={a.on} onChange={(e) => put(a.id, { on: e.target.checked })} aria-label={`Send: ${a.text || "new question"}`} className="mt-3 size-5 shrink-0 accent-blue" />
      <div className="min-w-0 flex-1">
        <Field autoFocus={a.id === fresh} aria-label="Question" placeholder="Type your question" value={a.text} onChange={(e) => put(a.id, { text: e.target.value })} />
        {original.has(a.id) && original.get(a.id) !== a.text && <button type="button" className="link mt-1 text-sm" onClick={() => put(a.id, { text: original.get(a.id)! })}>Undo my change</button>}
      </div>
    </li>
  );
  const add = () => {
    const id = newId();
    set({ asks: [{ id, field: "project", text: "", on: true }, ...asks] });
    setFresh(id);
  };
  // Your own questions, and the one for two ways, stand first. They push none of the five away.
  const own = (a: Ask) => /^(?:new|two)-/.test(a.id), ranked = asks.filter((a) => !own(a)), first = [...asks.filter(own), ...ranked.slice(0, SHOWN)], later = ranked.slice(SHOWN);
  if (!asks.length) return <p className="mt-7">Every decision is settled. There is nothing to ask.</p>;
  return (
    <>
      <fieldset className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1">
        <legend className="sr-only">Language of the questions</legend>
        <span aria-hidden className="text-soft">Ask in</span>
        {([["en", "English"], ["hi", "Hinglish"]] as const).map(([l, name]) => (
          <label key={l} className="flex min-h-8 items-center gap-2"><input type="radio" name="lang" checked={lang === l} onChange={() => set(inLanguage(draft, l))} className="size-4.5 accent-blue" />{name}</label>
        ))}
      </fieldset>
      <section className="mt-6" aria-label="Ask first">
        <h3 className="text-lg font-bold">Ask first</h3>
        <p className="text-soft">The five gaps that cost most if you guess. Untick any you do not want to send.</p>
        <ul className="mt-2">{first.map(row)}</ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn btn-side" onClick={add}>Add a question</button>
          <CopyButton label="Copy as email" text={() => questionsText(asks, "email", lang)} disabled={!on} />
        </div>
      </section>
      {later.length > 0 && (
        <section className="mt-8" aria-label="Can wait">
          <h3 className="text-lg font-bold">Can wait</h3>
          <p className="text-soft">Tick one to send it now.</p>
          <ul className="mt-2">{later.map(row)}</ul>
        </section>
      )}
      <Actions>
        <CopyButton main label={on === 1 ? "Copy 1 question" : `Copy ${on} questions`} text={() => questionsText(asks, "chat", lang)} disabled={!on} />
        <LinkBox draft={draft} set={set} count={on} />
      </Actions>
    </>
  );
}
