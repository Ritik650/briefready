"use client";
import { type FormEvent, useState } from "react";
import { check, isPoint } from "@/lib/check";
import { INFO, titleOf } from "@/lib/decisions";
import { DECISIONS, type Decision, type Review } from "@/lib/types";
import { Icon, type Mark } from "./ui";

/** Everything the AI suggested and what the quote check did with it, open to anyone who wants to look. */
export function Checked({ review: r, words }: { review: Review; words: string }) {
  const n = r.rejected.length;
  return (
    <details className="mt-3">
      <summary className="cursor-pointer font-semibold text-ink">{r.engine === "ai" ? "How the AI was checked" : "Try to fool the check"}</summary>
      {r.engine === "ai" && (
        <>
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
        </>
      )}
      <Fool review={r} words={words} />
    </details>
  );
}

/** Play the AI: type a claim and see what the same check makes of it. */
function Fool({ review: r, words }: { review: Review; words: string }) {
  const kinds = DECISIONS.filter((d) => INFO[d].kinds.includes(r.kind));
  const [field, setField] = useState<Decision>("budget");
  const [claim, setClaim] = useState("");
  const [answer, setAnswer] = useState<{ mark: Mark; text: string } | null>(null);
  const run = (e: FormEvent) => {
    e.preventDefault();
    if (!claim.trim()) return setAnswer({ mark: "missing", text: "Type a few words first." });
    const p = check({ field, quote: claim, by: "ai" }, words, r.kind);
    if (!isPoint(p)) return setAnswer({ mark: "missing", text: "Refused. The client did not write these words." });
    const said = `“${p.quotes.join("”, “")}”`;
    setAnswer(p.excluded ? { mark: "confirmed", text: `Kept as a no. The client wrote ${said}.` } : p.label === "confirmed" ? { mark: "confirmed", text: `Confirmed. The client wrote ${said}.` } : { mark: "unclear", text: `Only Unclear: ${said}. ${p.why}.` });
  };
  return (
    <form onSubmit={run} className="mt-3 border-t border-line pt-3">
      <p id="fool">Play the AI. Make up something the client said, and see if it gets through.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <select aria-label="Decision" value={field} onChange={(e) => { setField(e.target.value as Decision); setAnswer(null); }} className="field w-auto">
          {kinds.map((d) => <option key={d} value={d}>{titleOf(d, r.kind)}</option>)}
        </select>
        <input aria-label="Made-up claim" aria-describedby="fool" value={claim} maxLength={200} placeholder="budget is 50,000" onChange={(e) => { setClaim(e.target.value); setAnswer(null); }} className="field min-w-40 flex-1" />
        <button className="btn btn-side">Check it</button>
      </div>
      <p role="status" className="mt-2 flex gap-2 text-ink empty:hidden">{answer && <><Icon mark={answer.mark} /><span>{answer.text}</span></>}</p>
    </form>
  );
}
