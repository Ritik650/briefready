"use client";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { clientIn, readChat } from "@/lib/chat";
import { MAX_CHARS } from "@/lib/limits";
import type { Added } from "@/lib/media";
import { AddButton, AddedList, useMedia } from "./AddMedia";
import { WhoIsClient } from "./WhoIsClient";

interface Props { open: boolean; agreed: boolean; again: boolean; busy: boolean; error: string; known?: string; onOpen: () => void; onClose: () => void; onSend: (text: string, client: string | undefined, added: Added[]) => void }

/** Where the client's answer goes. It sits under the message, because it is the next part of the same conversation. */
export function ReplyBox({ open, agreed, again, busy, error, known, onOpen, onClose, onSend }: Props) {
  const [text, setText] = useState("");
  const [picked, setPicked] = useState("");
  const chat = useMemo(() => readChat(text.slice(0, MAX_CHARS)), [text]), client = chat ? clientIn(chat, picked || known) : undefined;
  const box = useRef<HTMLTextAreaElement>(null), sound = useRef<HTMLAudioElement>(null);
  const add = useMedia(text, setText), { clear } = add, forget = useRef(clear);
  forget.current = clear;
  useEffect(() => { if (open) box.current?.focus(); else { setText(""); forget.current(); } }, [open]);
  const over = text.length - MAX_CHARS;
  const send = (e?: FormEvent) => { e?.preventDefault(); if (!busy && !add.reading && over <= 0 && text.trim()) onSend(text.trim(), client, add.added); };

  if (!open) return <button type="button" className="btn btn-side mt-3 self-start" onClick={onOpen}>{agreed ? "Check a later message" : again ? "Paste another reply" : "Paste their reply"}</button>;
  return (
    <form onSubmit={send} className="mt-3 rounded-md bg-panel p-3">
      <label htmlFor="reply" className="font-semibold">{agreed ? "Client’s later message" : "Client’s reply"}</label>
      {agreed && <p className="text-sm text-soft">It is compared with the agreed brief. The brief changes only if you say so.</p>}
      <textarea
        id="reply" ref={box} value={text} rows={4} onChange={(e) => setText(e.target.value)} aria-describedby="reply-error"
        onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send(); if (e.key === "Escape") onClose(); }}
        placeholder={agreed ? "Can we also add a login? Same budget please" : "1. 10 February\n2. Home, Menu and Contact\n3. My sister will write it"}
        className="mt-1.5 block max-h-[40vh] min-h-28 w-full resize-y rounded-md border border-[#aab4ca] bg-white p-3 font-serif text-[1.08rem] leading-relaxed placeholder:font-sans placeholder:text-[0.95rem] placeholder:text-[#69748c] focus:outline-3 focus:outline-blue"
      />
      <WhoIsClient id="who-replied" chat={chat} client={client} onPick={setPicked} />
      <p id="reply-error" role="alert" className="mt-1.5 font-semibold text-[#a3261b] empty:hidden">{over > 0 ? `That is ${over.toLocaleString("en")} characters too long.` : add.problem || error}</p>
      <AddedList add={add} sound={sound} />
      <div className="mt-2.5 flex flex-wrap gap-2">
        <button className="btn btn-main" disabled={busy || !!add.reading || over > 0 || !text.trim()}>{busy ? (agreed ? "Reading the message…" : "Reading the reply…") : agreed ? "Check the message" : "Update the brief"}</button>
        <AddButton add={add} busy={busy} />
        <button type="button" className="btn btn-side" onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}
