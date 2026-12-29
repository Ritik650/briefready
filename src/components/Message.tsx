"use client";
import { useEffect, useMemo, useRef } from "react";
import type { Point, Span } from "@/lib/types";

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

interface Props { text: string; words: string; replies: Span[]; points: Point[]; active: string; short: boolean; onPick: (id: string) => void }

/** The client's message, never editable, with each point marked where it was said. */
export function Message({ text, words, replies, points, active, short, onPick }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const pieces = useMemo(() => {
    const marks = points.flatMap((p) => p.spans.map((s) => ({ ...s, p })));
    const dim = others(text, words);
    const cuts = [...new Set([0, text.length, ...[...marks, ...dim, ...replies].flatMap((m) => [m.start, m.end])])].sort((a, b) => a - b);
    return cuts.slice(0, -1).map((start, i) => ({
      start, end: cuts[i + 1],
      reply: replies.findIndex((r) => r.start === start),
      dim: dim.some((d) => d.start <= start && d.end >= cuts[i + 1]),
      // The shortest mark is the most exact one, so a click picks that.
      on: marks.filter((m) => m.start <= start && m.end >= cuts[i + 1]).sort((a, b) => a.end - a.start - (b.end - b.start)).map((m) => m.p),
    }));
  }, [text, words, replies, points]);

  useEffect(() => {
    const el = active && box.current?.querySelector<HTMLElement>(".hl-on");
    if (!el || !box.current) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.current.scrollTo({ top: el.offsetTop - box.current.clientHeight / 3, behavior: calm ? "auto" : "smooth" });
  }, [active]);
  // On a phone the pane is short, so bring a new reply into view.
  useEffect(() => {
    const el = [...(box.current?.querySelectorAll<HTMLElement>("[data-reply]") ?? [])].at(-1);
    if (el && box.current) box.current.scrollTop = el.offsetTop - 8;
  }, [replies.length]);

  return (
    <div ref={box} tabIndex={0} role="region" aria-label="Client’s message" className={`relative ${short ? "max-h-[16vh]" : "max-h-[38vh]"} overflow-y-auto font-serif text-[1.15rem] leading-[1.75] break-words whitespace-pre-wrap lg:max-h-none lg:flex-1`}>
      {pieces.map(({ start, end, on, reply, dim }) => {
        // The two line breaks between the message and a reply are drawn as a rule instead.
        const said = replies.some((r) => end === r.start) ? text.slice(start, end).trimEnd() : text.slice(start, end);
        const name = reply >= 0 && <span data-reply className="mt-3 mb-1 block border-t border-line pt-2.5 font-sans text-[1rem] font-semibold">{replies.length > 1 ? `Reply ${reply + 1}` : "Client’s reply"}</span>;
        if (!on.length) return <span key={start}>{name}<span className={dim ? "text-[0.92em] text-soft" : ""}>{said}</span></span>;
        const label = on.some((p) => p.label === "unclear") ? "unclear" : "confirmed";
        const lit = on.some((p) => p.id === active);
        return <span key={start}>{name}<mark className={`hl hl-${label} ${lit ? "hl-on" : ""} cursor-pointer`} onClick={() => onPick(on[0].id)}>{said}</mark></span>;
      })}
    </div>
  );
}
