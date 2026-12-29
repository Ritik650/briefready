import { NOT_READ } from "./check";
import { AN_AIM, INFO, LOGIN, PAY, SELLS } from "./decisions";
import { DECISIONS, type Decision, type Kind, type Point, type Question } from "./types";

const short = (s: string) => (s.length > 90 ? s.slice(0, 87).replace(/\s+\S*$/, "") + "…" : s).replace(/\s+/g, " ");

/**
 * Questions come from fixed templates with the client's own phrase filled in.
 * The AI never writes them, so they cannot smuggle in a guess.
 */
function ask(d: Decision, open: Point, points: Point[], text: string, kind: Kind): string {
  const said = open.quotes.length ? `You wrote “${short(open.quotes.join("”, “"))}”. ` : "";
  if (/^Two different/.test(open.why)) {
    const both = points.filter((p) => p.field === d && p.why === open.why).map((p) => `“${short(p.quotes[0])}”`);
    return `You wrote ${both.join(" and ")}. Which one is right?`;
  }
  // It may be a yes or a no, so the question must fit both.
  if (open.why === NOT_READ) return `${said}Could you confirm this point for me?`;
  const thing = kind === "app" ? "app" : kind === "site" ? "site" : "work";
  switch (d) {
    case "pages":
      if (kind === "other") return said + "What exactly should I deliver? For example how many, in what size and in which format?";
      if (open.title === "Page names") return `You wrote “${short(points.find((p) => p.field === "pages" && p.label === "confirmed")!.quotes[0])}”. Which pages are they?`;
      if (/^Says/.test(open.why)) return said + `${open.why.replace("Says", "That says").replace("but names", "but lists")}. Which is right?`;
      if (/whole site/.test(open.why)) return said + "Is that one page, or a site with several pages?";
      if (kind === "app") return said + "Which screens do you need in the first version?";
      return said + (said ? "Which pages exactly should the site have?" : "Which pages do you need? For example Home, About, Services and Contact.");
    case "functions":
      if (/site to follow/.test(open.why)) return said + "Which parts of it do you need in the first version?";
      if (/not sure/.test(open.why)) return said + "Do you want this now, later, or not at all?";
      if (/left open/.test(open.why)) return said + "What else should be on that list?";
      if (!said && /\b(?:online (?:store|shop)|e-?commerce|sell(?:s|ing)?|shopify|woocommerce)\b/i.test(text)) return "Besides buying, what should people be able to do on the site? For example track an order or leave a review.";
      return said + (said && open.why !== AN_AIM ? "What exactly should it do?" : `What should people be able to do on the ${thing}? For example contact you, book or buy.`);
    case "content": {
      const got = points.find((p) => p.field === "content" && p.label === "confirmed");
      const lead = said || (got ? `You wrote “${short(got.quotes[0])}”. ` : "");
      if (open.title === "Page text") return lead + "Who will write the text for the pages?";
      if (open.title === "Images") return lead + "Who will supply the photos and images?";
      return lead + (kind === "other" ? "What text, images or files will you give me, and when?" : "Who will supply the text and the images, and when will they be ready?");
    }
    case "deadline": return said + (kind === "other" ? "On which date do you need it?" : `On which date must the ${thing} be live?`);
    case "done":
      if (/^Cannot be checked/.test(open.why)) return said + "How will you judge that? For example, the first page opens in under three seconds on a phone.";
      return said + (said ? "How will you check that it is finished?" : kind === "other" ? "Who gives the final yes, and how many rounds of changes do you expect?" : "Who gives the final yes, and what must be working for you to call it finished?");
    case "payments":
      if (/how customers will pay/.test(open.why)) return said + "Should customers pay online, or when they receive or collect the order?";
      if (/not sure/.test(open.why)) return said + "Do you want this now, later, or not at all?";
      if (said) return said + "How should that work?";
      return open.title === "Payment" ? "Should customers pay online, or when they receive or collect the order?" : `Will anyone need to pay or log in on the ${thing}?`;
    case "look":
      if (/site to follow/.test(open.why)) return said + "What do you like about it: the layout, the colours or the way it works?";
      return said + (said ? "Can you send two or three examples that look right to you?" : kind === "other" ? "Can you send two or three examples of the style you like?" : "Do you have a logo, brand colours, or two or three examples you like?");
    case "audience": return said + `Who will use the ${kind === "other" ? "result" : thing} most?`;
    case "platform": return said + (said ? "Which one should I use?" : kind === "app" ? "Should it run on Android, iPhone, the web, or all three?" : "Do you need a certain platform, such as WordPress, or can I choose?");
    case "budget": return said + "What is your budget for this project?";
    case "hosting": return said + (said ? "What is already set up?" : "Do you already have a domain name and hosting?");
    case "aftercare": return said + `After launch, who will update the ${thing}?`;
  }
}

/** One question per open decision, costliest wrong guess first. */
export function askAll(points: Point[], text: string, kind: Kind): Question[] {
  const ranked = DECISIONS.flatMap((d): { cost: number; q: Question }[] => {
    const open = points.filter((p) => p.field === d && p.label !== "confirmed");
    if (!open.length) return [];
    // One point per decision is enough: the client's own words first, then what is missing.
    const lead = open.find((p) => p.label === "unclear") ?? open[0];
    const settled = points.some((p) => p.field === d && p.label === "confirmed" && !p.excluded);
    let cost = INFO[d].cost + (lead.label === "unclear" ? 10 : 0);
    if (d === "payments" && SELLS.test(text)) cost += 10;
    if (d === "payments" && lead.label === "missing" && !SELLS.test(text)) cost -= 25;
    if (lead.title === "Page names") cost -= 12;
    if ((settled && lead.label === "unclear") || lead.why === NOT_READ) cost -= 40; // mostly answered already
    return [{ cost, q: { id: `q-${d}`, field: d, text: ask(d, lead, points, text, kind), because: lead.quotes.join("”, “") || undefined } }];
  });
  if (points.some((p) => p.field === "project" && p.label === "missing")) ranked.push({ cost: 200, q: { id: "q-project", field: "project", text: "What do you need me to make, and who is it for?", because: undefined } });
  return ranked.sort((a, b) => b.cost - a.cost).map((r) => r.q);
}
export { LOGIN, PAY };
