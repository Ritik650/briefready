"use client";
import { useEffect, useRef, useState } from "react";
import type { Draft } from "@/lib/draft";
import { dial, type Link, makeLink, sheetUrl } from "@/lib/link";
import { CopyButton } from "./ui";

const ME = "briefready-me";
const known = () => { try { const m = JSON.parse(localStorage.getItem(ME) ?? "null"); return { name: String(m?.name ?? ""), phone: String(m?.phone ?? "") }; } catch { return { name: "", phone: "" }; } };
const alike = (a: Link, b: Link) => a.lang === b.lang && JSON.stringify(a.asks) === JSON.stringify(b.asks);

/** Turns the ticked questions into a link. The client opens it, taps the answers, and sends them back on WhatsApp. */
export function LinkBox({ draft, set, count, main }: { draft: Draft; set: (c: Partial<Draft>) => void; count: number; main?: boolean }) {
  const box = useRef<HTMLDialogElement>(null);
  const [link, setLink] = useState<Link | null>(null);
  const [me, setMe] = useState({ name: "", phone: "" });
  useEffect(() => setMe(known()), []);
  const open = () => {
    const fresh = makeLink(draft), old = draft.links?.find((l) => alike({ ...l, id: "" }, { ...fresh, id: "" })), use = old ?? fresh;
    if (!old) set({ links: [use, ...(draft.links ?? [])].slice(0, 5) });
    setLink(use);
    box.current?.showModal();
  };
  const change = (c: Partial<typeof me>) => { const next = { ...me, ...c }; setMe(next); try { localStorage.setItem(ME, JSON.stringify(next)); } catch { /* only a convenience */ } };
  const url = link ? sheetUrl(location.origin, link, me) : "", hi = draft.lang === "hi", n = link?.asks.length ?? 0;
  const message = hi ? `Hi! Kaam shuru karne se pehle ${n} chhote sawaal hain. Yahan tap karke jawab de dijiye, ek minute lagega: ${url}` : `Hi! Before I start, I have ${n === 1 ? "one quick question" : `${n} quick questions`}. You can tap the answers here, it takes about a minute: ${url}`;
  const wrong = me.phone.trim() !== "" && !dial(me.phone);
  return (
    <>
      <button type="button" className={`btn ${main ? "btn-main" : "btn-side"}`} onClick={open} disabled={!count}>Send as a link</button>
      <dialog ref={box} aria-labelledby="link-title" className="m-auto max-h-[92vh] w-[min(94vw,34rem)] overflow-y-auto rounded-lg border border-line p-5 backdrop:bg-ink/40 sm:p-6">
        <h2 id="link-title" className="text-xl font-bold">Let your client tap the answers</h2>
        <p className="mt-2 text-soft">The link opens a page with your {n === 1 ? "question" : `${n} questions`} and ready answers. Your client needs no account. The questions travel inside the link, so our server never stores them.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="font-semibold">Your name</span><input value={me.name} onChange={(e) => change({ name: e.target.value })} maxLength={60} autoComplete="name" placeholder="Optional" className="field mt-1 min-h-11" /></label>
          <label className="block"><span className="font-semibold">Your WhatsApp number</span><input value={me.phone} onChange={(e) => change({ phone: e.target.value })} type="tel" autoComplete="tel" placeholder="Optional" aria-describedby="phone-note" aria-invalid={wrong} className="field mt-1 min-h-11" /></label>
        </div>
        <p id="phone-note" className={`mt-1.5 text-sm ${wrong ? "font-semibold text-[#a3261b]" : "text-soft"}`}>{wrong ? "Please check the number. Outside India, start with the country code." : "With your number, the answers open straight in your chat."}</p>
        <h3 className="mt-4 font-semibold">Message to send</h3>
        <p tabIndex={0} className="mt-1 max-h-36 overflow-y-auto rounded-md bg-panel p-3 text-[0.95rem] break-words">{message}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <CopyButton main label="Copy the message" text={() => message} />
          <a className="btn btn-side" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">Open WhatsApp</a>
          <a className="btn btn-side" href={url} target="_blank" rel="noreferrer">See what they see</a>
        </div>
        <p className="mt-4 text-sm text-soft">The answers come back as a message with a link in it. Open that link in this browser, or paste the message under “Paste their reply”.</p>
        <button type="button" className="btn btn-side mt-4" onClick={() => box.current?.close()}>Close</button>
      </dialog>
    </>
  );
}
