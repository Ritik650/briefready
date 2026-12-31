"use client";
import type { Step } from "@/lib/tour";

/** Opens the client's page beside the brief, so that one person can try both sides. */
const EVENT = "briefready-phone";
export const tryBeside = (url: string) => window.dispatchEvent(new CustomEvent(EVENT, { detail: url }));
export function onTry(open: (url: string) => void): () => void {
  const hear = (e: Event) => open((e as CustomEvent<string>).detail);
  window.addEventListener(EVENT, hear);
  return () => window.removeEventListener(EVENT, hear);
}
/** Is this page shown inside the app, as the client's phone? Then nothing has to travel: the brief is right beside it. */
export const isBeside = (): boolean => { try { return window.self !== window.top && window.top!.location.origin === location.origin; } catch { return false; } };

export function Phone({ url, step, busy, onStep, onClose }: { url: string; step: Step; busy: boolean; onStep: (act: NonNullable<Step["act"]>) => void; onClose: () => void }) {
  return (
    <>
      <div className="flex items-baseline justify-between gap-4 pb-2"><h2 className="font-semibold">Your client’s phone</h2><button type="button" className="link text-sm" onClick={onClose}>Close the phone</button></div>
      <div role="status" className="mb-3 rounded-md bg-panel px-4 py-3">
        <p><b>Step {step.n} of 5.</b> {step.text}</p>
        {step.says && <p className="mt-1 font-serif">“{step.says}”</p>}
        {step.act && <button type="button" className="btn btn-main mt-2.5" disabled={busy} onClick={() => onStep(step.act!)}>{busy ? "Reading…" : step.button}</button>}
      </div>
      <iframe key={url} src={url} title="What your client sees" className="mx-auto min-h-[26rem] w-full max-w-[25rem] grow rounded-[1.9rem] border-[9px] border-ink bg-white" />
    </>
  );
}
