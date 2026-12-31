"use client";
import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import { FILES, FileProblem, textOf } from "@/lib/file";
import { isProject } from "./projects";
import { type Added, clock, decide, isPicture, isVoice, MAX_MEDIA, type Opened, PICTURE, VOICE, voiceType } from "@/lib/media";

const base64 = (b: Blob) => new Promise<string>((yes, no) => { const r = new FileReader(); r.onload = () => yes(String(r.result).split(",")[1] ?? ""); r.onerror = () => no(r.error); r.readAsDataURL(b); });
/** A phone picture is far bigger than it has to be. Drawing it again also leaves out where and when it was taken. */
async function smaller(file: Blob): Promise<Blob> {
  const pic = await createImageBitmap(file).catch(() => { throw new FileProblem("This picture could not be opened. Please choose a PNG or a JPG."); });
  const scale = Math.min(1, 1200 / Math.min(pic.width, pic.height), 2600 / Math.max(pic.width, pic.height)), box = document.createElement("canvas");
  box.width = Math.round(pic.width * scale); box.height = Math.round(pic.height * scale);
  const pen = box.getContext("2d")!;
  pen.fillStyle = "#fff"; pen.fillRect(0, 0, box.width, box.height); pen.drawImage(pic, 0, 0, box.width, box.height);
  return new Promise((yes, no) => box.toBlob((b) => (b ? yes(b) : no(new FileProblem("This picture could not be opened."))), "image/jpeg", 0.86));
}
const newId = () => [...crypto.getRandomValues(new Uint8Array(8))].map((n) => (n % 36).toString(36)).join("");

/** Send a voice note or a picture to our server, and get its words back. Throws FileProblem with a sentence for the person. */
export async function openMedia(file: File, asIs = false): Promise<Added> {
  const voice = isVoice(file), mime = voice ? voiceType(file) : asIs ? file.type : "image/jpeg";
  if (!mime) throw new FileProblem("This sound file cannot be read here. WhatsApp voice notes, MP3, M4A and WAV work.");
  const blob = voice || asIs ? file : await smaller(file);
  if (blob.size > MAX_MEDIA) throw new FileProblem(voice ? "This voice note is too long. Please choose one under 3 MB." : "This picture is too big.");
  const stop = new AbortController(), limit = setTimeout(() => stop.abort(), 58_000);
  try {
    const res = await fetch("/api/open", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: voice ? "voice" : "picture", mime, data: await base64(blob) }), signal: stop.signal });
    const body = await res.json();
    if (!res.ok) throw new FileProblem(body.error);
    return { id: newId(), name: file.name, blob: new Blob([blob], { type: mime }), open: body as Opened };
  } catch (e) {
    if (e instanceof FileProblem) throw e;
    throw new FileProblem("The server did not answer. Please try again, or type the words.");
  } finally { clearTimeout(limit); }
}

export type Reading = "" | "voice" | "picture" | "file";
/** Everything that can be added to a text box: a chat, Word or PDF file, a voice note, or a picture. */
export function useMedia(text: string, setText: (t: string) => void, start: Added[] = []) {
  const [added, setAdded] = useState<Added[]>(start);
  const [reading, setReading] = useState<Reading>("");
  const [problem, setProblem] = useState("");
  const load = async (file?: File, asIs = false): Promise<{ text: string; added: Added[] } | null> => {
    if (!file || reading) return null;
    setProblem("");
    const media = isVoice(file) || isPicture(file);
    setReading(isVoice(file) ? "voice" : media ? "picture" : "file");
    try {
      if (!media) { const own = await textOf(file); setText(own); setAdded([]); return { text: own, added: [] }; }
      const one = await openMedia(file, asIs), full = asIs || !text.trim() ? one.open.text : `${text.trimEnd()}\n\n${one.open.text}`, all = asIs ? [one] : [...added, one];
      setText(full); setAdded(all);
      return { text: full, added: all };
    } catch (e) { setProblem(e instanceof FileProblem ? e.message : "This file could not be opened. Please paste the text."); return null; } finally { setReading(""); }
  };
  /** The person has listened or looked, and says which reading is right. */
  const settle = (id: string, n: number, second: boolean) => {
    const a = added.find((x) => x.id === id)!, next = decide(a.open, n, second), old = a.open.pieces.findIndex((p, i) => p.text !== next.pieces[i].text);
    if (old >= 0) setText(text.replace(a.open.pieces[old].text, () => next.pieces[old].text));
    setAdded(added.map((x) => (x.id === id ? { ...x, open: next } : x)));
  };
  return { added, reading, problem, setProblem, load, settle, clear: () => { setAdded([]); setProblem(""); } };
}
export type Adding = ReturnType<typeof useMedia>;

export function AddButton({ add, busy, onReady, onProject }: { add: Adding; busy: boolean; onReady?: () => void; /** A project that was saved as one file. */ onProject?: (f: File) => void }) {
  const picker = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className="btn btn-side" disabled={busy || !!add.reading} onClick={() => picker.current?.click()}>{add.reading === "voice" ? "Listening…" : add.reading === "picture" ? "Reading the picture…" : "Add a voice note, picture or file"}</button>
      <input ref={picker} type="file" accept={`${FILES},${VOICE},${PICTURE},audio/*,image/*${onProject ? ",.html" : ""}`} aria-label="Add a voice note, a picture, or a chat, Word or PDF file" tabIndex={-1} className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f && onProject && isProject(f)) onProject(f); else void add.load(f).then((r) => { if (r) onReady?.(); }); e.target.value = ""; }} />
    </>
  );
}

const LONGEST = 180;
/** Speak the request, or let the client speak it. It takes the same way as a voice note. */
export function RecordButton({ add, busy }: { add: Adding; busy: boolean }) {
  const [can, setCan] = useState(false), [seconds, setSeconds] = useState(-1), rec = useRef<MediaRecorder | null>(null);
  useEffect(() => { setCan(typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia); return () => { if (rec.current?.state === "recording") { rec.current.ondataavailable = null; rec.current.stop(); } }; }, []);
  useEffect(() => {
    if (seconds < 0) return;
    if (seconds >= LONGEST) return rec.current?.stop();
    const t = setTimeout(() => setSeconds(seconds + 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);
  if (!can) return null;
  const start = async () => {
    add.setProblem("");
    const sound = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
    if (!sound) return add.setProblem("The browser did not let us use the microphone. You can add a voice note as a file.");
    const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t)), parts: Blob[] = [];
    const r = new MediaRecorder(sound, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 24_000 });
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    r.onstop = () => {
      sound.getTracks().forEach((t) => t.stop());
      setSeconds(-1);
      const kind = r.mimeType.split(";")[0];
      if (parts.length) void add.load(new File(parts, `recording.${kind.includes("mp4") ? "m4a" : kind.includes("ogg") ? "ogg" : "webm"}`, { type: kind }));
    };
    rec.current = r;
    r.start();
    setSeconds(0);
  };
  return seconds < 0
    ? <button type="button" className="btn btn-side" disabled={busy || !!add.reading} onClick={start}>Record</button>
    : <button type="button" className="btn btn-main" onClick={() => rec.current?.stop()}><span aria-hidden className="mr-2 size-2.5 rounded-[2px] bg-white" />Stop recording, {clock(seconds)}</button>;
}

/** The voice notes and pictures that were added, and the places where two readers disagree. */
export function AddedList({ add, sound }: { add: Adding; sound: RefObject<HTMLAudioElement | null> }) {
  return <>{add.added.map((a) => <One key={a.id} a={a} sound={sound} onSettle={(n, second) => add.settle(a.id, n, second)} />)}</>;
}
function One({ a, sound, onSettle }: { a: Added; sound: RefObject<HTMLAudioElement | null>; onSettle: (n: number, second: boolean) => void }) {
  const voice = a.open.kind === "voice", url = useMemo(() => URL.createObjectURL(a.blob), [a.blob]), { doubts, pieces, text } = a.open;
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  const own = useRef<HTMLAudioElement>(null);
  const listen = (sec: number) => { sound.current?.pause(); if (own.current) { own.current.currentTime = Math.max(0, sec - 0.4); void own.current.play().catch(() => { /* the controls are right there */ }); } };
  return (
    <section aria-label={voice ? "Voice note" : "Picture"} className="mt-3 rounded-md bg-panel p-4">
      <div className={voice ? "" : "flex items-start gap-4"}>
        {/* The words are in the box above, so the sound needs no captions of its own. */}
        {voice ? <audio ref={own} controls preload="metadata" src={url} className="h-11 w-full" /> : <img src={url} alt="The picture you added" className="max-h-40 w-auto rounded-sm border border-line" />}
        <p className={`text-soft ${voice ? "mt-2" : ""}`}>{voice ? "These are the words two AI models heard." : "These are the words two AI models read."} {a.open.once && <b className="text-ink">Only one of them answered, so nothing was compared.</b>} Please read them once, and correct them in the box if you have to.</p>
      </div>
      {doubts.length > 0 && (
        <div className="mt-3 border-t border-line pt-3">
          <p className="font-semibold">{voice ? "They heard this differently. Listen, and tap what is right." : "They read this differently. Look at the picture, and tap what is right."}</p>
          <ul className="mt-2 space-y-3">
            {doubts.slice(0, 8).map((d, n) => {
              const mine = text.slice(d.at.start, d.at.end), before = text.slice(0, d.at.start), i = Math.max(0, before.split("\n").length - 1), piece = pieces[Math.min(i, pieces.length - 1)];
              return (
                <li key={`${d.at.start}-${mine}`} className="flex flex-wrap items-center gap-2">
                  {voice && piece?.sec !== undefined && <button type="button" className="btn btn-side" onClick={() => listen(piece.sec!)}><Play />Listen at {clock(piece.sec)}</button>}
                  <span className="font-serif text-soft">…{before.slice(before.lastIndexOf("\n") + 1).split(" ").slice(-4).join(" ")}</span>
                  <button type="button" className="chip font-serif" onClick={() => onSettle(n, false)}>{mine}</button>
                  <button type="button" className={`chip ${d.other ? "font-serif" : ""}`} onClick={() => onSettle(n, true)}>{d.other || "Leave it out"}</button>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-sm text-soft">You can go on without choosing. Then these points stay Unclear, and never count as confirmed.</p>
        </div>
      )}
    </section>
  );
}
export const Play = () => <svg aria-hidden viewBox="0 0 16 16" className="mr-1.5 inline-block size-3.5 fill-current"><path d="M4 2.5v11l9-5.5z" /></svg>;
export const Pause = () => <svg aria-hidden viewBox="0 0 16 16" className="mr-1.5 inline-block size-3.5 fill-current"><path d="M4 2.5h3v11H4zM9.500 2.5h3v11h-3z" /></svg>;
