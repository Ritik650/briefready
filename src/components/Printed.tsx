import { agreedText, because, type Item, type Line, withTest } from "@/lib/brief";
import type { Draft } from "@/lib/draft";

/** The brief on paper. Hidden on screen, and the only thing that shows when the page is printed or saved as a PDF. */
export function Printed({ draft }: { draft: Draft }) {
  const { lines, items, asks, text, agreed } = draft, same = agreed?.text === agreedText(draft);
  const said = lines.filter((l) => l.text.trim()), open = lines.filter((l) => !l.text.trim() && l.title.trim());
  const rows = (name: string, list: Line[], what: (l: Line) => string) => list.length > 0 && (
    <section className="mt-5">
      <h2 className="text-[13pt] font-bold">{name}</h2>
      <table className="mt-1 w-full border-collapse text-left align-top"><tbody>
        {list.map((l) => <tr key={l.id} className="break-inside-avoid border-t border-line align-top"><th scope="row" className="w-[34%] py-1.5 pr-4 font-semibold">{l.title || "Note"}</th><td className="py-1.5">{what(l)}</td></tr>)}
      </tbody></table>
    </section>
  );
  const ticks = (name: string, list: Item[]) => list.length > 0 && <section className="mt-5 break-inside-avoid"><h2 className="text-[13pt] font-bold">{name}</h2><ul className="mt-1">{list.map((i) => <li key={i.id}>{i.done ? "☑" : "☐"} {withTest(i)}{i.from === "you" && " (added by us, please confirm)"}</li>)}</ul></section>;
  const send = asks.filter((a) => a.on && a.text.trim());
  return (
    <article className="hidden text-[10.5pt] leading-normal print:block">
      <h1 className="text-[20pt] font-bold">Project brief</h1>
      <p className="text-soft">{same ? `Agreed with the client on ${agreed!.on}.${agreed!.code ? ` ${agreed!.by} said yes on their own phone. Check code of their message: ${agreed!.code}.` : ""}` : "Draft."}{draft.finished && ` ${draft.finished.by} checked the finished work and said yes on ${draft.finished.on}. Check code: ${draft.finished.code}.`} The words in quotes are the client’s own.</p>
      {rows("Confirmed by the client", said.filter((l) => l.from === "client"), (l) => `“${l.text}”${because(l) && ` (${because(l)})`}`)}
      {rows("Added by us, please confirm", said.filter((l) => l.from === "you"), (l) => `${l.text}${l.note.trim() && ` (${l.note.trim()})`}`)}
      {rows("To be confirmed", open, (l) => (l.quote ? `“${l.quote}”. ${l.why}.` : "Not mentioned yet"))}
      {ticks("Deliverables", items.filter((i) => i.from !== "open" && i.text.trim()))}
      {ticks("Not agreed yet", items.filter((i) => i.from === "open" && i.text.trim()))}
      {send.length > 0 && <section className="mt-5 break-inside-avoid"><h2 className="text-[13pt] font-bold">Questions for the client</h2><ol className="mt-1 list-decimal pl-5">{send.map((a) => <li key={a.id}>{a.text}</li>)}</ol></section>}
      <section className="mt-5"><h2 className="text-[13pt] font-bold">What the client wrote</h2><p className="mt-1 font-serif whitespace-pre-wrap">{text}</p></section>
    </article>
  );
}
