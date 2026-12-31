"use client";
import { type ReactNode, useEffect, useState } from "react";
import { loadDraft } from "@/lib/draft";
import { type Answer, answered, type Answers, answersMessage, answersUrl, readSheet, type Sheet } from "@/lib/link";
import { choices, PICTURED } from "@/lib/options";
import { bare } from "@/lib/questions";
import { isKey, post } from "@/lib/relay";
import { shelved } from "@/lib/shelf";
import { dayFrom, dayText } from "@/lib/when";
import { StylePicture } from "./StylePicture";
import { CopyButton, Field } from "./ui";

const EMPTY: Answer = { taps: [], own: "" };
const key = (id: string) => `briefready-answers-${id}`;
/** A phone may close the page while WhatsApp is open, so the answers are kept in this browser. */
function kept(id: string): Pick<Answers, "list" | "also"> | null {
  try { const a = JSON.parse(localStorage.getItem(key(id)) ?? "null"); return Array.isArray(a?.list) && typeof a.also === "string" ? a : null; } catch { return null; }
}
const keep = (a: Answers) => { try { localStorage.setItem(key(a.id), JSON.stringify({ list: a.list, also: a.also })); } catch { /* the page works without it */ } };

/** The client's own words are set in the serif face here too. */
const words = (s: string): ReactNode => s.split(/(“[^”]*”)/).map((x, i) => (x.startsWith("“") ? <span key={i} className="font-serif">{x}</span> : x));

/** What the client sees on their phone: the questions, with answers to tap. */
export function AnswerPage() {
  const [sheet, setSheet] = useState<Sheet | null | undefined>(undefined);
  const [answers, setAnswers] = useState<Answers>({ id: "", list: [], also: "" });
  const [mine, setMine] = useState(false);
  const [sent, setSent] = useState(false);
  /** The answers have reached the freelancer's letter box, so WhatsApp is only the copy. */
  const [there, setThere] = useState(false);

  useEffect(() => {
    const open = () => {
      const s = readSheet(location.hash);
      setSheet(s);
      if (!s) return;
      const old = kept(s.id);
      setAnswers({ id: s.id, list: s.asks.map((_, n) => old?.list[n] ?? EMPTY), also: old?.also ?? "" });
      setMine([loadDraft(), ...shelved()].some((d) => d?.links?.some((l) => l.id === s.id)));
      setSent(false); setThere(false);
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  if (sheet === undefined) return null;
  if (!sheet) return (
    <main className="mx-auto max-w-[36rem] px-5 pt-10">
      <h1 className="text-2xl font-bold">This link is not complete</h1>
      <p className="mt-3 text-soft">Please copy the whole link and open it again, or ask for a new one.</p>
    </main>
  );

  const { lang, name, asks } = sheet, hi = lang === "hi", t = (en: string, hindi: string) => (hi ? hindi : en);
  const change = (c: Partial<Answers>) => { const next = { ...answers, ...c }; setAnswers(next); keep(next); setSent(false); setThere(false); };
  const put = (n: number, c: Partial<Answer>) => change({ list: answers.list.map((a, i) => (i === n ? { ...a, ...c } : a)) });
  const done = answers.list.filter(answered).length, any = done > 0 || !!answers.also.trim(), site = location.origin;
  const message = any ? answersMessage(site, sheet, answers) : "";
  const auto = isKey(sheet.key), label = auto ? t("Send my answers", "Jawab bhejiye") : t("Send on WhatsApp", "WhatsApp par bhejiye");
  const send = () => { setSent(true); if (auto) void post(sheet.key!, answersUrl(site, answers)).then(setThere); };

  return (
    <main lang={hi ? "hi-Latn" : "en"} className="mx-auto max-w-[36rem] px-5 pt-7">
      <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-balance">
        {name ? t(`${name} has ${asks.length === 1 ? "a question" : `${asks.length} questions`} for you`, `${name} ke ${asks.length} sawaal`) : t(`${asks.length === 1 ? "A question" : `${asks.length} questions`} about your project`, `Aapke project ke baare me ${asks.length} sawaal`)}
      </h1>
      <p className="mt-2 text-soft">{t("Tap your answers. It takes about a minute, and there is nothing to sign up for.", "Jawab par tap kijiye. Lagbhag ek minute lagega, koi sign-up nahi hai.")}</p>
      {mine && <p className="mt-4 rounded-md bg-panel px-4 py-3">You made this link, and this is what your client sees. To try it, answer a question or two and press “Put these answers in my brief” at the end.</p>}

      <ol className="mt-7 space-y-8">
        {asks.map((ask, n) => {
          const c = choices(ask, lang), a = answers.list[n] ?? EMPTY, own = bare(ask.text), lead = ask.text.endsWith(own) ? ask.text.slice(0, -own.length).trim() : "", question = ask.way === "style" ? t("Which of these comes closest?", "Inme se kaun sa sabse paas lagta hai?") : own;
          const tap = (i: number) => {
            const on = a.taps.includes(i);
            if (c.many) return put(n, { taps: on ? a.taps.filter((x) => x !== i) : [...a.taps, i].sort((x, y) => x - y) });
            put(n, { taps: on ? [] : [i], ...(c.date ? { own: "" } : {}) });
          };
          const days = c.date ? (ask.more?.length ?? 0) : 0, drawn = PICTURED[ask.way] ?? 0;
          const chips = (from: number, to: number) => (
            <div className="mt-3 flex flex-wrap gap-2">
              {c.options.slice(from, to).map((o, k) => {
                const i = from + k;
                return (
                  <label key={i} className="chip">
                    {/* A second tap on the same answer takes it back. */}
                    <input type={c.many ? "checkbox" : "radio"} name={`q${n}`} checked={a.taps.includes(i)} onChange={() => tap(i)} onClick={() => { if (!c.many && a.taps.includes(i)) tap(i); }} className="sr-only" />
                    {o.text}
                  </label>
                );
              })}
            </div>
          );
          return (
            <li key={n}>
              <fieldset>
                <legend className="text-[1.1rem] leading-snug font-semibold"><span className="mr-1.5 text-soft">{n + 1}.</span>{words(question)}</legend>
                {lead && <p className="mt-1 text-soft">{words(lead)}</p>}
                {c.many && <p className="mt-1 text-sm text-soft">{t("Tap all that fit.", "Jo jo chahiye, sab par tap kijiye.")}</p>}
                {drawn > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {c.options.slice(0, drawn).map((o, i) => (
                      <label key={i} className="pick">
                        <input type="radio" name={`q${n}`} checked={a.taps.includes(i)} onChange={() => tap(i)} onClick={() => { if (a.taps.includes(i)) tap(i); }} className="sr-only" />
                        <StylePicture n={i} /><span className="mt-1.5 block text-[0.95rem] leading-snug">{o.text}</span>
                      </label>
                    ))}
                  </div>
                )}
                {days > 0 && chips(0, days)}
                {c.date && <label className="mt-3 block w-fit"><span className="text-sm text-soft">{days ? t("Or pick another day", "Ya koi aur din chuniye") : t("Pick a day", "Din chuniye")}</span>
                  <PickDay value={a.own} onPick={(own) => put(n, { own, taps: own ? [] : a.taps })} /></label>}
                {c.options.length > days + drawn && chips(days + drawn, c.options.length)}
                {!c.date && <Field aria-label={`${question} ${c.hint}`} placeholder={c.hint} value={a.own} onChange={(e) => put(n, { own: e.target.value })} className="mt-3 min-h-11" />}
              </fieldset>
            </li>
          );
        })}
      </ol>

      <label className="mt-9 block border-t border-line pt-6">
        <span className="font-semibold">{t("Anything else?", "Aur kuch batana hai?")}</span>
        <Field value={answers.also} onChange={(e) => change({ also: e.target.value })} placeholder={t("You can leave this empty", "Khaali bhi chhod sakte hain")} className="mt-2 min-h-11" />
      </label>
      <p className="mt-5 text-sm text-soft">{auto ? t("Nothing leaves this page before you press send. Your answers are then locked on this phone, so the server that passes them on cannot read them. WhatsApp opens with the same text.", "Send dabane se pehle kuch bhi is page se bahar nahi jata. Phir jawab isi phone par lock hote hain, isliye unhe pahunchane wala server unhe padh nahi sakta. WhatsApp wahi text ke saath khulta hai.")
        : t("Your answers are sent only when you press send in WhatsApp. This page does not store them on a server.", "Jawab tabhi jayenge jab aap WhatsApp me send dabayenge. Ye page unhe kisi server par save nahi karta.")}</p>

      <div className="sticky bottom-0 mt-6 border-t border-line bg-white py-3">
        <p role="status" className="mb-2 text-sm text-soft">{there ? t(`Sent. ${name || "The other side"} has your answers now. Press send in WhatsApp as well, then you both keep a copy.`, `Bhej diya. ${name || "Unke"} paas jawab pahunch gaye. WhatsApp me bhi send dabaiye, taaki copy dono ke paas rahe.`) : sent ? t("Now press send in WhatsApp. If it did not open, copy the answers and paste them in the chat.", "Ab WhatsApp me send dabaiye. Agar WhatsApp nahi khula, to jawab copy karke chat me paste kijiye.") : t(`${done} of ${asks.length} answered`, `${asks.length} me se ${done} ke jawab diye`)}</p>
        <div className="flex flex-wrap items-center gap-2">
          {any
            ? <a className="btn btn-main" href={`https://wa.me/${sheet.phone}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" onClick={send}>{label}</a>
            : <button type="button" className="btn btn-main" disabled>{label}</button>}
          <CopyButton label={t("Copy answers", "Jawab copy kijiye")} text={() => message} disabled={!any} />
          {mine && any && <a className="btn btn-side" href={answersUrl(site, answers)}>Put these answers in my brief</a>}
        </div>
      </div>
    </main>
  );
}

const two = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/** The phone's own calendar. The answer is written out, "15 February 2027", because 02/03 means two different days. */
function PickDay({ value, onPick }: { value: string; onPick: (text: string) => void }) {
  const day = dayFrom(value);
  return <input type="date" min={iso(new Date())} value={day ? iso(day) : ""} onChange={(e) => onPick(e.target.value ? dayText(new Date(`${e.target.value}T00:00`)) : "")} className="field mt-1 min-h-11 w-56" />;
}
