"use client";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { clientIn, readChat } from "@/lib/chat";
import type { Draft } from "@/lib/draft";
import { EXAMPLES } from "@/lib/examples";
import { MAX_CHARS } from "@/lib/limits";
import type { Added } from "@/lib/media";
import { review } from "@/lib/review";
import { nameOf, stateOf } from "@/lib/shelf";
import { AddButton, AddedList, RecordButton, useMedia } from "./AddMedia";
import { isProject } from "./projects";
import { Icon } from "./ui";
import { WhoIsClient } from "./WhoIsClient";

let warmed = 0;
/** A phone or a busy network can drop an idle connection, and the next request then hangs for seconds. So wake the server while the person is still typing. */
const warm = () => {
  if (Date.now() - warmed < 8000) return;
  warmed = Date.now();
  fetch("/api/status", { cache: "no-store" }).catch(() => { /* the review has its own fallback */ });
};

interface Props { ai: boolean; paid: boolean; busy: boolean; error: string; start: { text: string; added: Added[] }; /** The briefs in this browser, the last one first. */ briefs: Draft[]; onReview: (text: string, client: string | undefined, added: Added[]) => void; onOpen: (d: Draft) => void; onDelete: (d: Draft) => void; onProject: (f: File) => Promise<string | undefined> }

/** Two examples that arrive as a file. They take the same way as a file that you add. */
const FILE_EXAMPLES = [{ name: "Voice note in Hinglish", file: "voice-note.ogg", type: "audio/ogg" }, { name: "Screenshot of a chat", file: "screenshot.png", type: "image/png" }];

export function PasteScreen({ ai, paid, busy: sending, error, start, briefs, onReview, onOpen, onDelete, onProject }: Props) {
  const [text, setText] = useState(start.text);
  const add = useMedia(text, setText, start.added), busy = sending || !!add.reading;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!sending) return setSlow(false);
    const t = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(t);
  }, [sending]);
  const over = text.length - MAX_CHARS;
  const chat = useMemo(() => readChat(text.slice(0, MAX_CHARS)), [text]);
  const [picked, setPicked] = useState("");
  const client = chat ? clientIn(chat, picked) : undefined;
  const sound = useRef<HTMLAudioElement>(null);
  const project = (f: File) => { add.setProblem(""); void onProject(f).then((problem) => { if (problem) add.setProblem(problem); }); };
  const load = (file?: File) => file && isProject(file) ? project(file) : add.load(file).then((r) => { if (r) setPicked(""); });
  const submit = (e?: FormEvent) => { e?.preventDefault(); if (!busy && over <= 0) onReview(text, client, add.added); };
  const tryFile = async ({ file, type }: (typeof FILE_EXAMPLES)[number]) => {
    const data = await fetch(`/examples/${file}`).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
    if (!data) return add.setProblem("The example did not load. Please check your connection and try again.");
    const r = await add.load(new File([data], file, { type }), true);
    if (r) onReview(r.text, readChat(r.text)?.client, r.added);
  };

  return (
    <main className="mx-auto max-w-[82rem] px-5 pt-8 pb-20 sm:pt-12 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
      <div>
        <h1 className="text-[2rem] leading-[1.12] font-bold tracking-[-0.02em] text-balance sm:text-[2.75rem]">Find out what your client forgot to say</h1>
        <p className="mt-4 max-w-[38rem] text-lg text-soft">Paste a message or a whole WhatsApp chat, or add a voice note or a screenshot, in English, Hindi or Hinglish. You get a draft brief, a checklist, and questions your client can answer with a tap.</p>

        <form onSubmit={submit} className="mt-7">
          <div className="flex items-baseline justify-between gap-4">
            <label htmlFor="message" className="font-semibold">Client’s message</label>
            <span className={`text-sm ${over > 0 ? "font-semibold text-[#a3261b]" : "text-soft"}`}>{text.length.toLocaleString("en")} / {MAX_CHARS.toLocaleString("en")}</span>
          </div>
          <p id="where" className="mt-1 text-sm text-soft">
            {ai ? "Read by our server and Google’s Gemini. Phone numbers and emails are hidden from Gemini, but not in a voice note or a picture. We do not store the message." : "Read by keyword rules on our server, because the AI reader is off. We do not store the message."}
            {ai && !paid && " Google may use the text to improve its products, so leave out anything private."}
          </p>
          <textarea
            id="message" value={text} onFocus={warm} onChange={(e) => { warm(); setText(e.target.value); add.setProblem(""); }} rows={5}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { const f = e.dataTransfer.files[0]; if (f) { e.preventDefault(); void load(f); } }} aria-describedby="where message-error"
            onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit(); }}
            placeholder="Paste the chat, message, email or job post here"
            className="mt-2 block max-h-[60vh] min-h-40 w-full resize-y rounded-md border border-[#aab4ca] bg-white p-4 font-serif text-[1.15rem] leading-relaxed placeholder:font-sans placeholder:text-[1rem] placeholder:text-[#69748c] focus:outline-3 focus:outline-blue"
          />
          <p id="message-error" role="alert" className="mt-2 font-semibold text-[#a3261b] empty:hidden">
            {over > 0 ? `That is ${over.toLocaleString("en")} characters too long. Please trim it. Nothing is cut for you.` : add.problem || error}
          </p>
          <WhoIsClient id="who" chat={chat} client={client} onPick={setPicked} />
          <AddedList add={add} sound={sound} />
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-4">
            <button className="btn btn-main min-w-48 text-lg" onPointerEnter={warm} disabled={busy || over > 0}>{!sending ? "Review message" : slow ? "Still reading…" : "Reading the message…"}</button>
            <AddButton add={add} busy={sending} onReady={() => setPicked("")} onProject={project} />
            {ai && <RecordButton add={add} busy={sending} />}
          </div>
        </form>

        {briefs.length > 0 && <Mine briefs={briefs} onOpen={onOpen} onDelete={onDelete} />}

        <div className="mt-7">
          <h2 className="font-semibold">Or try an example</h2>
          <ul onPointerEnter={warm} className="mt-2.5 flex flex-wrap gap-2.5">
            {[...EXAMPLES.slice(0, 2), ...(ai ? FILE_EXAMPLES : []), ...EXAMPLES.slice(2)].map((x) => (
              <li key={x.name}><button type="button" className="btn btn-side" disabled={busy} onClick={() => { if ("file" in x) return void tryFile(x); setText(x.text); add.clear(); onReview(x.text, readChat(x.text)?.client, []); }}>{x.name}</button></li>
            ))}
          </ul>
          <p role="status" className="mt-2.5 text-soft empty:hidden">{add.reading === "voice" ? "Two AI models are listening to the voice note…" : add.reading === "picture" ? "Two AI models are reading the picture…" : ""}</p>
        </div>
        <p className="mt-8 max-w-[38rem] border-t border-line pt-5 text-sm text-soft">
          Checked on 250 real client posts. It showed 1,820 points, and every one was in the client’s own words. <a className="link" href="https://github.com/Ritik650/briefready/tree/main/eval" target="_blank" rel="noreferrer">See how it was tested</a>
        </p>
      </div>
      <div className="mt-14 self-start lg:mt-2">
        <Sample />
        <Path />
      </div>
    </main>
  );
}

/** Every project in this browser. A freelancer has more than one client. */
function Mine({ briefs, onOpen, onDelete }: Pick<Props, "briefs" | "onOpen" | "onDelete">) {
  const [all, setAll] = useState(false), [sure, setSure] = useState("");
  return (
    <section aria-labelledby="mine" className="mt-8">
      <h2 id="mine" className="font-semibold">{briefs.length === 1 ? "Your last brief" : `Your ${briefs.length} briefs`}</h2>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {briefs.slice(0, all ? undefined : 4).map((d) => {
          const name = nameOf(d);
          return (
            <li key={d.id ?? "last"} className="flex items-center justify-between gap-5 py-2">
              <button type="button" onClick={() => onOpen(d)} className="group min-w-0 flex-1 rounded-sm py-1 text-left">
                <span className="block truncate font-semibold text-blue group-hover:underline">{name}</span>
                <span className="block text-sm text-soft">{stateOf(d)}</span>
              </button>
              {sure === (d.id ?? "last")
                ? <span className="flex shrink-0 gap-4 text-sm"><button type="button" autoFocus className="link" aria-label={`Yes, delete ${name}`} onClick={() => { setSure(""); onDelete(d); }}>Yes, delete</button><button type="button" className="link" onClick={() => setSure("")}>Keep it</button></span>
                : <button type="button" aria-label={`Delete ${name}`} className="link shrink-0 text-sm" onClick={() => setSure(d.id ?? "last")}>Delete</button>}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 flex flex-wrap justify-between gap-x-5 text-sm text-soft"><span>Kept in this browser only.</span>{briefs.length > 4 && !all && <button type="button" className="link" onClick={() => setAll(true)}>Show all {briefs.length}</button>}</p>
    </section>
  );
}

// Worked out by the same code that reviews a real message, so it can never promise something the app does not do.
const LINE = "Build a modern website quickly";
const DEMO = review(LINE, null);

function Sample() {
  const by = (l: string) => DEMO.points.filter((p) => p.label === l);
  const unclear = by("unclear").sort((a, b) => a.spans[0].start - b.spans[0].start), missing = by("missing");
  const mark = (word: string) => {
    const p = DEMO.points.find((x) => x.quotes.includes(word));
    return p ? <mark key={word} className={`hl hl-${p.label}`}>{word}</mark> : word;
  };
  return (
    <aside aria-labelledby="sample" className="rounded-lg bg-panel p-6 sm:p-8">
      <h2 id="sample" className="font-semibold text-soft">A client writes</h2>
      <p className="mt-2 font-serif text-[1.9rem] leading-[1.45] tracking-[-0.01em]">{LINE.split(/( )/).map(mark)}</p>
      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-3 gap-y-4">
        <dt className="pt-0.5"><Icon mark="confirmed" /><span className="sr-only">Confirmed</span></dt>
        <dd><b>Confirmed:</b> it is a <span className="font-serif">website</span>. Nothing else.</dd>
        <dt className="pt-0.5"><Icon mark="unclear" /><span className="sr-only">Unclear</span></dt>
        <dd><b>Unclear:</b> {unclear.map((p, i) => <span key={p.id}>{i > 0 && ", "}<span className="font-serif">“{p.quotes.join(" ")}”</span> ({p.why.charAt(0).toLowerCase() + p.why.slice(1)})</span>)}</dd>
        <dt className="pt-0.5"><Icon mark="missing" /><span className="sr-only">Missing</span></dt>
        <dd><b>Missing:</b> {missing.slice(0, 4).map((p) => p.title.toLowerCase()).join(", ")} and {missing.length - 4} more</dd>
      </dl>
      <div className="mt-6 border-t border-line pt-5">
        <h3 className="font-semibold text-soft">First question to send</h3>
        <p className="mt-1.5">{DEMO.questions[0].text}</p>
      </div>
    </aside>
  );
}

const STEPS = [
  ["Read", "Every point is Confirmed, Unclear or Missing."],
  ["Ask", "Your client taps the answers on their phone."],
  ["Agree", "They say yes there, and you both keep the same dated copy."],
  ["Keep to it", "Later messages are checked, and extra work gets a price first."],
  ["Finish", "They check the work point by point and say the last yes."],
];
/** What comes after the first review, for someone who sees the app for the first time. */
function Path() {
  return (
    <section aria-labelledby="path" className="mt-8 px-1 sm:px-8">
      <h2 id="path" className="font-semibold">From the first message to agreed work</h2>
      <ol className="mt-3 grid grid-cols-[auto_1fr] gap-x-3.5 gap-y-2.5">
        {STEPS.map(([name, text], i) => (
          <li key={name} className="contents"><span aria-hidden className="pt-px font-serif text-lg leading-6 text-blue">{i + 1}</span><span><b>{name}.</b> <span className="text-soft">{text}</span></span></li>
        ))}
      </ol>
    </section>
  );
}
