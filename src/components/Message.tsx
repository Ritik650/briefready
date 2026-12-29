"use client";
import { useEffect, useMemo, useRef } from "react";
import type { Point } from "@/lib/types";

/** The client's message, never editable, with each point marked where it was said. */
export function Message({ text, points, active, short, onPick }: { text: string; points: Point[]; active: string; short: boolean; onPick: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const pieces = useMemo(() => {
    const marks = points.flatMap((p) => p.spans.map((s) => ({ ...s, p })));
    const cuts = [...new Set([0, text.length, ...marks.flatMap((m) => [m.start, m.end])])].sort((a, b) => a - b);
    return cuts.slice(0, -1).map((start, i) => ({
      start, end: cuts[i + 1],
      // The shortest mark is the most exact one, so a click picks that.
      on: marks.filter((m) => m.start <= start && m.end >= cuts[i + 1]).sort((a, b) => a.end - a.start - (b.end - b.start)).map((m) => m.p),
    }));
  }, [text, points]);

  useEffect(() => {
    const el = active && box.current?.querySelector<HTMLElement>(".hl-on");
    if (!el || !box.current) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.current.scrollTo({ top: el.offsetTop - box.current.clientHeight / 3, behavior: calm ? "auto" : "smooth" });
  }, [active]);

  return (
    <div ref={box} tabIndex={0} role="region" aria-label="Client’s message" className={`relative ${short ? "max-h-[16vh]" : "max-h-[38vh]"} overflow-y-auto font-serif text-[1.15rem] leading-[1.75] break-words whitespace-pre-wrap lg:max-h-none lg:flex-1`}>
      {pieces.map(({ start, end, on }) => {
        const said = text.slice(start, end);
        if (!on.length) return <span key={start}>{said}</span>;
        const label = on.some((p) => p.label === "unclear") ? "unclear" : "confirmed";
        const lit = on.some((p) => p.id === active);
        return <mark key={start} className={`hl hl-${label} ${lit ? "hl-on" : ""} cursor-pointer`} onClick={() => onPick(on[0].id)}>{said}</mark>;
      })}
    </div>
  );
}
