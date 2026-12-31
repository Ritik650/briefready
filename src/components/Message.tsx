"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { clock, type Media } from "@/lib/media";
import { overlaps } from "@/lib/text";
import type { Point, Span } from "@/lib/types";
import { Pause, Play } from "./AddMedia";
import type { Sound } from "./useSound";

/** In a chat, the parts that the client did not write. */
function others(text: string, words: string): Span[] {
  const out: Span[] = [];
  if (text === words) return out;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === words[i]) continue;
    const start = i;
    while (i < text.length && text[i] !== "\n" && words[i] === " ") i++;
    out.push({ start, end: i });
  }
  return out;
}

const NONE: Media[] = [];
interface Props { text: string; words: string; replies: Span[]; points: Point[]; active: string; short: boolean; onPick: (id: string) => void; media?: Media[]; files: Map<string, string>; sound: Sound }

/** The client's message, never editable, with each point marked where it was said. A picture is shown as the picture. */
export function Message({ text, words, replies, points, active, short, onPick, media = NONE, files, sound }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const pictures = media.filter((m) => m.open.kind === "picture" && files.has(m.id));
  const [asText, setAsText] = useState(false);
  const drawn = pictures.length > 0 && !asText;
  const pieces = useMemo(() => {
    const marks = points.flatMap((p) => p.spans.map((s) => ({ ...s, p })));
    const dim = others(text, words), said = media.flatMap((m) => (m.open.kind === "voice" ? m.pieces.map((x) => ({ start: x.start, end: x.start })) : []));
    const cuts = [...new Set([0, text.length, ...[...marks, ...dim, ...replies, ...said].flatMap((m) => [m.start, m.end])])].sort((a, b) => a - b);
    return cuts.slice(0, -1).map((start, i) => ({
      start, end: cuts[i + 1],
      reply: replies.findIndex((r) => r.start === start),
      dim: dim.some((d) => d.start <= start && d.end >= cuts[i + 1]),
      // The shortest mark is the most exact one, so a click picks that.
      on: marks.filter((m) => m.start <= start && m.end >= cuts[i + 1]).sort((a, b) => a.end - a.start - (b.end - b.start)).map((m) => m.p),
    }));
  }, [text, words, replies, points, media]);

  useEffect(() => {
    const el = active && box.current?.querySelector<HTMLElement>("[data-on]");
    if (!el || !box.current) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.current.scrollTo({ top: el.offsetTop - box.current.clientHeight / 3, behavior: calm ? "auto" : "smooth" });
  }, [active, drawn]);
  // On a phone the pane is short, so bring a new reply into view.
  useEffect(() => {
    const el = [...(box.current?.querySelectorAll<HTMLElement>("[data-reply]") ?? [])].at(-1);
    if (el && box.current) box.current.scrollTop = el.offsetTop - 8;
  }, [replies.length]);

  /** A small button at each moment of a voice note. */
  const moment = (at: number) => {
    for (const m of media) {
      const n = m.open.kind === "voice" ? m.pieces.findIndex((p) => p.start === at) : -1, sec = m.pieces[n]?.sec, url = files.get(m.id);
      if (n < 0 || sec === undefined || !url) continue;
      const on = sound.on(url, sec);
      return <button type="button" aria-label={`${on ? "Stop" : "Play"} from ${clock(sec)}`} onClick={() => sound.play(url, sec, m.pieces[n + 1]?.sec)} className="mr-2 inline-flex items-center rounded-sm bg-panel px-1.5 py-0.5 align-[0.08em] font-sans text-[0.8rem] leading-none font-semibold text-blue hover:bg-tint">{on ? <Pause /> : <Play />}{clock(sec)}</button>;
    }
    return null;
  };

  return (
    <>
      {pictures.length > 0 && (
        <div role="radiogroup" aria-label="Show the client’s message as" className="mb-2 flex gap-x-5">
          {[["Picture", false], ["Text", true]].map(([name, value]) => <label key={String(name)} className="flex min-h-8 items-center gap-2"><input type="radio" name="view" checked={asText === value} onChange={() => setAsText(value as boolean)} className="size-4.5 accent-blue" />{name}</label>)}
        </div>
      )}
      <div ref={box} tabIndex={0} role="region" aria-label="Client’s message" className={`relative ${short ? "max-h-[16vh]" : drawn ? "max-h-[52vh]" : "max-h-[38vh]"} overflow-y-auto font-serif text-[1.15rem] leading-[1.75] break-words whitespace-pre-wrap lg:max-h-none lg:flex-1`}>
        {drawn && pictures.map((m) => <Drawn key={m.id} media={m} url={files.get(m.id)!} points={points} active={active} onPick={onPick} />)}
        {(!drawn || pictures.length < media.length || replies.length > 0) && pieces.map(({ start, end, on, reply, dim }) => {
          // What stands on the picture is not repeated below it.
          if (drawn && pictures.some((m) => start >= lineStart(text, m.pieces[0].start) && end <= m.pieces.at(-1)!.end)) return null;
          // The two line breaks between the message and a reply are drawn as a rule instead.
          const said = replies.some((r) => end === r.start) ? text.slice(start, end).trimEnd() : text.slice(start, end);
          const name = reply >= 0 && <span data-reply className="mt-3 mb-1 block border-t border-line pt-2.5 font-sans text-[1rem] font-semibold">{replies.length > 1 ? `Reply ${reply + 1}` : "Client’s reply"}</span>;
          if (!on.length) return <span key={start}>{name}{moment(start)}<span className={dim ? "text-[0.92em] text-soft" : ""}>{said}</span></span>;
          const label = on.some((p) => p.label === "unclear") ? "unclear" : "confirmed";
          const lit = on.some((p) => p.id === active);
          return <span key={start}>{name}{moment(start)}<mark data-on={lit || undefined} className={`hl hl-${label} ${lit ? "hl-on" : ""} cursor-pointer`} onClick={() => onPick(on[0].id)}>{said}</mark></span>;
        })}
      </div>
    </>
  );
}
const lineStart = (text: string, at: number) => text.lastIndexOf("\n", at - 1) + 1;

/** The picture, with a frame around every message that a point comes from. */
function Drawn({ media, url, points, active, onPick }: { media: Media; url: string; points: Point[]; active: string; onPick: (id: string) => void }) {
  return (
    <div className="relative mx-auto w-fit pb-3">
      <img src={url} alt="The client’s picture. Its words are under “Text”." className="block h-auto w-full max-w-[26rem]" />
      <div className="absolute inset-x-0 top-0 bottom-3">
        {media.pieces.map((x, i) => {
          const here = points.filter((p) => p.label !== "missing" && p.spans.some((s) => overlaps(s, x)));
          if (!x.box || !here.length) return null;
          const [left, top, right, bottom] = x.box, lit = here.some((p) => p.id === active), unclear = here.some((p) => p.label === "unclear");
          return (
            <button key={i} type="button" data-on={lit || undefined} aria-label={here.map((p) => `${p.title}, ${p.label}`).join("; ")} onClick={() => onPick(here[(here.findIndex((p) => p.id === active) + 1) % here.length].id)}
              style={{ left: `${left / 10}%`, top: `${top / 10}%`, width: `${(right - left) / 10}%`, height: `${(bottom - top) / 10}%` }}
              className={`absolute rounded-md outline-offset-1 ${lit ? "outline-4 outline-ink" : unclear ? "outline-3 outline-ask-line outline-dashed" : "outline-3 outline-yes-line"}`} />
          );
        })}
      </div>
    </div>
  );
}
