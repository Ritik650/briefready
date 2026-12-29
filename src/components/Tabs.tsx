"use client";
import { type KeyboardEvent, type ReactNode, useMemo, useState } from "react";
import { briefText, checklistText, draftQuestions, editLine, type Ask, type Item, type Line, questionsText, SHOWN } from "@/lib/brief";
import type { Draft } from "@/lib/draft";
import type { Point, Review } from "@/lib/types";
import { CopyButton, Field, Icon, Remove } from "./ui";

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
export function ReviewTab({ review, active, onPick, asks, onTab, notice }: { review: Review; active: string; onPick: (id: string) => void; asks: Ask[]; onTab: (t: Tab) => void; notice: ReactNode }) {
  const by = (l: Point["label"]) => review.points.filter((p) => p.label === l);
  const [yes, ask, gap] = [by("confirmed"), by("unclear"), by("missing")];
  const n = asks.filter((a) => a.on && a.text.trim()).length;
  const row = (p: Point) => (
    <li key={p.id}>
      <button type="button" aria-pressed={active === p.id} onClick={() => onPick(p.id)} className="grid w-full gap-x-5 rounded-md px-3 py-2.5 text-left hover:bg-panel aria-pressed:bg-tint sm:grid-cols-[8.5rem_1fr]">
        <span className="font-semibold">{p.title}</span>
        <span>
          <span className="font-serif text-[1.08rem]">{p.quotes.map((x) => `“${x}”`).join(", ")}</span>
          {p.label === "unclear" && <span className="block text-sm text-ask-ink">{p.why}</span>}
        </span>
      </button>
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
      {group("confirmed", "Confirmed", yes.length ? "The client’s exact words. Select one to see where they said it." : "Nothing in the message is clear enough to build from yet.", yes.length, <ul className="-mx-3">{yes.map(row)}</ul>)}
      {ask.length > 0 && group("unclear", "Unclear", "Mentioned, but not settled. Do not build from these yet.", ask.length, <ul className="-mx-3">{ask.map(row)}</ul>)}
      {gap.length > 0 && group("missing", "Missing", review.engine === "ai" ? "The message does not mention these." : "Not found by the keyword rules. Please check the message yourself.", gap.length,
        <ul className="mt-3 flex flex-wrap gap-2">{gap.map((p) => <li key={p.id} className="gap-tag">{p.title}</li>)}</ul>)}
      <Actions>
        <CopyButton main label={n === 1 ? "Copy 1 question" : `Copy ${n} questions`} text={() => questionsText(asks, "chat")} disabled={!n} />
        <button type="button" className="btn btn-side" onClick={() => onTab("Draft brief")}>Open draft brief</button>
      </Actions>
    </>
  );
}

const Yours = () => <span className="inline-flex items-center gap-1.5 text-sm font-semibold"><Icon mark="you" />Added by you</span>;

let count = 0;
const newId = () => `new-${Date.now()}-${count++}`;

// ---------- Draft brief
export function BriefTab({ draft, set, onRemove, onLine }: { draft: Draft; set: Set; onRemove: (what: string, undo: Partial<Draft>) => void; onLine: (id: string) => void }) {
  const { lines, text } = draft;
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
              onChange={(e) => put(l.id, (x) => editLine(x, e.target.value, text))} />
            <Remove name={l.title || "this line"} onClick={() => remove(l)} />
          </div>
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
      <p className="mt-6 max-w-[38rem] text-soft">Edit anything. A line you change is marked “Added by you”, so your words never pass as the client’s.</p>
      {part("Confirmed by the client", "Word for word from the message.", "client")}
      {part("To be confirmed", "Fill these in as answers arrive.", "open")}
      {part("Your own lines", "Not in the client’s message.", "you")}
      <button type="button" className="btn btn-side mt-4" onClick={add}>Add a line</button>
      <Actions>
        <CopyButton main label="Copy the full brief" text={() => briefText(draft)} />
        <span className="hidden text-sm text-soft sm:inline">With the checklist, the questions and the original message.</span>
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
        {i.from === "you" && i.text.trim() && <span className="mt-1 inline-block"><Yours /></span>}
      </div>
      <Remove name={i.text || "this item"} onClick={() => { set({ items: items.filter((x) => x !== i) }); onRemove(i.text || "item", { items }); }} />
    </li>
  );
  // Grouped by where an item started, so it does not jump away while someone types.
  const sure = items.filter((i) => i.start !== "open"), open = items.filter((i) => i.start === "open");
  return (
    <>
      <section className="mt-7" aria-label="Deliverables">
        <h3 className="text-lg font-bold">What you will deliver</h3>
        <p className="text-soft">Made from confirmed details only. Tick each one when it is done.</p>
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
  const { asks, review } = draft;
  const [fresh, setFresh] = useState("");
  const put = (id: string, change: Partial<Ask>) => set({ asks: asks.map((a) => (a.id === id ? { ...a, ...change } : a)) });
  const original = useMemo(() => new Map(draftQuestions(review).map((a) => [a.id, a.text])), [review]);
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
  const first = asks.filter((a, i) => i < SHOWN || a.id.startsWith("new-")), later = asks.filter((a) => !first.includes(a));
  if (!asks.length) return <p className="mt-7">Every decision is settled. There is nothing to ask.</p>;
  return (
    <>
      <section className="mt-7" aria-label="Ask first">
        <h3 className="text-lg font-bold">Ask first</h3>
        <p className="text-soft">The five gaps that cost most if you guess. Untick any you do not want to send.</p>
        <ul className="mt-2">{first.map(row)}</ul>
        <button type="button" className="btn btn-side mt-3" onClick={add}>Add a question</button>
      </section>
      {later.length > 0 && (
        <section className="mt-8" aria-label="Can wait">
          <h3 className="text-lg font-bold">Can wait</h3>
          <p className="text-soft">Tick one to send it now.</p>
          <ul className="mt-2">{later.map(row)}</ul>
        </section>
      )}
      <Actions>
        <CopyButton main label={on === 1 ? "Copy 1 question" : `Copy ${on} questions`} text={() => questionsText(asks, "chat")} disabled={!on} />
        <CopyButton label="Copy as email" text={() => questionsText(asks, "email")} disabled={!on} />
      </Actions>
    </>
  );
}
