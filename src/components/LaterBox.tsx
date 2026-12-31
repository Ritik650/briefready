"use client";
import { useState } from "react";
import type { Later, Row } from "@/lib/later";
import { isExtra, laterReply, wasOpen } from "@/lib/later";
import type { Draft } from "@/lib/draft";
import { PriceBox } from "./LinkBox";
import { CopyButton, Field } from "./ui";

const NAME: Record<Row["kind"], string> = { agreed: "In the brief", new: "New", changed: "Changed", dropped: "Dropped", reopened: "Open again", open: "Not clear", settled: "Now settled" };

/** What a message after the yes asks for, and an answer to send. The brief itself stays as it was agreed. */
export function LaterBox({ later, draft, set, on, onAdd, onClose }: { later: Later; draft: Draft; set: (c: Partial<Draft>) => void; on: string; onAdd: () => void; onClose: () => void }) {
  const [reply, setReply] = useState(() => laterReply(later, draft.lang));
  const extra = later.rows.filter(isExtra).length, filled = later.rows.filter(wasOpen).length, { rows, unread, price } = later, one = unread.length === 1;
  const title = extra ? `This message asks for ${extra === 1 ? "one thing" : `${extra} things`} beyond the agreed brief`
    : rows.some((r) => r.kind === "open") ? "This message is not clear enough yet"
      : filled ? `This message settles ${filled === 1 ? "a point that was" : `${filled} points that were`} still open`
      : rows.length ? "Nothing here goes beyond the agreed brief" : unread.length ? "Nothing here matches the brief, so please read it yourself" : "This message asks for nothing";
  return (
    <section aria-label="Later message" className="mt-5 rounded-lg bg-panel p-4 sm:p-5">
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="mt-1 text-soft">Compared with the brief your client agreed to on {on}. Nothing in the brief has changed yet.</p>
      {later.notice && <p className="mt-2 text-sm">{later.notice}</p>}
      <ul className="mt-3 divide-y divide-line">
        {rows.map((r, i) => (
          <li key={i} className="grid gap-x-4 py-2 sm:grid-cols-[6.5rem_1fr]">
            <span className={`font-semibold ${isExtra(r) || r.kind === "open" ? "text-ask-ink" : "text-yes-ink"}`}>{NAME[r.kind]}</span>
            <span>
              {r.title}: <span className="font-serif">“{r.now}”</span>
              {r.was && <span className="block text-sm text-soft">Agreed: <span className="font-serif">“{r.was}”</span></span>}
              {r.kind === "open" && r.why && <span className="block text-sm text-soft">{r.why}</span>}
            </span>
          </li>
        ))}
      </ul>
      {filled > 0 && <p className="mt-3">{filled === 1 ? "One point was" : `${filled} points were`} still open when your client said yes. Check if {filled === 1 ? "it changes" : "they change"} your price or your date.</p>}
      {price && extra > 0 && <p className="mt-3"><b>They want this at the same price:</b> <span className="font-serif">“{price}”</span></p>}
      {unread.length > 0 && <div className="mt-3"><p><b>Please read {one ? "this part" : "these parts"} yourself.</b> {one ? "It matches" : "They match"} nothing we check for, and extra work can hide there.</p><ul className="mt-1 list-disc pl-5 font-serif">{unread.map((u, i) => <li key={i}>“{u}”</li>)}</ul></div>}
      <label className="mt-5 block"><span className="font-semibold">Your answer to the client</span><Field value={reply} onChange={(e) => setReply(e.target.value)} className="mt-1.5" /></label>
      <div className="mt-3 flex flex-wrap gap-2">
        {extra + unread.length + filled > 0 && <PriceBox draft={draft} later={later} set={set} />}
        <CopyButton main={extra + unread.length + filled === 0} label="Copy the answer" text={() => reply} />
        {rows.some((r) => r.kind !== "agreed") && <button type="button" className="btn btn-side" onClick={onAdd}>Add it to the brief</button>}
        <button type="button" className="btn btn-side" onClick={onClose}>Leave the brief as it is</button>
      </div>
    </section>
  );
}
