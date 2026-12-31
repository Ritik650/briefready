"use client";
import { useEffect, useState } from "react";
import { checkCopy, copyOf, type Offer, PARTS, readOffer, today, type Verdict, verdictMessage, verdictUrl } from "@/lib/agree";
import { codeOf } from "@/lib/code";
import { loadDraft } from "@/lib/draft";
import { isKey, post } from "@/lib/relay";
import { shelved } from "@/lib/shelf";
import { CopyButton, Field, Icon } from "./ui";

interface Mine { by: string; changes: Record<number, string>; also: string }
const NOTHING: Mine = { by: "", changes: {}, also: "" };
const key = (id: string) => `briefready-yes-${id}`;
/** A phone may close the page while WhatsApp is open, so the answer is kept in this browser. */
const kept = (id: string): Mine => { try { const m = JSON.parse(localStorage.getItem(key(id)) ?? "null"); return m && typeof m.by === "string" && typeof m.also === "string" ? { ...NOTHING, ...m } : NOTHING; } catch { return NOTHING; } };

/** The brief on the client's own phone. They change a line, or say yes with their name. */
export function AgreePage() {
  const [offer, setOffer] = useState<Offer | null | undefined>(undefined), [mine, setMine] = useState<Mine>(NOTHING);
  const [open, setOpen] = useState<number[]>([]), [own, setOwn] = useState(false), [sent, setSent] = useState(false), [there, setThere] = useState(false), [asked, setAsked] = useState(false);
  useEffect(() => {
    const read = () => {
      const o = location.hash.length > 1 ? readOffer(location.hash) : null, old = o ? kept(o.id) : NOTHING;
      setOffer(o); setMine(old); setOpen(Object.keys(old.changes).map(Number)); setSent(false); setThere(false); setAsked(false);
      setOwn(!!o && [loadDraft(), ...shelved()].some((d) => d?.pacts?.some((p) => p.id === o.id)));
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  if (offer === undefined) return null;
  if (!offer) return <CheckPage broken={location.hash.length > 1} />;

  const { lang, name, rows, extra } = offer, hi = lang === "hi", t = (en: string, hindi: string) => (hi ? hindi : en), site = location.origin;
  const put = (c: Partial<Mine>) => { const next = { ...mine, ...c }; setMine(next); setSent(false); setThere(false); try { localStorage.setItem(key(offer.id), JSON.stringify(next)); } catch { /* the page works without it */ } };
  const changes = Object.entries(mine.changes).map(([n, text]) => ({ n: Number(n), text: text.replace(/\s+/g, " ").trim() })).filter((c) => c.text && rows[c.n]), also = mine.also.trim(), by = mine.by.replace(/\s+/g, " ").trim();
  const clean = !changes.length && !also, on = today();
  const verdict = (yes: boolean): Verdict => ({ id: offer.id, by, on, yes, changes: yes ? changes : [], also: yes ? also : "", code: yes && clean ? codeOf(copyOf(offer, by, on)) : "" });
  const v = verdict(true), message = verdictMessage(site, offer, v), ready = !clean || !!by;
  const NAMES: Record<(typeof PARTS)[number], [string, string?]> = {
    new: [t("What is new", "Naya kaam")], make: [t("What will be made", "Ye banega")], words: [t("In your words", "Aapke shabdon me")], no: [t("Not included", "Isme shamil nahi")],
    added: [t(`Added by ${name || "the maker"}`, `${name || "Banane wale"} ne joda`), t("You did not write this, so please check it.", "Ye aapne nahi likha tha, isliye dhyan se dekhiye.")],
    open: [t("Still open", "Abhi tay nahi hua"), t("Not part of your yes. It is settled later.", "Ye aapki haan me shamil nahi hai. Baad me tay hoga.")],
  };
  /** It goes back by itself when the link allows that, and WhatsApp opens with the same words as the copy. */
  const send = (label: string, x: Verdict, main = true) => <a className={`btn ${main ? "btn-main" : "btn-side"}`} href={`https://wa.me/${offer.phone}?text=${encodeURIComponent(verdictMessage(site, offer, x))}`} target="_blank" rel="noreferrer" onClick={() => { setSent(true); if (isKey(offer.key)) void post(offer.key, verdictUrl(site, x)).then(setThere); }}>{label}</a>;
  const needName = () => { setAsked(true); document.getElementById("by")?.focus(); };

  return (
    <main lang={hi ? "hi-Latn" : "en"} className="mx-auto max-w-[36rem] px-5 pt-7">
      <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-balance">{extra ? t(`${name ? `${name} sends you` : "Here is"} a price for the extra work`, `${name ? `${name} ne` : "Yahan"} naye kaam ka price ${name ? "bheja hai" : "hai"}`) : t(name ? `${name}’s brief for your project` : "The brief for your project", name ? `${name} ka brief aapke project ke liye` : "Aapke project ka brief")}</h1>
      <p className="mt-2 text-soft">{extra ? t("This was not in the brief you agreed. The work starts only after your yes.", "Ye kaam pehle wale brief me nahi tha. Aapki haan ke baad hi shuru hoga.") : t("Please read it once. Change what is not right, or say yes at the end. There is nothing to sign up for.", "Ek baar padh lijiye. Jo sahi nahi hai use badal dijiye, ya aakhir me haan kahiye. Koi sign-up nahi hai.")}</p>
      {own && <p className="mt-4 rounded-md bg-panel px-4 py-3">You made this link, and this is what your client sees. To try it, answer below and press “Put this in my brief”.</p>}

      {(extra ? (["new"] as const) : PARTS).map((part) => {
        const all = rows.map((r, n) => ({ r, n })).filter(({ r }) => r.part === part), list = all.filter(({ r }) => part !== "open" || r.text), silent = all.filter((x) => !list.includes(x)), [title, note] = NAMES[part];
        if (!all.length) return null;
        return (
          <section key={part} aria-label={title} className="mt-7">
            <h2 className="flex items-center gap-2 text-lg font-bold">{part === "open" ? <Icon mark="missing" /> : part === "added" ? <Icon mark="you" /> : null}{title}</h2>
            {note && <p className="text-soft">{note}</p>}
            <ul className="mt-1.5 divide-y divide-line">
              {list.map(({ r, n }) => (
                <li key={n} className="py-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 pt-1">
                      {r.title && part !== "no" && <span className="block text-sm text-soft">{r.title}</span>}
                      <span className={["words", "no", "new", "open"].includes(part) ? "font-serif text-[1.08rem]" : "font-semibold"}>{part === "make" || part === "added" ? r.text : `“${r.text}”`}</span>
                    </p>
                    {!extra && part !== "open" && !open.includes(n) && <button type="button" aria-label={`${t("Change this", "Ye badlein")}: ${r.title} ${r.text}`} className="link shrink-0 py-2 text-sm" onClick={() => setOpen([...open, n])}>{t("Change this", "Ye badlein")}</button>}
                  </div>
                  {open.includes(n) && (
                    <div className="mt-1.5">
                      <Field autoFocus aria-label={`${t("What should it be instead", "Iski jagah kya hona chahiye")}: ${r.text}`} placeholder={t("What should it be instead?", "Iski jagah kya hona chahiye?")} value={mine.changes[n] ?? ""} onChange={(e) => put({ changes: { ...mine.changes, [n]: e.target.value } })} />
                      <button type="button" className="link mt-1.5 text-sm" onClick={() => { const { [n]: _, ...rest } = mine.changes; put({ changes: rest }); setOpen(open.filter((x) => x !== n)); }}>{t("It is right after all", "Nahi, ye sahi hai")}</button>
                    </div>
                  )}
                </li>
              ))}
              {silent.length > 0 && <li className="py-2.5"><span className="block text-sm text-soft">{t("Not mentioned yet", "Abhi bataya nahi")}</span>{silent.map(({ r }) => r.title).join(", ")}</li>}
            </ul>
          </section>
        );
      })}

      {extra ? (
        <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded-lg bg-panel p-4 text-lg">
          {extra.price && <><dt className="text-soft">{t("Price", "Price")}</dt><dd className="font-bold">{extra.price}</dd></>}
          {extra.date && <><dt className="text-soft">{t("New date", "Nayi date")}</dt><dd className="font-bold">{extra.date}</dd></>}
        </dl>
      ) : (
        <label className="mt-8 block border-t border-line pt-6"><span className="font-semibold">{t("Is something missing?", "Kuch chhoot gaya hai?")}</span>
          <Field value={mine.also} onChange={(e) => put({ also: e.target.value })} placeholder={t("You can leave this empty", "Khaali bhi chhod sakte hain")} className="mt-2 min-h-11" /></label>
      )}

      <label className="mt-6 block"><span className="font-semibold">{t("Your name", "Aapka naam")}</span>
        <input id="by" value={mine.by} maxLength={60} autoComplete="name" onChange={(e) => put({ by: e.target.value })} aria-describedby="by-note" aria-invalid={asked && !ready} className="field mt-1 min-h-11" /></label>
      <p id="by-note" className={`mt-1.5 text-sm ${asked && !ready ? "font-semibold text-[#a3261b]" : "text-soft"}`}>{asked && !ready ? t("Please write your name first. It stands next to your yes.", "Pehle apna naam likhiye. Wo aapki haan ke saath rahega.") : t("It stands next to your yes, with today’s date.", "Ye aapki haan ke saath rahega, aaj ki date ke saath.")}</p>

      {clean && by && (
        <section aria-label={t("Your copy", "Aapki copy")} className="mt-6 rounded-lg bg-panel p-4">
          <p>{t("When you say yes, this code goes with the brief:", "Haan kahne par brief ke saath ye code jayega:")} <b className="font-mono text-lg whitespace-nowrap">{v.code}</b></p>
          <p className="mt-1 text-sm text-soft">{t("It is worked out from the words above. Your message stays in your chat, so you have the same copy. If anyone changes a word later, the code no longer fits.", "Ye code upar ke shabdon se bana hai. Message aapki chat me rahega, to wahi copy aapke paas bhi hai. Baad me koi ek shabd bhi badle, to code match nahi karega.")}</p>
        </section>
      )}

      {isKey(offer.key) && <p className="mt-5 text-sm text-soft">{t("Nothing leaves this page before you press a button below. Your answer is then locked on this phone, so the server that passes it on cannot read it. WhatsApp opens with the same text.", "Neeche button dabane se pehle kuch bhi is page se bahar nahi jata. Phir jawab isi phone par lock hota hai, isliye use pahunchane wala server use padh nahi sakta. WhatsApp wahi text ke saath khulta hai.")}</p>}

      <div className="sticky bottom-0 mt-6 border-t border-line bg-white py-3">
        <p role="status" className="mb-2 text-sm text-soft empty:hidden">{there ? t(`Sent. ${name || "The other side"} has your answer now. Press send in WhatsApp as well, so that the copy stays in your chat.`, `Bhej diya. ${name || "Unke"} paas jawab pahunch gaya. WhatsApp me bhi send dabaiye, taaki copy aapki chat me rahe.`) : sent ? t("Now press send in WhatsApp. If it did not open, copy the answer and paste it in the chat.", "Ab WhatsApp me send dabaiye. Agar WhatsApp nahi khula, to jawab copy karke chat me paste kijiye.") : changes.length || also ? t(`${changes.length + (also ? 1 : 0)} to change`, `${changes.length + (also ? 1 : 0)} badlav`) : ""}</p>
        <div className="flex flex-wrap items-center gap-2">
          {ready ? send(!clean ? t("Send the changes on WhatsApp", "Badlav WhatsApp par bhejiye") : extra ? t("Yes, go ahead", "Haan, kar dijiye") : t("Yes, this is right", "Haan, ye sahi hai"), v)
            : <button type="button" className="btn btn-main" onClick={needName}>{extra ? t("Yes, go ahead", "Haan, kar dijiye") : t("Yes, this is right", "Haan, ye sahi hai")}</button>}
          {extra && send(t("No, leave it out", "Nahi, rehne dijiye"), verdict(false), false)}
          {ready && <CopyButton label={t("Copy my answer", "Jawab copy kijiye")} text={() => message} />}
          {own && ready && <a className="btn btn-side" href={verdictUrl(site, v)}>Put this in my brief</a>}
        </div>
      </div>
    </main>
  );
}

/** Without a brief in the link, this page checks a copy: has a word been changed since the yes? */
function CheckPage({ broken }: { broken: boolean }) {
  const [text, setText] = useState("");
  const result = text.trim() ? checkCopy(text) : undefined;
  return (
    <main className="mx-auto max-w-[36rem] px-5 pt-8 pb-16">
      <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight">{broken ? "This link is not complete" : "Check an agreed copy"}</h1>
      <p className="mt-2 text-soft">{broken ? "Please copy the whole link and open it again, or ask for a new one. You can also check an agreed copy here." : "Paste the message with the agreed brief and its check code. You see at once if a word was changed after the yes. Nothing is sent anywhere."}</p>
      <label className="mt-6 block"><span className="font-semibold">The whole message</span>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={9} placeholder="AGREED BRIEF … Check code: …" className="mt-1.5 block w-full resize-y rounded-md border border-[#aab4ca] bg-white p-3 leading-relaxed focus:outline-3 focus:outline-blue" /></label>
      <p role="status" className="mt-4 flex gap-2.5 text-lg empty:hidden">
        {result === undefined ? null : result === null ? <><span className="pt-1"><Icon mark="unclear" /></span><span>There is no agreed brief with a check code in this text. Please paste the whole message.</span></>
          : result.ok ? <><span className="pt-1"><Icon mark="confirmed" /></span><span><b>Nothing was changed.</b> The text still fits its code. {result.line}.</span></>
            : <><span className="pt-1"><Icon mark="missing" /></span><span><b>This text was changed after the yes.</b> It no longer fits its code. Compare it with the message in your chat.</span></>}
      </p>
    </main>
  );
}
