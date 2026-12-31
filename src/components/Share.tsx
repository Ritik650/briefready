"use client";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { dial } from "@/lib/link";
import { tryBeside } from "./Phone";
import { CopyButton } from "./ui";

/** Your name and number. The same word names the event when they change. */
export const ME = "briefready-me";
export interface Me { name: string; phone: string; /** Answers come back by themselves, locked. */ auto: boolean }
export const known = (): Me => { try { const m = JSON.parse(localStorage.getItem(ME) ?? "null"); return { name: String(m?.name ?? ""), phone: String(m?.phone ?? ""), auto: m?.auto !== false }; } catch { return { name: "", phone: "", auto: true }; } };

interface Props {
  button: string; main?: boolean; disabled?: boolean; title: string; about: ReactNode; foot: ReactNode;
  /** Runs when the window opens. The link is made here, so it is only kept when it is wanted. */
  onOpen: () => void; url: (me: Me) => string; message: (url: string, me: Me) => string;
  children?: ReactNode; ready?: boolean;
}
/** The window for every link that goes to the client: your name and number, the message, and the ways to send it. */
export function Share({ button, main, disabled, title, about, foot, onOpen, url, message, children, ready = true }: Props) {
  const box = useRef<HTMLDialogElement>(null), id = title.replace(/\W+/g, "-").toLowerCase();
  const [me, setMe] = useState<Me>({ name: "", phone: "", auto: true });
  const [open, setOpen] = useState(false);
  useEffect(() => setMe(known()), []);
  const change = (c: Partial<Me>) => { const next = { ...me, ...c }; setMe(next); try { localStorage.setItem(ME, JSON.stringify(next)); } catch { /* only a convenience */ } window.dispatchEvent(new Event(ME)); };
  const link = open ? url(me) : "", text = open ? message(link, me) : "", wrong = me.phone.trim() !== "" && !dial(me.phone);
  return (
    <>
      <button type="button" className={`btn ${main ? "btn-main" : "btn-side"}`} onClick={() => { onOpen(); setOpen(true); box.current?.showModal(); }} disabled={disabled}>{button}</button>
      <dialog ref={box} aria-labelledby={id} onClose={() => setOpen(false)} className="m-auto max-h-[92vh] w-[min(94vw,34rem)] overflow-y-auto rounded-lg border border-line p-5 backdrop:bg-ink/40 sm:p-6">
        <h2 id={id} className="text-xl font-bold">{title}</h2>
        <p className="mt-2 text-soft">{about}</p>
        {children}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="font-semibold">Your name</span><input value={me.name} onChange={(e) => change({ name: e.target.value })} maxLength={60} autoComplete="name" placeholder="Optional" className="field mt-1 min-h-11" /></label>
          <label className="block"><span className="font-semibold">Your WhatsApp number</span><input value={me.phone} onChange={(e) => change({ phone: e.target.value })} type="tel" autoComplete="tel" placeholder="Optional" aria-describedby={`${id}-phone`} aria-invalid={wrong} className="field mt-1 min-h-11" /></label>
        </div>
        <p id={`${id}-phone`} className={`mt-1.5 text-sm ${wrong ? "font-semibold text-[#a3261b]" : "text-soft"}`}>{wrong ? "Please check the number. Outside India, start with the country code." : "With your number, the answers open straight in your chat."}</p>
        <label className="mt-4 flex items-start gap-2.5"><input type="checkbox" checked={me.auto} onChange={(e) => change({ auto: e.target.checked })} className="mt-1 size-4.5 shrink-0 accent-blue" /><span>Let the answer appear here by itself<span className="block text-sm text-soft">It is locked on your client’s phone. Our server passes it on, cannot read it, and forgets it when it is here, or after 12 hours. It comes on WhatsApp too.</span></span></label>
        {ready ? <>
          <h3 className="mt-4 font-semibold">Message to send</h3>
          <p tabIndex={0} className="mt-1 max-h-36 overflow-y-auto rounded-md bg-panel p-3 text-[0.95rem] break-words">{text}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <CopyButton main label="Copy the message" text={() => text} />
            <a className="btn btn-side" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">Open WhatsApp</a>
            <button type="button" className="btn btn-side max-lg:hidden" onClick={() => { box.current?.close(); tryBeside(link); }}>Try it side by side</button>
            <a className="btn btn-side" href={link} target="_blank" rel="noreferrer">See what they see</a>
          </div>
          <p className="mt-4 text-sm text-soft">{foot}</p>
        </> : null}
        <button type="button" className="btn btn-side mt-4" onClick={() => box.current?.close()}>Close</button>
      </dialog>
    </>
  );
}
