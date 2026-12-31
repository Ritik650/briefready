"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Media } from "@/lib/media";
import { fileOf } from "@/lib/store";

/** The voice notes and pictures of the open brief, as addresses that the page can show or play. */
export function useFiles(media: Media[] | undefined): Map<string, string> {
  const [urls, setUrls] = useState(new Map<string, string>());
  const ids = (media ?? []).map((m) => m.id).join();
  useEffect(() => {
    let gone = false;
    const made: string[] = [];
    void Promise.all(ids.split(",").filter(Boolean).map(async (id) => { const f = await fileOf(id); if (f && !gone) { const u = URL.createObjectURL(f); made.push(u); return [id, u] as const; } }))
      .then((l) => { if (!gone) setUrls(new Map(l.filter((x) => x !== undefined))); });
    return () => { gone = true; made.forEach((u) => URL.revokeObjectURL(u)); };
  }, [ids]);
  return urls;
}

/** One player for the whole page. It plays the moment a quote comes from, and stops where the next thought begins. */
export function useSound() {
  const sound = useRef<HTMLAudioElement | null>(null), till = useRef(Infinity);
  const [playing, setPlaying] = useState("");
  const stop = useCallback(() => { sound.current?.pause(); setPlaying(""); }, []);
  useEffect(() => stop, [stop]);
  const play = (url: string, sec: number, end?: number) => {
    const key = `${url}@${sec}`;
    if (playing === key) return stop();
    const a = (sound.current ??= new Audio());
    if (a.src !== url) a.src = url;
    till.current = end ?? Infinity;
    a.ontimeupdate = () => { if (a.currentTime >= till.current + 0.35) stop(); };
    a.onended = stop;
    // Models round a moment to a full second, so start a little earlier.
    const from = Math.max(0, sec - 0.35);
    if (a.readyState) a.currentTime = from; else a.onloadedmetadata = () => { a.currentTime = from; };
    setPlaying(key);
    a.play().catch(() => setPlaying(""));
  };
  return { play, stop, playing, on: (url: string | undefined, sec: number) => playing === `${url}@${sec}` };
}
export type Sound = ReturnType<typeof useSound>;
