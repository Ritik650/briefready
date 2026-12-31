import type { Draft } from "./draft";
import { tongueName } from "./tongue";

/** One thing that happened to a project. `key` says what it is about, so a price that is still being typed stays one line. */
export interface Event { at: number; what: string; key?: string }
const MOST = 80;
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What is different between the brief before and after a step, in one line each. Nobody has to write it down. */
export function eventsOf(before: Draft | null, now: Draft): Omit<Event, "at">[] {
  if (!before || before.id !== now.id) return now.log?.length ? [] : [{ what: now.media?.some((m) => m.pieces[0]?.start === 0) ? "Their first message, from a file" : now.client ? `The chat with ${now.client}` : "Their first message" }];
  const out: Omit<Event, "at">[] = [], a = now.agreed, old = before.agreed, yes = !!a && (a.text !== old?.text || a.code !== old?.code);
  const fresh = <T extends { id: string }>(a: T[] | undefined, b: T[] | undefined) => (b ?? []).filter((x) => !(a ?? []).some((y) => y.id === x.id));
  for (const l of fresh(before.links, now.links)) out.push({ key: l.id, what: `${count(l.asks.length, "question")} put in a link for them` });
  for (const p of now.pacts ?? []) {
    const was = before.pacts?.find((x) => x.id === p.id), price = [p.extra?.price, p.extra?.date && `new date ${p.extra.date}`].filter(Boolean).join(", ");
    if (p.extra ? price && (!was || was.extra?.price !== p.extra.price || was.extra?.date !== p.extra.date) : !was) out.push({ key: p.id, what: p.extra ? `A price for extra work put in a link: ${price}` : p.final ? "The finished work put in a link for their check" : "The brief put in a link for their yes" });
    if (p.final && p.got && p.got !== was?.got) { const n = now.items.filter((i) => i.lacks).length, f = now.finished; out.push({ what: f?.code === p.got ? `${f.by} checked the finished work and said yes, check code ${f.code}` : `They checked the finished work${n ? `: ${n} not finished yet` : ""}` }); }
  }
  if (now.replies.length > before.replies.length) {
    const link = now.links?.find((l) => l.got && l.got !== before.links?.find((x) => x.id === l.id)?.got), by = (k: string) => now.changes.filter((c) => c.kind === k).length;
    const did = [["settled", "settled"], ["changed", "changed"], ["new", "new"], ["dropped", "dropped"], ["reopened", "open again"]].flatMap(([k, word]) => (by(k) ? [`${by(k)} ${word}`] : [])).join(", ");
    // A yes to extra work brings its message along, and the yes is what counts.
    if (!yes) out.push({ what: `${link ? `Their answers from the link${link.in ? `, tapped in ${tongueName(link.in)}` : ""}` : "Their reply"}${did ? `: ${did}` : ""}` });
  } else if (now.replies.length < before.replies.length) out.push({ what: "The last reply was taken back" });
  else if (now.text !== before.text) out.push({ what: "The message was edited and reviewed again" });
  if (a && yes) { const extra = now.pacts?.find((p) => p.got === a.code)?.extra; out.push({ what: `${a.by ?? "The client"} said yes to ${extra ? "the extra work" : "the brief"}${a.code ? `, check code ${a.code}` : ""}` }); }
  if (!a && old) out.push({ what: "The yes was taken back" });
  for (const p of now.pacts ?? []) if (p.extra && p.got?.startsWith("[false") && before.pacts?.find((x) => x.id === p.id)?.got !== p.got) out.push({ what: "They said no to the extra work" });
  return out;
}
export function logOf(before: Draft | null, now: Draft, at = Date.now()): Event[] {
  const own = (before && before.id === now.id ? before.log : now.log) ?? [], next = [...own];
  for (const e of eventsOf(before, now)) { const last = next.findIndex((x) => e.key && x.key === e.key); if (last >= 0) next[last] = { ...e, at }; else next.push({ ...e, at }); }
  return next.slice(-MOST);
}
/** "31 December, 21:05": short enough to stand in front of a line. */
export function timeOf(at: number): string {
  const d = new Date(at), months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${d.getDate()} ${months[d.getMonth()]}, ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}
