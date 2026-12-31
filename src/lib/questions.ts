import { BROKEN, NOT_READ, TAKEN_BACK } from "./check";
import { AN_AIM, IN_DESIGN, INFO, LOGIN, NO_COPY, NO_MATCH, PAY, SELLS } from "./decisions";
import type { Way } from "./options";
import { DECISIONS, type Decision, type Kind, type Point, type Question } from "./types";

const short = (s: string) => (s.length > 90 ? s.slice(0, 87).replace(/\s+\S*$/, "") + "…" : s).replace(/\s+/g, " ");

export type Lang = "en" | "hi";
const isRepair = (points: Point[]) => points.some((p) => p.field === "project" && p.label !== "missing" && BROKEN.test(p.quotes.join(" ")));
/** The words do not say if the client wants it, so the question must fit a yes, a no and a later. */
const DOUBT = /not sure|may be a no|may mean this too|may not be sure|in two ways|of two readers/;

/**
 * Questions come from fixed templates with the client's own phrase filled in.
 * The AI never writes them, so they cannot smuggle in a guess.
 */
function ask(d: Decision, open: Point, points: Point[], text: string, kind: Kind, lang: Lang): { way: Way; text: string } {
  const hi = lang === "hi", t = (en: string, hindi: string) => (hi ? hindi : en), q = (way: Way, words: string) => ({ way, text: words });
  // In a voice note nothing is written.
  const told = (p: Point | undefined, words: string) => (p?.heard ? t(`You said ${words}. `, `Aapne ${words} kaha hai. `) : t(`You wrote ${words}. `, `Aapne ${words} likha hai. `));
  const said = open.quotes.length ? told(open, open.quotes.map((x) => `“${short(x)}”`).join(", ")) : "";
  if (/^Two different/.test(open.why)) {
    const both = points.filter((p) => p.field === d && p.why === open.why).map((p) => `“${short(p.quotes[0])}”`);
    return q("which", t(`You ${open.heard ? "said" : "wrote"} ${both.join(" and ")}. Which one is right?`, `Aapne ${both.join(" aur ")} dono ${open.heard ? "kaha" : "likha"} hai. Sahi kaun sa hai?`));
  }
  // A language we cannot read. A "yes, that is right" would leave us as blind as before, so ask for the same thing in words we can check.
  if (open.why === NOT_READ) return q("text", said + t("Could you say this in English or Hindi for me?", "Kya aap ye Hindi ya English me likh sakte hain?"));
  if (/leaves this to you/.test(open.why)) return q("suggest", said + t("Shall I suggest something for you to approve?", "Kya main kuch suggest karun jise aap approve karen?"));
  const now = t("Do you want this now, later, or not at all?", "Ye abhi chahiye, baad me, ya bilkul nahi?");
  const thing = kind === "app" ? "app" : kind === "site" ? "site" : t("work", "kaam");
  // "Our website is slow and crashes": a repair needs other questions than a new site.
  if (!said && isRepair(points)) {
    if (d === "pages") return q("text", t("On which pages or screens does this happen?", "Ye kis page ya screen par hota hai?"));
    if (d === "functions") return q("text", t("What exactly goes wrong, and what should happen instead?", "Exactly kya galat ho raha hai, aur uski jagah kya hona chahiye?"));
    if (d === "done") return q("text", t("How will we both see that it is fixed?", "Hum dono ko kaise pata chalega ki ye theek ho gaya?"));
  }
  if (d === "deadline" && isRepair(points)) return q("date", said + t("On which date must it be fixed?", "Ye kis date tak theek ho jana chahiye?"));
  switch (d) {
    case "pages":
      if (kind === "other") return q("deliver", said + t("What exactly should I deliver? For example how many, in what size and in which format?", "Mujhe exactly kya banana hai? Jaise kitne, kis size me aur kis format me?"));
      if (open.title === "Page names") return q("pages", told(points.find((p) => p.field === "pages" && p.label === "confirmed"), `“${short(points.find((p) => p.field === "pages" && p.label === "confirmed")!.quotes[0])}”`) + t("Which pages are they?", "Wo pages kaun kaun se hain?"));
      // "Home, About, Contact, and maybe a blog": the others are settled, so this asks about the blog alone.
      if (said && DOUBT.test(open.why) && points.some((p) => p.field === "pages" && p.label === "confirmed" && !p.excluded)) return q("now", said + now);
      if (/^Says/.test(open.why)) return q("count", said + t(`${open.why.replace("Says", "That says").replace("but names", "but lists")}. Which is right?`, `Isme ${open.why.replace(/^Says (\d+) pages but names (\d+)$/, "$1 pages likhe hain par naam $2 ke hain")}. Sahi kya hai?`));
      if (/whole site/.test(open.why)) return q("onepage", said + t("Is that one page, or a site with several pages?", "Ye ek hi page hai, ya kai pages ki site?"));
      if (kind === "app") return q("screens", said + t("Which screens do you need in the first version?", "Pehle version me kaun kaun si screens chahiye?"));
      return q("pages", said + (said ? t("Which pages exactly should the site have?", "Site me exactly kaun kaun se pages chahiye?") : t("Which pages do you need? For example Home, About, Services and Contact.", "Kaun kaun se pages chahiye? Jaise Home, About, Services aur Contact.")));
    case "functions":
      if (/site to follow/.test(open.why)) return q("text", said + t("Which parts of it do you need in the first version?", "Usme se pehle version me kya kya chahiye?"));
      if (DOUBT.test(open.why)) return q("now", said + now);
      if (/left open/.test(open.why)) return q("else", said + t("What else should be on that list?", "Is list me aur kya hona chahiye?"));
      if (!said && /\b(?:online (?:store|shop)|e-?commerce|sell(?:s|ing)?|shopify|woocommerce)\b/i.test(text)) return q("shop", t("Besides buying, what should people be able to do on the site? For example track an order or leave a review.", "Khareedne ke alawa log site par aur kya kar saken? Jaise order track karna ya review dena."));
      return said && open.why !== AN_AIM ? q("text", said + t("What exactly should it do?", "Ye exactly kya kare?")) : q("do", said + t(`What should people be able to do on the ${thing}? For example contact you, book or buy.`, `Log ${thing} par kya kya kar saken? Jaise aapse contact karna, booking karna ya khareedna.`));
    case "content": {
      if (open.why === IN_DESIGN) return q("indesign", said + t("Are the final text and photos in it, or will you send them?", "Kya final text aur photos usi me hain, ya aap alag se bhejenge?"));
      const got = points.find((p) => p.field === "content" && p.label === "confirmed" && !p.excluded && p.quotes.length);
      const lead = said || (got ? told(got, `“${short(got.quotes[0])}”`) : "");
      if (open.title === "Page text") return q("writer", lead + t("Who will write the text for the pages?", "Pages ka text kaun likhega?"));
      if (open.title === "Images") return q("photos", lead + t("Who will supply the photos and images?", "Photos aur images kaun dega?"));
      return kind === "other" ? q("text", lead + t("What text, images or files will you give me, and when?", "Aap mujhe kaun sa text, photos ya files denge, aur kab?")) : q("both", lead + t("Who will supply the text and the images, and when will they be ready?", "Text aur photos kaun dega, aur wo kab tak ready honge?"));
    }
    case "deadline":
      if (/how long it runs/.test(open.why)) return q("date", said + t("On which date should it start?", "Ye kis date se shuru hona chahiye?"));
      return q("date", said + (kind === "other" ? t("On which date do you need it?", "Ye kis date tak chahiye?") : t(`On which date must the ${thing} be live?`, `${thing === "app" ? "App" : "Site"} kis date tak live honi chahiye?`)));
    case "done":
      if (open.why === NO_MATCH || open.why === NO_COPY) return q("match", said + t("Must the result match it exactly, and who gives the final yes?", "Kya result bilkul usi jaisa hona chahiye, aur final haan kaun karega?"));
      if (/^Cannot be checked/.test(open.why)) return q("text", said + t("How will you judge that? For example, the first page opens in under three seconds on a phone.", "Ise hum check kaise karenge? Jaise phone par pehla page 3 second se kam me khule."));
      return said ? q("text", said + t("How will you check that it is finished?", "Kaise pata chalega ki kaam poora ho gaya?")) : q("final", kind === "other" ? t("Who gives the final yes, and how many rounds of changes do you expect?", "Final haan kaun karega, aur changes kitni baar honge?") : t("Who gives the final yes, and what must be working for you to call it finished?", "Final haan kaun karega, aur kya kya chalna chahiye tab kaam poora maana jaye?"));
    case "payments":
      if (/how customers will pay/.test(open.why)) return q("pay", said + t("Should customers pay online, or when they receive or collect the order?", "Customer online payment karen, ya order milne par?"));
      if (DOUBT.test(open.why)) return q("now", said + now);
      if (said) return q("text", said + t("How should that work?", "Ye kaise kaam kare?"));
      return open.title === "Payment" ? q("pay", t("Should customers pay online, or when they receive or collect the order?", "Customer online payment karen, ya order milne par?")) : q("paylogin", t(`Will anyone need to pay or log in on the ${thing}?`, `Kya ${thing} par kisi ko payment ya login karna hoga?`));
    case "look":
      if (/site to follow/.test(open.why)) return q("like", said + t("What do you like about it: the layout, the colours or the way it works?", "Usme aapko kya pasand hai: layout, colours, ya kaam karne ka tareeka?"));
      return said || kind === "other" ? q(said && kind !== "other" && /different things/.test(open.why) ? "style" : "examples", said + (said ? t("Can you send two or three examples that look right to you?", "Aise 2-3 examples bhej sakte hain jo aapko sahi lagte hain?") : t("Can you send two or three examples of the style you like?", "Apni pasand ke style ke 2-3 examples bhej sakte hain?")))
        : q("brand", t("Do you have a logo, brand colours, or two or three examples you like?", "Kya aapke paas logo, brand colours ya pasand ke 2-3 examples hain?"));
    case "audience": return q("who", said + t(`Who will use the ${kind === "other" ? "result" : thing} most?`, kind === "other" ? "Ye sabse zyada kiske liye hai?" : `${thing === "app" ? "App" : "Site"} sabse zyada kaun use karega?`));
    case "platform": if (/not sure/.test(open.why)) return q("suggest", said + t("Shall I suggest something for you to approve?", "Kya main kuch suggest karun jise aap approve karen?"));
      return said ? q("which", said + t("Which one should I use?", "Kaun sa use karun?")) : kind === "app" ? q("phones", t("Should it run on Android, iPhone, the web, or all three?", "App Android, iPhone, web, ya teeno par chalni chahiye?")) : q("platform", t("Do you need a certain platform, such as WordPress, or can I choose?", "Koi khaas platform chahiye, jaise WordPress, ya main chun loon?"));
    case "budget": return q("budget", said + t("What is your budget for this project?", "Is kaam ke liye aapka budget kitna hai?"));
    case "hosting": return said ? q("setup", said + t("What is already set up?", "Abhi kya kya set hai?")) : q("hosting", t("Do you already have a domain name and hosting?", "Kya domain name aur hosting pehle se hai?"));
    case "aftercare": return q("update", said + t(`After launch, who will update the ${thing}?`, `Launch ke baad ${thing} ko kaun update karega?`));
  }
}

/** The question without the client's own words in front of it. */
export const bare = (asked: string) => asked.replace(/^(?:You wrote|You said|Aapne) [\s\S]*?”(?: (?:dono )?(?:likha|kaha) hai)?\. /, "").replace(/\s+/g, " ").trim();

/** One question per open decision, costliest wrong guess first. */
export function askAll(points: Point[], text: string, kind: Kind, lang: Lang = "en"): Question[] {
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
    // A part for an app that is there already: its pages and its photos are there as well.
    if (lead.label === "missing" && ["pages", "content"].includes(d) && points.some((p) => p.field === "project" && p.label === "confirmed" && /\b(?:existing|current|already have)\b/i.test(p.quotes.join(" ")))) cost -= 40;
    if (lead.label === "missing" && isRepair(points) && !["pages", "functions", "deadline", "done"].includes(d)) cost -= 60;
    if ((settled && lead.label === "unclear") || lead.why === NOT_READ) cost -= 40; // mostly answered already
    return [{ cost, q: { id: `q-${d}`, field: d, ...ask(d, lead, points, text, kind, lang), because: lead.quotes.join("”, “") || undefined } }];
  });
  const thing = points.find((p) => p.field === "project" && p.label !== "confirmed"), said = thing?.quotes.map((x) => `“${short(x)}”`).join(", ");
  // "Home page, About us, Product catalogue": it is a site, but new or old, and whose?
  const pages = !said && kind === "site" && points.some((p) => p.field === "pages" && p.label === "confirmed" && !p.excluded);
  if (thing && pages) ranked.push({ cost: 200, q: { id: "q-project", field: "project", way: "text", text: lang === "hi" ? "Ye nayi website hai ya purani me badlaav, aur kiske liye hai?" : "Is this a new website or a change to an old one, and who is it for?" } });
  else if (thing) ranked.push({ cost: 200, q: { id: "q-project", field: "project", way: "project", because: thing.quotes.join("”, “") || undefined, text: said && thing!.why === TAKEN_BACK
    ? lang === "hi" ? `Aapne ${said} likha hai. To mujhe kya banana hai?` : `You wrote ${said}. So what should I make?`
    : said ? lang === "hi" ? `Aapne ${said} ${thing!.heard ? "kaha" : "likha"} hai. Website chahiye, app chahiye, ya kuch aur?` : `You ${thing!.heard ? "said" : "wrote"} ${said}. Should it be a website, an app or something else?`
    : lang === "hi" ? "Aapko kya banwana hai, aur kiske liye?" : "What do you need me to make, and who is it for?" } });
  // One phrase can be open under two decisions. Asking about it once is enough.
  return ranked.sort((a, b) => b.cost - a.cost).map((r) => r.q).filter((q, i, all) => all.findIndex((x) => x.text === q.text) === i);
}
export { LOGIN, PAY };
