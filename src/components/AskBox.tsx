"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { answerTo } from "@/lib/asked";
import { Before, type Look } from "./LaterBox";
import { Icon } from "./ui";

const TRY = ["Who sends the photos?", "When must it be live?", "What did they say about payment?"];
const NAME = { confirmed: "Confirmed", unclear: "Unclear" };

/** "Who sends the photos?" The answer is their own words with the day they were written, never a sentence that was made up. */
export function AskBox({ open, onOpen, onClose, ...look }: Look & { open: boolean; onOpen: () => void; onClose: () => void }) {
  const [asked, setAsked] = useState(""), box = useRef<HTMLInputElement>(null), { draft } = look;
  const found = useMemo(() => (open ? answerTo(draft, asked) : null), [open, draft, asked]);
  useEffect(() => { if (open) box.current?.focus(); else setAsked(""); }, [open]);
  if (!open) return <button type="button" className="btn btn-side" onClick={onOpen}>Ask what was said</button>;
  return (
    <section aria-label="What was said" className="mt-3 min-h-0 rounded-md bg-panel p-3 lg:overflow-y-auto">
      <div className="flex items-baseline justify-between gap-4"><label htmlFor="asked" className="font-semibold">What do you want to know?</label><button type="button" className="link text-sm" onClick={onClose}>Close</button></div>
      <input id="asked" ref={box} value={asked} maxLength={200} autoComplete="off" onChange={(e) => setAsked(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }} placeholder="Did they ask for a blog?" aria-describedby="asked-note" className="field mt-1.5 min-h-11" />
      <div role="status">
        {found && (
          <>
            {found.near && <p className="mt-2.5 font-semibold">Nothing says exactly this. These words come closest.</p>}
            {found.told.length > 0 && <ul className="mt-1 divide-y divide-line">{found.told.map((h, i) => <Before key={i} h={h} {...look}>{h.label && <span className="flex items-center gap-1.5 text-sm"><Icon mark={h.label} />{NAME[h.label]}, {h.title!.toLowerCase()}</span>}</Before>)}</ul>}
            {found.missing.length > 0 && <p className="mt-2.5 flex items-start gap-2"><span className="pt-0.5"><Icon mark="missing" /></span><span>Nobody has mentioned this yet: {found.missing.join(", ").toLowerCase()}.</span></p>}
            {!found.told.length && !found.missing.length && <p className="mt-2.5 font-semibold">{found.messages === 1 ? "The message does not say this." : `None of the ${found.messages} messages says this.`}</p>}
            {found.brief && <p className="mt-2 text-sm">The agreed brief says <span className="font-serif">“{found.brief}”</span>.</p>}
          </>
        )}
      </div>
      {!found && <p className="mt-2.5 flex flex-wrap gap-2">{TRY.map((q) => <button key={q} type="button" className="rounded-full border border-[#aab4ca] bg-white px-3 py-1.5 text-sm hover:border-blue" onClick={() => setAsked(q)}>{q}</button>)}</p>}
      <p id="asked-note" className="mt-2.5 text-sm text-soft">You get the words from the conversation, or hear that nobody said it. No AI is asked.</p>
    </section>
  );
}
