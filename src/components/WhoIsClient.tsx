"use client";
import type { Chat } from "@/lib/chat";

/** A pasted chat has two people in it, and only one of them is the client. We guess, and the person can correct us. */
export function WhoIsClient({ chat, client, onPick, id }: { chat: Chat | null; client?: string; onPick: (name: string) => void; id: string }) {
  if (!chat || chat.people.length < 2) return null;
  return (
    <div role="radiogroup" aria-labelledby={id} className="mt-3 rounded-md bg-panel px-4 py-3">
      <p id={id} className="font-semibold">This is a chat. Who is the client?</p>
      <div className="mt-1 flex flex-wrap gap-x-6 gap-y-1">
        {chat.people.slice(0, 8).map((p) => (
          <label key={p} className="flex min-h-8 items-center gap-2"><input type="radio" name={id} checked={p === client} onChange={() => onPick(p)} className="size-4.5 accent-blue" />{p}</label>
        ))}
      </div>
      <p className="mt-1 text-sm text-soft">Only the client’s words count. The other lines show what a “yes” or a “5” means.</p>
    </div>
  );
}
