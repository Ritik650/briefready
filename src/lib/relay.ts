import { readVerdict, type Verdict } from "./agree";
import { sha256 } from "./code";
import type { Draft } from "./draft";
import { type Answers, readAnswers } from "./link";

/*
 * The client's answers can come back by themselves. They are locked on the client's phone (AES-GCM) with a key that stands
 * only in the link, behind the "#", which no browser sends to a server. Our server passes on something that it cannot read,
 * and forgets it when it is picked up, or after 12 hours. It is a convenience: the same answers still go back as a WhatsApp
 * message, and nothing depends on this way.
 */
const LETTERS = "/api/letter";
/** Seconds. */
export const KEPT_FOR = 12 * 60 * 60;
export const isBox = (s: unknown): s is string => typeof s === "string" && /^br[0-9a-f]{32}$/.test(s);
export const isLocked = (s: unknown): s is string => typeof s === "string" && /^[\w-]{38,16000}$/.test(s);

const pack = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unpack = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
export const newKey = () => pack(crypto.getRandomValues(new Uint8Array(16)));
export const isKey = (s: unknown): s is string => typeof s === "string" && /^[\w-]{22}$/.test(s);
/** The name of the letter box. It is worked out from the key, but nobody can work out the key from it. */
export const boxOf = (key: string) => `br${sha256(`box ${key}`).map((n) => n.toString(16).padStart(8, "0")).join("").slice(0, 32)}`;

const lockOf = (key: string, use: KeyUsage) => crypto.subtle.importKey("raw", unpack(key), "AES-GCM", false, [use]);
export async function lock(key: string, text: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12)), own = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await lockOf(key, "encrypt"), new TextEncoder().encode(text))), out = new Uint8Array(12 + own.length);
  out.set(iv); out.set(own, 12);
  return pack(out);
}
/** Null when it was locked with another key, or changed on the way. */
export async function unlock(key: string, data: string): Promise<string | null> {
  try { const all = unpack(data); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: all.subarray(0, 12) }, await lockOf(key, "decrypt"), all.subarray(12))); } catch { return null; }
}

/** Send the answers. False when it did not work, and then WhatsApp is the way. */
export async function post(key: string, text: string): Promise<boolean> {
  try {
    const data = await lock(key, text);
    return isLocked(data) && (await fetch(LETTERS, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ box: boxOf(key), data }), keepalive: true, signal: AbortSignal.timeout(8000) })).ok;
  } catch { return false; }
}

const SOON = 4000, SELDOM = 20_000, FRESH = 5 * 60_000;
/** Look into the letter boxes while the page is open: often at first, then less, and at once when the person comes back to it. */
export function listen(keys: string[], got: (text: string) => void): () => void {
  if (!keys.length || !globalThis.crypto?.subtle) return () => {};
  const boxes = new Map(keys.map((k) => [boxOf(k), k])), seen = new Set<string>();
  let over = false, timer: ReturnType<typeof setTimeout> | undefined, since = Date.now();
  const look = async () => {
    clearTimeout(timer);
    if (over || document.hidden) return;
    try {
      const { letters } = await (await fetch(`${LETTERS}?boxes=${[...boxes.keys()].join()}`, { cache: "no-store", signal: AbortSignal.timeout(8000) })).json() as { letters: Record<string, string> };
      for (const [name, data] of Object.entries(letters)) {
        const key = boxes.get(name);
        if (!key || seen.has(data)) continue;
        seen.add(data);
        const text = await unlock(key, data);
        if (!text || over) continue;
        got(text); // it is kept in this browser now
        void fetch(`${LETTERS}?box=${name}`, { method: "DELETE" }).catch(() => { /* it is forgotten after 12 hours anyway */ });
      }
    } catch { /* offline, or the server is busy: look again later */ }
    clearTimeout(timer);
    if (!over) timer = setTimeout(look, Date.now() - since < FRESH ? SOON : SELDOM);
  };
  const back = () => { if (!document.hidden) { since = Date.now(); void look(); } };
  document.addEventListener("visibilitychange", back);
  void look();
  return () => { over = true; clearTimeout(timer); document.removeEventListener("visibilitychange", back); };
}

// ---------- What waits for the freelancer
export const MAIL = "briefready-mail";
/** An answer that arrived and is not in the brief yet. It is kept in this browser, because the server has forgotten it. */
export interface Letter { text: string; back: Answers | null; verdict: Verdict | null }
const read = (text: string): Letter | null => { const back = readAnswers(text), verdict = back ? null : readVerdict(text); return back || verdict ? { text, back, verdict } : null; };
export const idOf = (l: Letter) => l.back?.id ?? l.verdict!.id;
export function letters(): Letter[] {
  try { const l = JSON.parse(localStorage.getItem(MAIL) ?? "[]"); return Array.isArray(l) ? l.filter((t) => typeof t === "string").map(read).filter((x) => x !== null) : []; } catch { return []; }
}
const store = (l: Letter[]) => { try { localStorage.setItem(MAIL, JSON.stringify(l.map((x) => x.text))); } catch { /* the WhatsApp message still has it */ } return l; };
/** A newer answer to the same link takes the place of the older one. */
export function putIn(text: string): Letter[] { const x = read(text), now = letters(); return x ? store([...now.filter((l) => idOf(l) !== idOf(x)), x].slice(-20)) : now; }
export const takeOut = (l: Letter): Letter[] => store(letters().filter((x) => x.text !== l.text));

/** The keys of every link that can still be answered. */
export const keysOf = (drafts: Draft[]): string[] => [...new Set(drafts.flatMap((d) => [...(d.links ?? []), ...(d.pacts ?? [])]).map((x) => x.key).filter(isKey))].slice(0, 12);
