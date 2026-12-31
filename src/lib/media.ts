import { isName } from "./chat";
import { doubts } from "./twice";
import type { Source, Span } from "./types";

/** A box on the picture, in thousandths of its width and height: left, top, right, bottom. */
export type Box = [number, number, number, number];
/** One thought in a voice note, or one message on a picture. */
export interface Piece { text: string; sec?: number; who?: string; time?: string; box?: Box }
/** What the server made of a voice note or a picture. */
export interface Opened { kind: "voice" | "picture"; pieces: Piece[]; /** The whole text, as it lands in the box. */ text: string; doubts: { at: Span; other: string }[]; /** Only one model answered, so nothing was compared. */ once?: boolean }
/** The same, inside a brief: where each piece stands in the client's text. The sound or the picture itself is kept in this browser. */
export interface Media { id: string; name: string; open: Opened; pieces: (Span & { sec?: number; box?: Box })[] }

export const VOICE = ".opus,.ogg,.oga,.m4a,.mp3,.wav,.webm,.aac,.amr,.flac", PICTURE = ".png,.jpg,.jpeg,.webp";
export const VOICE_TYPES: Record<string, string> = { opus: "audio/ogg", ogg: "audio/ogg", oga: "audio/ogg", m4a: "audio/m4a", mp3: "audio/mp3", wav: "audio/wav", webm: "audio/webm", aac: "audio/aac", flac: "audio/flac" };
export const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp"];
/** A request to our server may hold 4.5 MB, and sound or a picture grows by a third on the way. */
export const MAX_MEDIA = 3_000_000;

const ending = (name: string) => name.toLowerCase().split(".").pop() ?? "";
export const isVoice = (f: { name: string; type: string }) => f.type.startsWith("audio/") || VOICE.split(",").includes(`.${ending(f.name)}`);
export const isPicture = (f: { name: string; type: string }) => f.type.startsWith("image/") || PICTURE.split(",").includes(`.${ending(f.name)}`);
export const voiceType = (f: { name: string; type: string }) => VOICE_TYPES[ending(f.name)] ?? Object.values(VOICE_TYPES).find((t) => t === f.type.split(";")[0]);

export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

const line = (s: string) => s.replace(/\s+/g, " ").trim();
/**
 * The text of a voice note is one thought per line. A picture with two people becomes a chat with names, so the same code
 * as for a pasted chat finds the client. Each piece knows its place in the text.
 */
export function layOutMedia(kind: Opened["kind"], pieces: Piece[], other = ""): { text: string; starts: number[]; pieces: Piece[] } {
  const list = pieces.map((p) => ({ ...p, text: line(p.text) })).filter((p) => p.text);
  const chat = kind === "picture" && new Set(list.map((p) => p.who).filter(Boolean)).size > 1;
  const timed = chat && list.every((p) => /^\d{1,2}[:.]\d{2}(?:\s?[ap]\.?m\.?)?$/i.test(p.time ?? "")), name = line(other).replace(/[:[\]]/g, "").slice(0, 40).trim();
  const them = name && (timed || isName(name)) ? name : "Client";
  let text = "", last = "";
  const starts: number[] = [];
  for (const p of list) {
    const who = chat ? (p.who === "right" ? "Me" : p.who === "left" ? them : p.who || last || them) : "";
    last = who || last;
    text += `${text ? "\n" : ""}${chat ? `${timed ? `[${p.time}] ` : ""}${who}: ` : ""}`;
    starts.push(text.length);
    text += p.text;
  }
  return { text, starts, pieces: list };
}

/** Put two readings side by side. The first one is shown, and the second one only casts doubt. */
export function compare(kind: Opened["kind"], first: { pieces: Piece[]; name?: string }, second?: { pieces: Piece[]; name?: string }): Opened {
  const laid = layOutMedia(kind, first.pieces, first.name || second?.name), plain = (l: Piece[]) => l.map((p) => line(p.text)).filter(Boolean).join("\n");
  const own = plain(laid.pieces);
  // The two texts are compared without names and times. Then every doubt moves to its place in the text with them.
  let at = 0;
  const from = laid.pieces.map((p) => { const s = at; at += p.text.length + 1; return s; });
  const place = (pos: number, end: boolean) => { const i = Math.max(0, from.filter((s) => (end ? s < pos : s <= pos)).length - 1); return laid.starts[i] + Math.min(pos - from[i], laid.pieces[i].text.length); };
  return {
    kind, pieces: laid.pieces, text: laid.text, ...(second ? {} : { once: true }),
    doubts: second ? doubts(own, plain(second.pieces)).map((d) => ({ at: { start: place(d.at.start, false), end: place(d.at.end, true) }, other: line(d.other).slice(0, 120) })) : [],
  };
}

/** Find the pieces again in the text that is really reviewed. A person may have corrected a line, or added words around it. */
export function place(o: Opened, text: string, from = 0): Media["pieces"] {
  let at = from;
  const found = o.pieces.map((p) => { const i = text.indexOf(p.text, at); if (i < 0) return null; at = i + p.text.length; return { start: i, end: at }; });
  return o.pieces.flatMap((p, n) => {
    let span = found[n];
    if (!span && (n === 0 || found[n - 1]) && (n === found.length - 1 || found[n + 1])) {
      // One corrected line between two that did not change is still the same moment.
      const start = n ? found[n - 1]!.end : from, end = n < found.length - 1 ? found[n + 1]!.start : text.indexOf("\n\n", start) < 0 ? text.length : text.indexOf("\n\n", start);
      const inner = text.slice(start, end), lead = inner.length - inner.trimStart().length;
      if (inner.trim()) span = { start: start + lead, end: start + inner.trimEnd().length };
    }
    return span ? [{ ...span, sec: p.sec, box: p.box }] : [];
  });
}

/** The words that were spoken, and the ones that two readers heard or read differently, for the review. */
export function sourceOf(list: { open: Opened; pieces: Media["pieces"] }[], text: string): Source {
  const out: Source = { spoken: [], doubts: [] };
  for (const { open, pieces } of list) {
    const voice = open.kind === "voice";
    if (voice) out.spoken.push(...pieces.map(({ start, end }) => ({ start, end })));
    for (const d of open.doubts) {
      const own = open.text.slice(d.at.start, d.at.end), near = pieces.find((p) => p.start <= p.end && text.slice(p.start, p.end).includes(own));
      const i = near ? text.indexOf(own, near.start) : -1;
      if (i < 0 || !near) continue; // a person has corrected this line
      const when = near.sec === undefined ? "" : `. Listen at ${clock(near.sec)}`;
      out.doubts.push({ at: { start: i, end: i + own.length }, why: voice ? (d.other ? `Heard in two ways: “${own}” and “${d.other}”${when}` : `Only one of two readers heard this${when}`) : d.other ? `Read in two ways: “${own}” and “${d.other}”. Look at the picture` : "Only one of two readers saw this. Look at the picture" });
    }
  }
  return out;
}

/** A person has listened: keep what the first reader wrote, or take what the second one heard. */
export function decide(o: Opened, index: number, second: boolean): Opened {
  const d = o.doubts[index], rest = o.doubts.filter((_, i) => i !== index);
  if (!second) return { ...o, doubts: rest };
  const own = o.text.slice(d.at.start, d.at.end), by = d.other.length - own.length;
  let at = 0;
  const pieces = o.pieces.map((p) => {
    const start = o.text.indexOf(p.text, at), end = start + p.text.length;
    at = end;
    return start <= d.at.start && d.at.end <= end ? { ...p, text: line(p.text.slice(0, d.at.start - start) + d.other + p.text.slice(d.at.end - start)) } : p;
  });
  return { ...o, pieces, text: o.text.slice(0, d.at.start) + d.other + o.text.slice(d.at.end), doubts: rest.map((x) => (x.at.start >= d.at.end ? { ...x, at: { start: x.at.start + by, end: x.at.end + by } } : x)) };
}

/** A voice note or a picture that was added on this screen, with the file itself. */
export interface Added { id: string; name: string; blob: Blob; open: Opened }
/** What a brief keeps of it, and what the review has to know. `start` is where the message begins in the whole conversation. */
export function sourcesOf(added: Added[], text: string, start = 0): { media: Media[]; from?: Source } {
  const here = added.map((a) => ({ a, open: a.open, pieces: place(a.open, text) })).filter((x) => x.pieces.length);
  if (!here.length) return { media: [] };
  return {
    media: here.map(({ a, open, pieces }) => ({ id: a.id, name: a.name, open, pieces: pieces.map((p) => ({ ...p, start: p.start + start, end: p.end + start })) })),
    from: sourceOf(here, text),
  };
}
/** The moment in a voice note, or the message on a picture, that these words come from. */
export function momentOf(media: Media[] | undefined, at: Span | undefined): { media: Media; piece: Media["pieces"][number]; till?: number } | null {
  if (at) for (const m of media ?? []) { const n = m.pieces.findIndex((p) => p.start < at.end && at.start < p.end); if (n >= 0) return { media: m, piece: m.pieces[n], till: m.pieces[n + 1]?.sec }; }
  return null;
}
