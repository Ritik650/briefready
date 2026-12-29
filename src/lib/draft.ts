import { draftBrief, draftChecklist, draftQuestions, type Ask, type Item, type Line } from "./brief";
import type { Review } from "./types";

/** Everything on screen. It is saved in this browser only and never sent anywhere. */
export interface Draft { v: 1; text: string; review: Review; lines: Line[]; items: Item[]; asks: Ask[] }

const KEY = "briefready-draft";

export const newDraft = (text: string, review: Review): Draft => ({
  v: 1, text, review, lines: draftBrief(review), items: draftChecklist(review), asks: draftQuestions(review),
});

export function loadDraft(): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const ok = d?.v === 1 && typeof d.text === "string" && Array.isArray(d.review?.points) && [d.lines, d.items, d.asks].every(Array.isArray);
    return ok ? d : null;
  } catch { return null; }
}
/** False when the browser refuses to save, for example in a private window. */
export function saveDraft(d: Draft | null): boolean {
  try {
    if (d) localStorage.setItem(KEY, JSON.stringify(d)); else localStorage.removeItem(KEY);
    return true;
  } catch { return false; }
}
