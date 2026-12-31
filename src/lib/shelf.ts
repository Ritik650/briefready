import { type Draft, readDraft, saveDraft } from "./draft";
import { clauseOf, slice, tidy } from "./text";
import { dayText } from "./when";

/** Every project in this browser has its own place. The open one is kept as before, and the others wait here. */
const KEY = "briefready-brief-";
export const isShelf = (key: string | null) => !!key?.startsWith(KEY);
export function shelved(): Draft[] {
  try {
    return Object.keys(localStorage).filter(isShelf).map(readDraft).filter((d) => d !== null && !!d.id).map((d) => d!).sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  } catch { return []; }
}
/** False when the browser has no room left. The step before the last reply is only needed for Undo, so it goes first. */
export function putAway(d: Draft): boolean {
  const { before: _, ...rest } = d;
  return !!d.id && (saveDraft(d, KEY + d.id) || saveDraft(rest, KEY + d.id));
}
export const throwAway = (id: string) => saveDraft(null, KEY + id);

const squash = (s: string) => s.replace(/\s+/g, " ").trim();
/** "Priya Boutique: website". The project line of the brief is its name, so changing it there changes it here. */
export function nameOf(d: Draft): string {
  const own = squash(d.lines.find((l) => l.field === "project")?.text ?? ""), p = d.review.points.find((x) => x.field === "project" && x.label !== "missing" && squash(x.quotes.join(" ")) === own);
  // "Website" alone is no name when there are five of them. The words around it say whose it is.
  const around = p && !d.client && own.split(" ").length < 3 ? squash(slice(d.words, tidy(d.words, clauseOf(d.words, p.spans[0])))) : "", what = (around || own || squash(d.words || d.text)), short = what.length > 60 ? `${what.slice(0, 57).replace(/\s+\S*$/, "")}…` : what;
  return d.client ? `${d.client}: ${short}` : short;
}
/** Where a project stands, in a few words. */
export function stateOf(d: Draft, today = new Date()): string {
  const open = d.review.questions.length, at = d.at ? new Date(d.at) : null, day = at && dayText(at);
  const when = !at || day === (d.finished ?? d.agreed)?.on ? "" : day === dayText(today) ? `, today at ${at.getHours()}:${String(at.getMinutes()).padStart(2, "0")}` : `, ${day}`;
  return `${d.finished ? `Finished, and checked by ${d.finished.by} on ${d.finished.on}` : d.agreed ? `Agreed on ${d.agreed.on}` : open ? `${open} ${open === 1 ? "question" : "questions"} open` : "Nothing open"}${when}`;
}
/** Is it the same message with a few words changed? Then it stays the same project. */
export function sameMessage(a: string, b: string): boolean {
  const words = (t: string) => new Set(t.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []), x = words(a), y = words(b);
  return [...x].filter((w) => y.has(w)).length >= Math.max(x.size, 1) / 2;
}
