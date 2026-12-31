"use client";
import { type ComponentProps, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";

export type Mark = "confirmed" | "unclear" | "missing" | "you";
const PATHS: Record<Mark, ReactNode> = {
  confirmed: <path d="M4.5 8.3l2.4 2.4 4.6-5" />,
  unclear: <><path d="M6 6.2a2 2 0 1 1 2.9 1.8c-.6.3-.9.7-.9 1.3" /><path d="M8 11.6v.01" /></>,
  missing: <path d="M5 8h6" />,
  you: <path d="M8 4.8v6.4M4.8 8h6.4" />,
};
const TONE: Record<Mark, string> = {
  confirmed: "fill-yes text-yes-ink", unclear: "fill-ask text-ask-ink", missing: "fill-white text-soft", you: "fill-tint text-blue",
};
/** The sign that goes with each label, so colour is never the only difference. */
export function Icon({ mark }: { mark: Mark }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={`inline-block size-5 shrink-0 ${TONE[mark]}`}>
      <circle cx="8" cy="8" r="7.2" stroke={mark === "missing" ? "currentColor" : "none"} strokeDasharray={mark === "missing" ? "2.2 2" : undefined} />
      <g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{PATHS[mark]}</g>
    </svg>
  );
}

export function Remove({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={`Remove ${name}`} title="Remove" onClick={onClick} className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-md text-soft hover:bg-panel hover:text-ink">
      <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M4 4l8 8M12 4l-8 8" /></svg>
    </button>
  );
}

/** A text field that grows with its text. */
export function Field({ className = "", ...rest }: ComponentProps<"textarea">) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || CSS.supports("field-sizing", "content")) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [rest.value]);
  return <textarea ref={ref} rows={1} className={`field ${className}`} {...rest} />;
}

async function toClipboard(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* older browser, or permission refused */ }
  const box = document.createElement("textarea");
  box.value = text;
  box.style.cssText = "position:fixed;opacity:0";
  document.body.append(box);
  box.select();
  try { return document.execCommand("copy"); } catch { return false; } finally { box.remove(); }
}

export function CopyButton({ label, done = "Copied", text, main, disabled }: { label: string; done?: string; text: () => string; main?: boolean; disabled?: boolean }) {
  const [state, setState] = useState<"" | "done" | "failed">("");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (state !== "done") return;
    const t = setTimeout(() => setState(""), 2200);
    return () => clearTimeout(t);
  }, [state]);
  const copy = async () => {
    if (await toClipboard(text())) return setState("done");
    setState("failed");
    dialog.current?.showModal();
  };
  return (
    <>
      <button type="button" className={`btn ${main ? "btn-main" : "btn-side"}`} onClick={copy} disabled={disabled}>
        <span className="grid">
          {/* Both words take up space, so the button does not jump when it changes. */}
          <span className={`col-start-1 row-start-1 ${state === "done" ? "invisible" : ""}`}>{label}</span>
          <span aria-hidden={state !== "done"} className={`col-start-1 row-start-1 ${state === "done" ? "" : "invisible"}`}>{done}</span>
        </span>
      </button>
      <span role="status" className="sr-only">{state === "done" ? done : ""}</span>
      <dialog ref={dialog} className="m-auto w-[min(92vw,40rem)] rounded-lg border border-line p-5 backdrop:bg-ink/40">
        <p className="mb-3 font-semibold">This browser blocked copying. Select the text and copy it yourself.</p>
        <textarea readOnly value={state === "failed" ? text() : ""} onFocus={(e) => e.currentTarget.select()} className="h-64 w-full border border-line p-3" aria-label="Text to copy" />
        <button type="button" className="btn btn-side mt-3" onClick={() => dialog.current?.close()}>Close</button>
      </dialog>
    </>
  );
}
