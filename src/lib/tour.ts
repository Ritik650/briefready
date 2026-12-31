import { readOffer } from "./agree";
import type { Draft } from "./draft";
import { AFTER, EXAMPLES } from "./examples";
import type { Later } from "./later";
import { readSheet } from "./link";

/** One person tries both sides: your brief, and your client's phone beside it. This says what comes next. */
export interface Step { n: 1 | 2 | 3 | 4 | 5; text: string; /** What the client writes next, in the example. */ says?: string; button?: string; act?: "brief" | "later" | "price" | "final" | "own" }

/** Which link a page of the client belongs to. */
export const pageId = (url: string): string | undefined => { const hash = url.slice(url.indexOf("#")); return readSheet(hash)?.id ?? readOffer(hash)?.id; };
/** The price in the example. */
export const TRIED = { days: "2", rate: "₹4,000" };

export function stepOf(d: Draft, later: Later | null, url: string): Step {
  const at = pageId(url), link = d.links?.find((l) => l.id === at), pact = d.pacts?.find((p) => p.id === at);
  if (pact?.final) return pact.got
    ? d.finished ? { n: 5, text: "That was the whole way, from the first message to the last yes. Now try it with a message from one of your own clients.", button: "Start with my own message", act: "own" }
      : { n: 5, text: "What is missing stands at its point in your checklist. When it is done, ask once more.", button: "Ask for the final yes", act: "final" }
    : { n: 5, text: "This is the finished work on their phone. Press “Not yet” where something is missing, or write a name and say yes." };
  if (pact?.extra) return pact.got
    ? { n: 5, text: "Weeks later the work is done. Your client checks it point by point.", button: "Ask for the final yes", act: "final" }
    : { n: 4, text: "Your price is on their phone. Tap yes or no as the client." };
  const example = d.text.startsWith(EXAMPLES[0].text);
  if (d.agreed && !example) return later ? { n: 4, text: "Their message is compared with the brief on the right. New work gets its price there." }
    : { n: 3, text: "Both sides keep the same copy now. When your client writes again, close the phone and press “Check a later message”." };
  if (d.agreed) return later ? { n: 4, text: "The new part is not free work any more. Put a price on it.", button: `Send a price: ${TRIED.days} days at ${TRIED.rate}`, act: "price" }
    : { n: 3, text: "Both sides keep the same copy now. A week later the client writes again:", says: AFTER, button: "Check this message", act: "later" };
  if (pact && !pact.got) return { n: 2, text: "This is the brief on their phone. Every point says when it is done. Write a name at the end and say yes, or change a line first." };
  if (link && !link.got) return { n: 1, text: "You are the client now. Tap a few answers on the phone, then press “Send my answers”." };
  return { n: 2, text: pact ? "The change is in your brief. Now show it to them once more." : "The answers are in your brief, each with the question it belongs to. Now ask for a yes.", button: "Show them the brief", act: "brief" };
}
