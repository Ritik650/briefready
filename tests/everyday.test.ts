import { describe, expect, it } from "vitest";
import { review } from "@/lib/review";
import type { Kind } from "@/lib/types";

/** Everyday requests, read with the AI off. ✓ confirmed, ? unclear, ✗ not needed. */
const CASES: [string, Kind, string[], string[]?][] = [
  ["Hey, need a website for my gym. Should look premium. Budget is flexible. Need it before new year.", "site", ["✓ Project: website for my gym", "? Deadline: Need it before new year", "? Look and feel: premium", "? Budget: Budget is flexible"]],
  ["Need an app for my tuition classes - attendance, fees, homework. Parents should get notifications. Keep cost low.", "app", ["✓ Project: app for my tuition classes", "✓ Must do: attendance", "✓ Must do: fees", "✓ Must do: homework", "✓ Must do: Parents should get notifications", "? Budget: Keep cost low"]],
  ["I want to revamp our company website. The current one is outdated. Make it pop!", "site", ["✓ Project: company website", "? Look and feel: pop"]],
  ["Build me an online store for handmade candles, like Etsy. Payment through UPI. 20 products to begin with.", "site", ["✓ Project: online store for handmade candles", "✓ Payments and logins: Payment through UPI", "? Look and feel: like Etsy"]],
  ["Create a dashboard for our sales team. It should be easy to use.", "app", ["✓ Project: dashboard for our sales team", "? Look and feel: easy to use"]],
  ["Looking for someone to make a wedding invitation video, 1-2 min, with our photos. Wedding is on 12 Feb.", "other", ["✓ Project: wedding invitation video", "✓ What to deliver: 1-2 min", "✓ Text and images: with our photos", "? Deadline: Wedding is on 12 Feb"]],
  ["Need a quotation for school website with admission form, notice board, gallery. Principal will approve.", "site", ["✓ Project: school website", "✓ Must do: notice board", "✓ Finish line: Principal will approve"]],
  ["Restaurant website w/ online table booking, menu in English and Hindi, Google reviews. Launch by 26 January.", "site", ["✓ Project: Restaurant website", "✓ Must do: online table booking", "✓ Must do: menu in English and Hindi", "✓ Must do: Google reviews", "✓ Deadline: Launch by 26 January"]],
  ["Make a mobile app for our NGO, donation option, volunteers can register. No budget fixed yet.", "app", ["✓ Must do: donation option", "✓ Payments and logins: volunteers can register", "? Budget: No budget fixed yet"]],
  ["We need a brochure, 8 pages, A5, print ready. Content will be shared by Monday.", "other", ["✓ Project: brochure", "✓ What to deliver: 8 pages", "✓ What to deliver: A5", "✓ Text and images: Content will be shared by Monday", "✓ Finish line: print ready"], ["Deadline"]],
  ["Can you redesign our logo? Keep the old colours. Need 3 options.", "other", ["✓ Project: logo", "✓ What to deliver: 3 options", "✓ Look and feel: Keep the old colours"]],
  ["Design a CRM like Zoho but simpler for our 12 member team.", "app", ["✓ Project: CRM", "? Must do: like Zoho", "✓ Audience: for our 12 member team"]],
  ["Want a blog website. Should load fast and rank on Google first page.", "site", ["? Must do: rank on Google first page", "? Finish line: fast"]],
  ["Our clinic needs an appointment system. Patients book, doctors approve. SMS reminders. No app needed.", "site", ["✓ Project: appointment system", "✓ Must do: Patients book", "✓ Must do: doctors approve", "✗ Not needed: No app needed"], ["Finish line"]],
  ["Make a website for my friend, she does mehendi. Simple one page. Photos I'll WhatsApp you.", "site", ["✓ Pages: one page", "✓ Images: Photos I'll WhatsApp you", "? Look and feel: Simple"], ["Page text"]],
  ["Can you make a site for our college fest? Registration, schedule, sponsors. Fest is on 14-16 March.", "site", ["✓ Must do: Registration", "✓ Must do: schedule", "✓ Must do: sponsors", "? Deadline: Fest is on 14-16 March"]],
  ["Need someone to build a food delivery app like Swiggy for my town. Customer app, delivery boy app and admin panel. Budget 2 lakhs.", "app", ["✓ Project: food delivery app", "? Must do: like Swiggy", "✓ Must do: admin panel", "✓ Budget: Budget 2 lakhs"]],
  ["Please design a poster for our blood donation camp on 5 Jan. A3 size. Logo attached.", "other", ["✓ What to deliver: A3", "? Deadline: design a poster for our blood donation camp on 5 Jan", "✓ Look and feel: Logo attached"]],
  ["make me a website for my photography business. dark theme. gallery and contact form. budget 15k. by march end", "site", ["✓ Must do: gallery", "✓ Must do: contact form", "✓ Deadline: by march end", "✓ Look and feel: dark theme", "✓ Budget: budget 15k"], ["Pages"]],
  ["Our school wants a parent portal. Attendance, marks, fee payment. Teachers upload marks, principal approves.", "app", ["✓ Must do: Attendance", "✓ Must do: marks", "✓ Must do: principal approves", "? Payments and logins: fee payment"], ["Finish line"]],
  ["Need a 2 minute explainer video for our app. Voice over in Hindi. Script is ready.", "other", ["✓ What to deliver: 2 minute explainer video", "✓ What to deliver: in Hindi", "✓ Text and images: Script is ready"]],
  ["I need a portfolio. Nothing fancy. Free hosting is fine.", "site", ["✓ Project: portfolio", "? Look and feel: Nothing fancy", "✓ Domain and hosting: Free hosting is fine"]],
  ["Build a website for our NGO. We have no money for maintenance. Volunteers will update it.", "site", ["✓ After launch: Volunteers will update it", "✗ Not needed: no money for maintenance"]],
  ["We need a job portal. Employers post jobs, candidates apply. Similar to Naukri but only for nurses.", "app", ["✓ Must do: Employers post jobs", "✓ Must do: candidates apply", "? Must do: Similar to Naukri", "✓ Audience: for nurses"]],
  ["Something like Airbnb but for farmhouses near Pune. Owners list, guests book.", "site", ["✓ Must do: Owners list", "✓ Must do: guests book", "? Look and feel: like Airbnb"], ["Project"]],
  ["Need social media management for my bakery, 12 posts a month. Budget 10k per month.", "other", ["✓ Project: social media management for my bakery", "✓ What to deliver: 12 posts", "✓ Budget: Budget 10k per month"], ["Deadline"]],
  ["I want to sell my online course. Need video hosting, quizzes, certificate. Maybe an app in phase 2.", "site", ["✓ Must do: quizzes", "✓ Must do: certificate", "? Must do: Maybe an app in phase 2"], ["Project", "Domain and hosting"]],
  ["Want a website with packages, a wedding gallery, enquiry form and Instagram. Pastel colours.", "site", ["✓ Must do: packages", "✓ Must do: a wedding gallery", "✓ Must do: enquiry form", "✓ Must do: Instagram", "✓ Look and feel: Pastel colours"]],
  ["I need a website with clear navigation, a custom layout and easy access to information.", "site", [], ["What it must do"]],
];

describe("everyday requests, with the AI off", () => {
  it.each(CASES)("%s", (text, kind, want, missing = []) => {
    const r = review(text, null);
    const got = r.points.filter((p) => p.label !== "missing").map((p) => `${p.excluded ? "✗" : p.label === "confirmed" ? "✓" : "?"} ${p.title}: ${p.quotes.join(" ")}`);
    expect(r.kind).toBe(kind);
    expect(got).toEqual(expect.arrayContaining(want));
    expect(r.points.filter((p) => p.label === "missing" || (p.label === "unclear" && missing.includes(p.title))).map((p) => p.title)).toEqual(expect.arrayContaining(missing));
  });
});
