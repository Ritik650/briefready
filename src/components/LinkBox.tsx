"use client";
import { useState } from "react";
import { type Later } from "@/lib/later";
import { type Extra, makeExtra, makePact, offerUrl, type Pact } from "@/lib/agree";
import type { Draft } from "@/lib/draft";
import { type Link, makeLink, sheetUrl } from "@/lib/link";
import { dayFrom, dayText } from "@/lib/when";
import { Share } from "./Share";

type Set = (c: Partial<Draft>) => void;
const alike = (a: Link, b: Link) => a.lang === b.lang && JSON.stringify(a.asks) === JSON.stringify(b.asks);
const BACK = "The answer comes back as a message with a link in it. Open that link in this browser, or paste the message under “Paste their reply”.";

/** Turns the ticked questions into a link. The client opens it, taps the answers, and sends them back on WhatsApp. */
export function LinkBox({ draft, set, count, main }: { draft: Draft; set: Set; count: number; main?: boolean }) {
  const [link, setLink] = useState<Link | null>(null), n = link?.asks.length ?? count, hi = draft.lang === "hi";
  const make = () => {
    const fresh = makeLink(draft), old = draft.links?.find((l) => alike({ ...l, id: "" }, { ...fresh, id: "" })), use = old ?? fresh;
    if (!old) set({ links: [use, ...(draft.links ?? [])].slice(0, 5) });
    setLink(use);
  };
  return (
    <Share button="Send as a link" main={main} disabled={!count} title="Let your client tap the answers" onOpen={make}
      about={`The link opens a page with your ${n === 1 ? "question" : `${n} questions`} and ready answers. Your client needs no account. The questions travel inside the link, so our server never stores them.`}
      foot={BACK.replace("The answer comes", "The answers come")}
      url={(me) => (link ? sheetUrl(location.origin, link, me) : "")}
      message={(url) => (hi ? `Hi! Kaam shuru karne se pehle ${n} chhote sawaal hain. Yahan tap karke jawab de dijiye, ek minute lagega: ${url}` : `Hi! Before I start, I have ${n === 1 ? "one quick question" : `${n} quick questions`}. You can tap the answers here, it takes about a minute: ${url}`)} />
  );
}

/** Sends the brief itself. The client changes a line or says yes, on their own phone. */
export function AgreeBox({ draft, set, main }: { draft: Draft; set: Set; main?: boolean }) {
  const [pact, setPact] = useState<Pact | null>(null), hi = draft.lang === "hi";
  const make = () => {
    const fresh = makePact(draft), old = draft.pacts?.find((p) => !p.extra && !p.got && p.lang === fresh.lang && JSON.stringify(p.rows) === JSON.stringify(fresh.rows)), use = old ?? fresh;
    if (!old) set({ pacts: [use, ...(draft.pacts ?? [])].slice(0, 4) });
    setPact(use);
  };
  return (
    <Share button="Ask for their yes" main={main} title="Let your client say yes themselves" onOpen={make}
      about="The link opens this brief on your client’s phone. They can change a line, or say yes with their name. You both keep the same dated copy with a check code, and one changed word gives another code. No account, and nothing is stored on a server."
      foot={BACK}
      url={(me) => (pact ? offerUrl(location.origin, pact, me) : "")}
      message={(url) => (hi ? `Hi! Ye raha aapka brief. Ek baar padh lijiye. Kuch badalna ho to wahin badal dijiye, warna haan bol dijiye: ${url}` : `Hi! Here is your brief. Please read it once. Change what is not right, or say yes, right on the page: ${url}`)} />
  );
}

/** Extra work gets a price and a date first. The client says yes or no on their phone. */
export function PriceBox({ draft, later, set }: { draft: Draft; later: Later; set: Set }) {
  const [pact, setPact] = useState<Pact | null>(null), [extra, setExtra] = useState<Extra>({ price: "", date: "" }), hi = draft.lang === "hi";
  const put = (c: Partial<Extra>) => {
    const next = { ...extra, ...c }, fresh = { ...makeExtra(draft, later, next), ...(pact ? { id: pact.id } : {}) };
    if (pact && fresh.next) fresh.next = { ...fresh.next, lines: fresh.next.lines.map((l) => (l.id.startsWith("extra-") && l === fresh.next!.lines.at(-1) ? { ...l, id: `extra-${pact.id}` } : l)) };
    setExtra(next); setPact(fresh);
    set({ pacts: [fresh, ...(draft.pacts ?? []).filter((p) => p.id !== fresh.id)].slice(0, 4) });
  };
  const day = dayFrom(extra.date), iso = day ? `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}` : "";
  return (
    <Share button="Send a price for it" main title="Price first, then the work" onOpen={() => { if (!pact) put({}); }} ready={!!extra.price.trim() || !!extra.date}
      about="Your client sees what is new, your price and the new date, and taps yes or no. Only a yes changes the brief."
      foot={BACK}
      url={(me) => (pact ? offerUrl(location.origin, pact, me) : "")}
      message={(url) => (hi ? `Hi! Ye naya kaam hamare brief me nahi tha. Price aur nayi date yahan hai, haan ya na bol dijiye: ${url}` : `Hi! This is new and was not in our brief. Here are the price and the new date. Please say yes or no on the page: ${url}`)}>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="font-semibold">Price for the extra work</span><input value={extra.price} onChange={(e) => put({ price: e.target.value })} maxLength={80} placeholder="₹4,000 more" className="field mt-1 min-h-11" /></label>
        <label className="block"><span className="font-semibold">New date</span><input type="date" value={iso} onChange={(e) => put({ date: e.target.value ? dayText(new Date(`${e.target.value}T00:00`)) : "" })} className="field mt-1 min-h-11" /></label>
      </div>
      {!extra.price.trim() && !extra.date && <p className="mt-3 text-soft">Fill in a price or a date, and the message appears here.</p>}
    </Share>
  );
}
