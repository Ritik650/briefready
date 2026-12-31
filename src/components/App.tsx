"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { readChat } from "@/lib/chat";
import { makeExtra, makeFinal, makePact, offerUrl, type Pact, readVerdict, type Verdict } from "@/lib/agree";
import { agreedText } from "@/lib/brief";
import { applyAnswers, applyReply, askedIn, changesIn, checkAnswers, checkLater, type Draft, DRAFT_KEY, loadDraft, newDraft, saveDraft, takeCheck, takeYes, typedIn } from "@/lib/draft";
import { AFTER, EXAMPLES } from "@/lib/examples";
import { withTests } from "@/lib/finish";
import { logOf } from "@/lib/history";
import type { Later } from "@/lib/later";
import { type Answers, layOut, type Link, makeLink, newId, readAnswers, sheetUrl } from "@/lib/link";
import { type Added, sourcesOf } from "@/lib/media";
import { workOut } from "@/lib/price";
import { idOf } from "@/lib/relay";
import { reviewChat } from "@/lib/reply";
import { review as readWithRules } from "@/lib/review";
import { isShelf, nameOf, putAway, sameMessage, shelved, throwAway } from "@/lib/shelf";
import { fileOf, keepFile, keepOnly } from "@/lib/store";
import { hideContacts } from "@/lib/text";
import { tongueName } from "@/lib/tongue";
import { type Step, stepOf, TRIED } from "@/lib/tour";
import type { Point, Proposal, Review, Source, Span } from "@/lib/types";
import { Arrived, markOf, useLetters } from "./Arrived";
import { ask } from "./ask";
import { AskBox } from "./AskBox";
import { Checked } from "./Checked";
import { LaterBox } from "./LaterBox";
import { Message } from "./Message";
import { PasteScreen } from "./PasteScreen";
import { Printed } from "./Printed";
import { onTry, Phone } from "./Phone";
import { openProject } from "./projects";
import { ReplyBox } from "./ReplyBox";
import { known } from "./Share";
import { BriefTab, ChecklistTab, QuestionsTab, ReviewTab, type Tab, TabBar } from "./Tabs";
import { useFiles, useSound } from "./useSound";

const OFFLINE = "The server did not answer, so keyword rules in your browser read this message. Check anything marked Missing against the message itself.";
const ONCE = "Only one AI model could read this file, so nothing was compared. Check a number or a date against it before you rely on it.";
/** Ask the server. If it cannot answer, the same rules run here in the browser, so there is always a result. */
async function read(body: { text: string; client?: string; questions?: string[] }): Promise<{ result: Review } | { error: string }> {
  try {
    const res = await ask(body);
    if (res.status === 400 || res.status === 413) return { error: (await res.json()).error };
    if (!res.ok) throw new Error(String(res.status));
    return { result: await res.json() };
  } catch {
    const chat = body.client ? readChat(body.text) : null;
    return { result: { ...(chat && body.client ? reviewChat(body.text, chat, body.client, null) : readWithRules(body.text, null)), notice: OFFLINE } };
  }
}

const saidByAi = (r: Review): Proposal[] | null => (r.engine === "ai" ? (r.raw ?? []).map((x) => ({ ...x, by: "ai" as const })) : null);

/** The same answer from the AI, checked again with what two readers heard or read differently. */
function doubted(text: string, client: string | undefined, r: Review, from: Source): Review {
  const chat = client ? readChat(text) : null, said = saidByAi(r), ai = said && { kind: r.kind, proposals: said };
  return { ...(chat && client ? reviewChat(text, chat, client, ai, from) : readWithRules(text, ai, hideContacts(text), undefined, from)), notice: r.notice };
}
const filesOf = (d: Draft | null | undefined): string[] => (d ? [...(d.media ?? []).map((m) => m.id), ...filesOf(d.before)] : []);
/** Forget the voice notes and pictures that no brief in this browser uses any more. */
const tidyFiles = (d: Draft | null) => void keepOnly([d, ...shelved()].flatMap(filesOf));
const holdsLink = (id: string) => (d: Draft | null) => !!d && ((d.links ?? []).some((l) => l.id === id) || (d.pacts ?? []).some((p) => p.id === id));

export function App({ ai, paid }: { ai: boolean; paid: boolean }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pasting, setPasting] = useState(true);
  /** The other projects in this browser. */
  const [others, setOthers] = useState<Draft[]>([]);
  const [start, setStart] = useState<{ text: string; added: Added[]; edit?: boolean }>({ text: "", added: [] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("Review");
  const [active, setActive] = useState("");
  const [undo, setUndo] = useState<{ what: string; back: Partial<Draft> } | null>(null);
  const [replying, setReplying] = useState(false);
  /** The box that finds what was said is open. */
  const [finding, setFinding] = useState(false);
  const [kept, setKept] = useState(true);
  const [note, setNote] = useState("");
  const [later, setLater] = useState<Later | null>(null);
  /** Words from an earlier message that are pointed at, to settle what was said. */
  const [look, setLook] = useState<Span | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLElement>(null), said = useRef<HTMLElement>(null);
  /** The client's page, shown beside the brief to try both sides. */
  const [phone, setPhone] = useState("");
  useEffect(() => onTry(setPhone), []);
  const fresh = useRef(false);

  const sound = useSound(), files = useFiles(draft?.media);
  const briefs = useMemo(() => [...(draft ? [draft] : []), ...others.filter((o) => o.id !== draft?.id)], [draft, others]), { waiting, take } = useLetters(briefs);
  /** The brief as it was before this step, for the history. */
  const last = useRef<Draft | null>(null);
  const put = useCallback((d: Draft | null) => { last.current = d; setDraft(d); }, []);
  const save = useCallback((d: Draft | null) => {
    const own = d && { ...d, id: d.id ?? newId(), at: Date.now() }, next = own && { ...own, log: logOf(last.current, own) };
    put(next); setKept(saveDraft(next));
    if (!next) tidyFiles(null);
  }, [put]);
  const change = (c: Partial<Draft>) => { if (draft) save({ ...draft, ...c }); setUndo(null); };
  const removed = (what: string, back: Partial<Draft>) => setUndo({ what: `Removed ${what}`, back });
  const show = (d: Draft) => { sound.stop(); save(d); tidyFiles(d); setPasting(false); setTab("Review"); setActive(""); setUndo(null); setReplying(false); setFinding(false); setNote(""); setLater(null); setLook(null); fresh.current = true; };

  /** Put the open brief on the shelf before another one takes its place. */
  const shelve = (d: Draft | null) => { const room = !d || putAway({ ...d, id: d.id ?? newId() }); setOthers(shelved()); return room; };
  const swap = (d: Draft, from = draft) => {
    if (from && from.id !== d.id && !shelve(from)) return setNote("This browser has no room for one more brief. Please delete an old one first.");
    throwAway(d.id!); setOthers(shelved()); setPhone(""); show(d);
  };
  /** A project that was saved as one file, here or on another device. If it is here already, it opens beside it. */
  const bring = async (f: File): Promise<string | undefined> => {
    const r = await openProject(f);
    if ("problem" in r) return r.problem;
    await Promise.all(r.files.map((x) => keepFile(x.id, x.blob)));
    const here = [draft, ...shelved()].some((d) => d?.id === r.draft.id);
    swap({ ...r.draft, id: here || !r.draft.id ? newId() : r.draft.id });
  };
  const forget = (id: string) => { if (draft?.id === id) save(null); else { throwAway(id); tidyFiles(draft); } setOthers(shelved()); };

  const run = async (text: string, client?: string, added: Added[] = [], both = false) => {
    setBusy(true); setError("");
    const [r] = await Promise.all([read({ text, client }), ...added.map((a) => keepFile(a.id, a.blob))]);
    setBusy(false);
    if ("error" in r) return setError(r.error);
    const arrived = sourcesOf(added, text), result = arrived.from ? doubted(text, client, r.result, arrived.from) : r.result;
    const made = newDraft(text, result.notice || !added.some((a) => a.open.once) ? result : { ...result, notice: ONCE }, client, arrived), link = both ? makeLink(made) : undefined, next = link ? { ...made, links: [link] } : made;
    setPhone(link ? sheetUrl(location.origin, link, known()) : "");
    // The same message with a word changed stays the same project. Anything else is a new one, and the last one is kept.
    if (draft && (draft.text === text || (start.edit && sameMessage(draft.text.slice(0, draft.replies[0]?.start), text)))) return show({ ...next, id: draft.id });
    const room = shelve(draft);
    show(next);
    if (!room) setNote("This browser has no room left, so your last brief could not be kept.");
  };
  /** The client's answers from the link. Ready answers have one meaning. Only typed words are read by the AI. */
  const fill = async (d: Draft | null, a: Answers, link: Link | undefined = d?.links?.find((l) => l.id === a.id)) => {
    if (!d || !link) return setNote("These answers belong to a brief that is not in this browser. Open the link on the device where you made that brief.");
    if (link.got === layOut(link.asks, a.list, a.also, link.lang).text) return setNote("These answers are already in this brief.");
    const typed = typedIn(link, a);
    let said: Proposal[] | null = null, notice: string | undefined;
    if (typed) {
      setBusy(true); setNote("Reading your client’s answers…");
      const r = await read({ text: typed, questions: link.asks.map((x) => x.text) });
      setBusy(false);
      if ("result" in r) { said = saidByAi(r.result); notice = r.result.notice?.replace("this message", "the answers"); }
    }
    if (d.agreed) return compared({ ...checkAnswers(d, link, a, said), notice });
    const next = applyAnswers(d, link, a, said);
    show({ ...next, review: { ...next.review, notice } });
    if (a.in && !phone) setNote(`Your client read the questions in ${tongueName(a.in)}, translated by AI. What they tapped is shown in the words of your link. What they typed is as they wrote it.`);
  };
  /** The client's yes, or what they want changed, from the brief page. */
  const hear = (d: Draft | null, v: Verdict) => {
    const p = d?.pacts?.find((x) => x.id === v.id), who = v.by || "Your client", mark = markOf(v);
    if (!d || !p) return setNote("This answer belongs to a brief that is not in this browser. Open the link on the device where you made that brief.");
    if (p.got === mark) return setNote("This answer is already in your brief.");
    const pacts = (d.pacts ?? []).map((x) => (x.id === p.id ? { ...x, got: mark } : x));
    if (!v.yes) { show({ ...d, pacts }); return setNote(`${who} said no to the extra work. Your brief stays as it was agreed.`); }
    if (p.final) {
      const next = takeCheck(d, p, v), n = v.changes.length;
      if (!next) return setNote("This yes does not fit the list you sent. A word was changed on the way, so it does not count. Please ask your client to open the link again.");
      show(next); setTab("Checklist");
      if (!phone) setNote(next.finished ? `${who} checked the finished work and said yes on ${v.on}.` : `${who} checked the finished work.${n ? ` ${n === 1 ? "One point is" : `${n} points are`} not finished yet.` : ""}`);
      // "And please add a map" can be a missing point or new work. The agreed brief knows.
      if (v.also && next.agreed) compared(checkLater(next, v.also, null));
      return;
    }
    if (v.changes.length || v.also) { const { link, a } = changesIn(p, v); return void fill({ ...d, pacts }, a, link); }
    if (p.base && p.base !== agreedText(d)) return setNote("Your brief has changed since you sent this price, so nothing was added. Please check their message again and send the price once more.");
    const next = takeYes(d, p, v);
    if (!next) return setNote("This yes does not fit the text you sent. A word was changed on the way, so it does not count. Please ask your client to open the link again.");
    show(next); setTab("Draft brief");
    if (!phone) setNote(`${who} said yes on ${v.on}. ${p.extra ? "The extra work is in your brief." : "Your brief is agreed."}`);
  };
  /** After the client's yes, nothing changes the brief by itself. It is compared with it first. */
  const compared = (l: Later) => {
    setLater(l); setLook(null); setTab("Review"); setActive(""); setReplying(false); setNote("");
    setTimeout(() => panel.current?.scrollIntoView({ block: "start" }));
  };
  /** Answers can arrive for a project that is not open. Then that project opens. */
  const owner = (d: Draft | null, id?: string): Draft | null => {
    const other = id && !holdsLink(id)(d) ? shelved().find(holdsLink(id)) : undefined;
    if (!other || (d && !shelve(d))) return d;
    throwAway(other.id!); saveDraft(other);
    return other;
  };
  // Open the brief from last time, if this browser has one. A link with the client's answers updates it at once.
  const first = useRef(true);
  useEffect(() => {
    const open = (start: boolean) => {
      const mine = /^#[ay]=/.test(location.hash);
      if (!start && !mine) return;
      const back = mine ? readAnswers(location.hash) : null, verdict = mine ? readVerdict(location.hash) : null, d = owner(loadDraft(), back?.id ?? verdict?.id);
      if (mine) history.replaceState(null, "", location.pathname);
      if (d) { put(d); setPasting(false); }
      setOthers(shelved());
      if (verdict) hear(d, verdict); else if (back) void fill(d, back); else if (mine) setNote("This link is not complete. Please copy the whole message from your client and paste it under “Paste their reply”.");
    };
    if (first.current) { first.current = false; open(true); }
    // The answers can arrive in another tab. Then this one shows the same brief.
    const again = () => open(false), sync = (e: StorageEvent) => { if (e.key === DRAFT_KEY && e.newValue) put(loadDraft()); if (e.key === DRAFT_KEY || isShelf(e.key)) setOthers(shelved()); };
    window.addEventListener("hashchange", again);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener("hashchange", again); window.removeEventListener("storage", sync); };
  });

  const reply = async (pasted: string, client?: string, added: Added[] = []) => {
    if (!draft) return;
    const back = readAnswers(pasted), verdict = readVerdict(pasted), id = back?.id ?? verdict?.id, d = owner(draft, id);
    if (d && d !== draft) { put(d); setOthers(shelved()); }
    if (back && holdsLink(back.id)(d)) { await fill(d, back); if (d && d !== draft) setNote(`These answers belong to “${nameOf(d)}”, so that brief is open now.`); return; }
    if (verdict && holdsLink(verdict.id)(d)) { setReplying(false); return hear(d, verdict); }
    const text = pasted.replace(/^.*#[ay]=[\w-]+.*$/gm, "").trim() || pasted;
    setBusy(true); setError("");
    const [r] = await Promise.all([read({ text, client, questions: draft.agreed ? undefined : askedIn(draft).map((a) => a.text) }), ...added.map((a) => keepFile(a.id, a.blob))]);
    setBusy(false);
    if ("error" in r) return setError(r.error);
    const said = saidByAi(r.result), notice = r.result.notice?.replace("this message", "the reply"), arrived = sourcesOf(added, text, draft.text.length + 2);
    if (draft.agreed) return compared({ ...checkLater(draft, text, said, client, arrived), notice });
    const next = applyReply(draft, text, said, client, arrived);
    show({ ...next, review: { ...next.review, notice } });
  };
  /** The next step for one person who tries both sides. */
  const step = async (act: NonNullable<Step["act"]>) => {
    if (!draft) return;
    const send = (p: Pact, c: Partial<Draft> = {}) => { change({ ...c, pacts: [p, ...(draft.pacts ?? [])].slice(0, 4) }); setPhone(offerUrl(location.origin, p, known())); };
    if (act === "own") write("");
    else if (act === "later") await reply(AFTER);
    else if (act === "brief") { const items = withTests(draft.items, draft.lang); open("Draft brief"); send(makePact({ ...draft, items }), { items }); }
    else if (act === "final") { open("Checklist"); send(makeFinal(draft)); }
    else if (later) send(makeExtra(draft, later, { price: "", date: "", ...workOut(draft, TRIED) }));
  };
  // Once a new review is on screen, start at the top and let a screen reader hear the summary.
  useEffect(() => {
    if (!fresh.current || !heading.current) return;
    fresh.current = false;
    heading.current.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });
  /** Back to the box. A voice note or a picture that the text came from comes along, with its open doubts. */
  const again = async () => {
    if (!draft) return;
    const end = draft.replies[0]?.start ?? draft.text.length, media = (draft.media ?? []).filter((m) => m.pieces[0].start < end);
    write(draft.text.slice(0, end).trimEnd(), await Promise.all(media.map(async (m) => ({ id: m.id, name: m.name, open: m.open, blob: (await fileOf(m.id)) ?? new Blob() }))));
  };
  const write = (text: string, added: Added[] = []) => { sound.stop(); setPhone(""); setStart({ text, added, edit: !!text }); setOthers(shelved()); setError(""); setNote(""); setLater(null); setPasting(true); setReplying(false); setFinding(false); setLook(null); window.scrollTo(0, 0); };

  const open = (t: Tab) => {
    setTab(t);
    setActive("");
    // If the page is scrolled down, start the new tab from its top.
    const top = panel.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) window.scrollBy(0, top);
  };

  const r = draft?.review;
  const seen = useMemo((): Point[] => [...(r?.points ?? []), ...(look ? [{ id: `look-${look.start}`, field: "functions" as const, title: "Said before", label: "confirmed" as const, spans: [look], quotes: [], why: "", by: "rules" as const }] : [])], [r, look]);
  const count = (l: string) => r?.points.filter((p) => p.label === l).length ?? 0;

  const notice = r?.notice && (
    <p className="mt-4 rounded-md bg-panel px-4 py-3">
      {r.notice} {ai && draft && !draft.replies.length && <button type="button" className="link" disabled={busy} onClick={async () => run(draft.text, draft.client, await Promise.all((draft.media ?? []).map(async (m) => ({ id: m.id, name: m.name, open: m.open, blob: (await fileOf(m.id)) ?? new Blob() }))))}>{busy ? "Trying…" : "Try the AI again"}</button>}
    </p>
  );

  return (
    <>
      <header className="border-b border-line print:hidden">
        <div className="mx-auto flex max-w-[82rem] items-center justify-between gap-4 px-5 py-3.5">
          <button type="button" onClick={() => write("")} className="text-xl font-bold tracking-tight">BriefReady</button>
          {!pasting ? <button type="button" className="btn btn-side" onClick={() => write("")}>New message</button>
            : <button type="button" className="btn btn-side max-lg:hidden" disabled={busy} onClick={() => void run(EXAMPLES[0].text, undefined, [], true)}>See the whole way in a minute</button>}
        </div>
      </header>

      <Arrived waiting={waiting} open={draft?.id} busy={busy} now={phone} onOpen={({ l }) => {
        const d = owner(draft, idOf(l));
        take(l); setNote("");
        if (d !== draft) { put(d); setOthers(shelved()); }
        setPasting(false); setReplying(false);
        if (l.back) void fill(d, l.back); else hear(d, l.verdict!);
      }} />
      {note && <div className="mx-auto max-w-[82rem] px-5 pt-5 print:hidden"><p role="status" className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 rounded-md bg-panel px-4 py-3">{note}<button type="button" className="link text-sm" onClick={() => setNote("")}>Close</button></p></div>}

      {pasting || !draft || !r ? (
        <PasteScreen key={`${start.text}${start.added.map((a) => a.id)}`} ai={ai} paid={paid} busy={busy} error={error} start={start} briefs={briefs} onReview={run} onOpen={(d) => { if (d.id === draft?.id) setPasting(false); else swap(d); }} onDelete={(d) => forget(d.id!)} onProject={bring} />
      ) : (
        <main className="mx-auto max-w-[82rem] px-5 pt-6 print:hidden lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
          <h1 ref={heading} tabIndex={-1} className="sr-only">Review ready: {count("confirmed")} confirmed, {count("unclear")} unclear, {count("missing")} missing</h1>

          <section ref={said} aria-label="Original message" className="lg:sticky lg:top-6 lg:flex lg:max-h-[calc(100vh-3rem)] lg:flex-col lg:self-start" style={phone ? { height: "calc(100vh - 7rem)" } : undefined}>
            {phone ? <Phone url={phone} step={stepOf(draft, later, phone)} busy={busy} onStep={(a) => void step(a)} onClose={() => setPhone("")} /> : <>
            <div className="flex items-baseline justify-between gap-4 pb-2">
              <h2 className="font-semibold">{draft.client ? `Chat with ${draft.client}` : draft.media?.[0]?.pieces[0].start === 0 && draft.media[0].open.kind === "voice" ? "Client’s voice note" : "Client’s message"}</h2>
              <button type="button" className="link text-sm" onClick={again}>Edit and review again</button>
            </div>
            <Message short={tab !== "Review"} text={draft.text} words={draft.words} replies={draft.replies} points={seen} active={active} media={draft.media} files={files} sound={sound} onPick={(id) => { setTab("Review"); setActive(id === active ? "" : id); }} />
            <div className={finding ? "min-h-0 lg:flex lg:flex-col" : replying ? "" : "mt-3 flex flex-wrap gap-2"}>
            {!finding && <ReplyBox open={replying} agreed={!!draft.agreed} known={draft.client} again={draft.replies.length > 0} busy={busy} error={pasting ? "" : error} onOpen={() => { setError(""); setReplying(true); }} onClose={() => setReplying(false)} onSend={reply} />}
            {!replying && <AskBox open={finding} draft={draft} files={files} sound={sound} onLook={(at) => { setLook(at); setActive(`look-${at.start}`); }} onOpen={() => setFinding(true)} onClose={() => { setFinding(false); setLook(null); setActive(""); }} />}
            </div>
            <div className="mt-3 border-t border-line pt-3 pb-2 text-sm text-soft">
              <p className="flex flex-wrap gap-x-5 gap-y-1">
                <span><span className="hl hl-confirmed text-ink">Confirmed</span> in their words</span>
                <span><span className="hl hl-unclear text-ink">Unclear</span> or not settled</span>
              </p>
              <Checked review={r} words={draft.words} />
            </div>
            </>}
          </section>

          <section ref={panel} aria-label="Your brief" className="mt-6 min-w-0 lg:mt-0">
            <TabBar tab={tab} onTab={open} />
            {!kept && <p className="mt-4 rounded-md bg-panel px-4 py-3">This browser is not saving your work. Copy the brief before you close the page.</p>}
            <div role="tabpanel" id="panel" aria-labelledby={`tab-${tab}`}>
              {tab === "Review" && later && draft.agreed && <LaterBox key={later.next.text} later={later} draft={draft} set={change} on={draft.agreed.on} files={files} sound={sound} onLook={(at) => { setLook(at); setActive(`look-${at.start}`); said.current?.scrollIntoView({ block: "nearest" }); }} onAdd={() => show(later.next)} onClose={() => setLater(null)} />}
              {tab === "Review" && <ReviewTab draft={draft} files={files} sound={sound} set={change} active={active} onPick={(id) => setActive(id === active ? "" : id)} onTab={open} notice={notice}
                onUndo={draft.before && !later ? () => show(draft.before!) : undefined} />}
              {tab === "Draft brief" && <BriefTab draft={draft} set={change} onRemove={removed} onLine={setActive} />}
              {tab === "Checklist" && <ChecklistTab draft={draft} set={change} onRemove={removed} />}
              {tab === "Questions" && <QuestionsTab draft={draft} set={change} />}
            </div>
          </section>
        </main>
      )}

      {draft && !pasting && <Printed draft={draft} />}

      <div role="status" className="print:hidden fixed inset-x-0 bottom-20 z-10 mx-auto flex w-fit max-w-[92vw] items-center gap-4 rounded-md bg-ink px-4 py-2.5 text-white empty:hidden">
        {undo && <><span className="max-w-[60vw] truncate">{undo.what}</span><button type="button" className="font-semibold underline underline-offset-3" onClick={() => { if (draft) save({ ...draft, ...undo.back }); setUndo(null); }}>Undo</button></>}
      </div>
    </>
  );
}
