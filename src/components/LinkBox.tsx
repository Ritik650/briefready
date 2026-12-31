"use client";
import { useEffect, useState } from "react";
import { type Later } from "@/lib/later";
import { type Extra, makeExtra, makeFinal, makePact, offerUrl, type Pact } from "@/lib/agree";
import type { Draft } from "@/lib/draft";
import { testFor, untested, withTests } from "@/lib/finish";
import { type Link, makeLink, sheetUrl } from "@/lib/link";
import { agreedDay, workOut } from "@/lib/price";
import { newKey } from "@/lib/relay";
import { dayFrom, dayText } from "@/lib/when";
import { type Me, Share } from "./Share";

type Set = (c: Partial<Draft>) => void;
const alike = (a: Link, b: Link) => a.lang === b.lang && JSON.stringify(a.asks) === JSON.stringify(b.asks);
const BACK = "On WhatsApp the answer has a link in it. Open that link in this browser, or paste the message under “Paste their reply”.";
/** Without the key in the link, the answer only comes back on WhatsApp. */
const keyed = <T extends { key?: string }>(x: T, me: Me): T => (me.auto ? x : { ...x, key: undefined });

/** Turns the ticked questions into a link. The client opens it, taps the answers, and sends them back on WhatsApp. */
export function LinkBox({ draft, set, count, main }: { draft: Draft; set: Set; count: number; main?: boolean }) {
  const [link, setLink] = useState<Link | null>(null), n = link?.asks.length ?? count, hi = draft.lang === "hi";
  const make = () => {
    const fresh = { ...makeLink(draft), key: newKey() }, old = draft.links?.find((l) => alike({ ...l, id: "" }, { ...fresh, id: "" })), use = old ?? fresh;
    if (!old) set({ links: [use, ...(draft.links ?? [])].slice(0, 5) });
    setLink(use);
  };
  return (
    <Share button="Send as a link" main={main} disabled={!count} title="Let your client tap the answers" onOpen={make}
      about={`The link opens a page with your ${n === 1 ? "question" : `${n} questions`} and ready answers. Your client needs no account. The questions travel inside the link, so our server never stores them.`}
      foot={BACK.replace("the answer has", "the answers have")}
      url={(me) => (link ? sheetUrl(location.origin, keyed(link, me), me) : "")}
      message={(url) => (hi ? `Hi! Kaam shuru karne se pehle ${n} chhote sawaal hain. Yahan tap karke jawab de dijiye, ek minute lagega: ${url}` : `Hi! Before I start, I have ${n === 1 ? "one quick question" : `${n} quick questions`}. You can tap the answers here, it takes about a minute: ${url}`)} />
  );
}

/** Sends the brief itself. The client changes a line or says yes, on their own phone. */
export function AgreeBox({ draft, set, main }: { draft: Draft; set: Set; main?: boolean }) {
  const [pact, setPact] = useState<Pact | null>(null), hi = draft.lang === "hi", bare = untested(draft.items, draft.lang), tests = draft.items.filter((i) => i.from !== "open" && i.text.trim() && i.test?.trim());
  // "Order cakes online" explains it better than one more page.
  const eg = bare.find((i) => !/ page$/i.test(i.text)) ?? bare[0], had = tests.find((i) => !/ page$/i.test(i.text)) ?? tests[0];
  const make = (c: Partial<Draft> = {}) => {
    const fresh = { ...makePact({ ...draft, ...c }), key: newKey() }, old = draft.pacts?.find((p) => !p.extra && !p.got && !p.final && p.lang === fresh.lang && JSON.stringify(p.rows) === JSON.stringify(fresh.rows)), use = old ?? fresh;
    if (!old || c.items) set({ ...c, ...(old ? {} : { pacts: [use, ...(draft.pacts ?? [])].slice(0, 4) }) });
    setPact(use);
  };
  return (
    <Share button="Ask for their yes" main={main} title="Let your client say yes themselves" onOpen={() => make()}
      about="The link opens this brief on your client’s phone. They can change a line, or say yes with their name. You both keep the same dated copy with a check code, and one changed word gives another code. No account, and nothing is stored on a server."
      foot={BACK}
      url={(me) => (pact ? offerUrl(location.origin, keyed(pact, me), me) : "")}
      message={(url) => (hi ? `Hi! Ye raha aapka brief. Ek baar padh lijiye. Kuch badalna ho to wahin badal dijiye, warna haan bol dijiye: ${url}` : `Hi! Here is your brief. Please read it once. Change what is not right, or say yes, right on the page: ${url}`)}>
      {bare.length > 0 ? (
        <div className="mt-4 rounded-md bg-panel p-3.5">
          <p><b>When is each point finished?</b> Add a small test, and your client says yes to it as well. For example: {eg!.text}, done when {testFor(eg!.text, draft.lang)}.</p>
          <button type="button" className="btn btn-side mt-2.5" onClick={() => make({ items: withTests(draft.items, draft.lang) })}>Add the tests</button>
        </div>
      ) : tests.length > 0 && <p className="mt-4 rounded-md bg-panel p-3.5">{tests.length === 1 ? "One point has" : `${tests.length} points have`} a small test, such as: {had.text}, done when {had.test}. You can change the words in your checklist.</p>}
    </Share>
  );
}

/** When the work is done, the client checks every point. Then the last yes has a date and a code as well. */
export function FinalBox({ draft, set, main }: { draft: Draft; set: Set; main?: boolean }) {
  const [pact, setPact] = useState<Pact | null>(null), hi = draft.lang === "hi";
  const make = () => {
    const fresh = { ...makeFinal(draft), key: newKey() }, old = draft.pacts?.find((p) => p.final && !p.got && p.lang === fresh.lang && JSON.stringify(p.rows) === JSON.stringify(fresh.rows)), use = old ?? fresh;
    if (!old) set({ pacts: [use, ...(draft.pacts ?? [])].slice(0, 4) });
    setPact(use);
  };
  return (
    <Share button="Ask for the final yes" main={main} disabled={!draft.items.some((i) => i.from !== "open" && i.text.trim())} title="Let your client check the finished work" onOpen={make}
      about="The link opens your checklist on your client’s phone. They press “Not yet” where something is missing, or say yes with their name. You both keep the same dated copy with a check code."
      foot={BACK}
      url={(me) => (pact ? offerUrl(location.origin, keyed(pact, me), me) : "")}
      message={(url) => (hi ? `Hi! Kaam poora ho gaya. Yahan har point check kar lijiye. Kuch baaki ho to wahin likh dijiye, warna haan bol dijiye: ${url}` : `Hi! The work is finished. Please check each point here. Write what is still missing, or say yes, right on the page: ${url}`)} />
  );
}

const RATE = "briefready-rate";
/** Extra work gets a price and a date first. The client says yes or no on their phone. */
export function PriceBox({ draft, later, set }: { draft: Draft; later: Later; set: Set }) {
  const [pact, setPact] = useState<Pact | null>(null), [extra, setExtra] = useState<Extra>({ price: "", date: "" }), hi = draft.lang === "hi";
  const put = (c: Partial<Extra>) => {
    const next = { ...extra, ...c }, fresh = { ...makeExtra(draft, later, next), key: pact?.key ?? newKey(), ...(pact ? { id: pact.id } : {}) };
    if (pact && fresh.next) fresh.next = { ...fresh.next, lines: fresh.next.lines.map((l) => (l.id.startsWith("extra-") && l === fresh.next!.lines.at(-1) ? { ...l, id: `extra-${pact.id}` } : l)) };
    setExtra(next); setPact(fresh);
    set({ pacts: [fresh, ...(draft.pacts ?? []).filter((p) => p.id !== fresh.id)].slice(0, 4) });
  };
  // What one day costs stays the same for a while, so this browser remembers it.
  const [work, setWork] = useState({ days: "", rate: "" }), live = agreedDay(draft);
  useEffect(() => { try { setWork({ days: "", rate: localStorage.getItem(RATE) ?? "" }); } catch { /* only a convenience */ } }, []);
  const count = (c: Partial<typeof work>) => {
    const next = { ...work, ...c };
    setWork(next); put(workOut(draft, next));
    if (c.rate !== undefined) try { localStorage.setItem(RATE, c.rate); } catch { /* only a convenience */ }
  };
  const day = dayFrom(extra.date), iso = day ? `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}` : "";
  return (
    <Share button="Send a price for it" main title="Price first, then the work" onOpen={() => { if (!pact) put({}); }} ready={!!extra.price.trim() || !!extra.date}
      about="Your client sees what is new, your price and the new date, and taps yes or no. Only a yes changes the brief."
      foot={BACK}
      url={(me) => (pact ? offerUrl(location.origin, keyed(pact, me), me) : "")}
      message={(url) => (hi ? `Hi! Ye naya kaam hamare brief me nahi tha. Price aur nayi date yahan hai, haan ya na bol dijiye: ${url}` : `Hi! This is new and was not in our brief. Here are the price and the new date. Please say yes or no on the page: ${url}`)}>
      <div className="mt-4 grid gap-3 rounded-md bg-panel p-3.5 sm:grid-cols-2">
        <label className="block"><span className="font-semibold">Extra days of work</span><input value={work.days} onChange={(e) => count({ days: e.target.value })} inputMode="decimal" maxLength={6} placeholder="2" className="field mt-1 min-h-11" /></label>
        <label className="block"><span className="font-semibold">Your price for one day</span><input value={work.rate} onChange={(e) => count({ rate: e.target.value })} maxLength={20} placeholder="₹4,000" className="field mt-1 min-h-11" /></label>
        <p className="text-sm text-soft sm:col-span-2">This fills in the price{live ? ` and moves the agreed date, ${dayText(live)}, by these days` : ""}. Change both below if you like. Your day price is not sent.</p>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="font-semibold">Price for the extra work</span><input value={extra.price} onChange={(e) => put({ price: e.target.value })} maxLength={80} placeholder="₹4,000 more" className="field mt-1 min-h-11" /></label>
        <label className="block"><span className="font-semibold">New date</span><input type="date" value={iso} onChange={(e) => put({ date: e.target.value ? dayText(new Date(`${e.target.value}T00:00`)) : "" })} className="field mt-1 min-h-11" /></label>
      </div>
      {!extra.price.trim() && !extra.date && <p className="mt-3 text-soft">Fill in a price or a date, and the message appears here.</p>}
    </Share>
  );
}
