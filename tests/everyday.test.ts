import { describe, expect, it } from "vitest";
import { review } from "@/lib/review";
import type { Kind, Proposal } from "@/lib/types";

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
  ["Build a website for our NGO. We have no money for maintenance. Volunteers will update it.", "site", ["✓ After launch: Volunteers will update it", "✗ Not needed: We have no money for maintenance"]],
  ["We need a job portal. Employers post jobs, candidates apply. Similar to Naukri but only for nurses.", "app", ["✓ Must do: Employers post jobs", "✓ Must do: candidates apply", "? Must do: Similar to Naukri", "✓ Audience: for nurses"]],
  ["Something like Airbnb but for farmhouses near Pune. Owners list, guests book.", "site", ["✓ Must do: Owners list", "✓ Must do: guests book", "? Look and feel: like Airbnb"], ["Project"]],
  ["Need social media management for my bakery, 12 posts a month. Budget 10k per month.", "other", ["✓ Project: social media management for my bakery", "✓ What to deliver: 12 posts", "✓ Budget: Budget 10k per month"], ["Deadline"]],
  ["I want to sell my online course. Need video hosting, quizzes, certificate. Maybe an app in phase 2.", "site", ["✓ Must do: quizzes", "✓ Must do: certificate", "? Must do: Maybe an app in phase 2"], ["Project", "Domain and hosting"]],
  ["Want a website with packages, a wedding gallery, enquiry form and Instagram. Pastel colours.", "site", ["✓ Must do: packages", "✓ Must do: a wedding gallery", "✓ Must do: enquiry form", "✓ Must do: Instagram", "✓ Look and feel: Pastel colours"]],
  ["Hi team, we want to go digital. Please make something nice for our restaurant so people can see the menu and maybe order. Thanks, Suresh", "site", ["✓ Must do: people can see the menu", "? Must do: maybe order", "? Look and feel: nice"], ["Project"]],
  ["Need a logo + visiting card + letterhead for my CA firm. Professional look. Within 4 days. Budget 3000.", "other", ["✓ Project: logo + visiting card + letterhead for my CA firm", "✓ Deadline: Within 4 days", "? Look and feel: Professional look", "✓ Budget: Budget 3000"]],
  ["Website for our housing society. Members can pay maintenance online, book the clubhouse and raise complaints. Committee will approve the design. Need by 1 April.", "site", ["✓ Must do: book the clubhouse", "✓ Must do: raise complaints", "✓ Deadline: Need by 1 April", "✓ Finish line: Committee will approve the design", "✓ Payments and logins: Members can pay maintenance online"], ["After launch"]],
  ["Build an AI chatbot for our college website that answers admission queries. Should support Hindi and English. Go live before June.", "app", ["✓ Project: AI chatbot for our college website", "✓ Must do: support Hindi and English", "✓ Deadline: Go live before June"]],
  ["We need a mobile game for kids aged 6-10. Simple graphics, no ads, works offline. Android first, iOS later.", "app", ["✓ Project: mobile game for kids aged 6-10", "✓ Must do: works offline", "✗ Not needed: no ads", "✓ Platform: Android", "? Platform: iOS later"]],
  ["Our current site is on Wix. Move it to WordPress, keep the same design, add a blog and make it faster.", "site", ["✓ Must do: add a blog", "? Finish line: faster", "✓ Look and feel: keep the same design", "? Platform: Wix", "✓ Platform: WordPress"]],
  ["Want an event registration page for our tech fest. QR code entry, payment via Razorpay, certificates by email. Deadline 20 Jan.", "site", ["✓ Project: event registration page for our tech fest", "✓ Must do: QR code entry", "✓ Must do: certificates by email", "✓ Payments and logins: payment via Razorpay", "✓ Deadline: Deadline 20 Jan"]],
  ["mujhe apni coaching ke liye app chahiye, live class aur test series ho, fees online le sake. budget abhi decide nahi hai", "app", ["✓ Must do: live class", "✓ Must do: test series ho", "✓ Payments and logins: fees online le sake", "? Budget: budget abhi decide nahi hai"]],
  ["Need a 10 slide pitch deck for investors. Content is in the attached doc. Due Thursday.", "other", ["✓ Project: pitch deck for investors", "✓ What to deliver: 10 slide", "? Deadline: Due Thursday"]],
  ["Create a booking website for my 5 room homestay in Coorg. Show rooms, rates, availability. No online payment, guests pay at check-in.", "site", ["✓ Project: booking website for my 5 room homestay in Coorg", "✓ Must do: rates", "✓ Payments and logins: guests pay at check-in", "✗ Not needed: No online payment"]],
  ["We're a startup building a habit tracking app. Need UI design only, no coding. Two rounds of changes.", "app", ["✓ Project: habit tracking app", "✓ Finish line: Two rounds of changes", "✗ Not needed: no coding"]],
  ["Site should have 5 pages. Actually make it 7 pages. Home, About, Services, Gallery, Team, Blog, Contact.", "site", ["✓ Pages: 7 pages", "✓ Pages: Home, About, Services, Gallery, Team, Blog, Contact"]],
  ["Looking for a photographer website. Black background. Client login to download photos. Launch date is flexible.", "site", ["✓ Project: photographer website", "? Deadline: Launch date is flexible", "✓ Payments and logins: Client login to download photos", "✓ Look and feel: Black background"]],
  ["Can you build a tool that reads our invoices and puts the data in Google Sheets? PDF format.", "app", ["✓ Project: tool", "✓ Must do: Can you build a tool that reads our invoices"]],
  ["I need a website with clear navigation, a custom layout and easy access to information.", "site", [], ["What it must do"]],
  // One line, everything between commas. The "around" is about the number, the "delivery" is not about the money.
  ["Need an e-commerce site for selling handmade jewellery, around 50 products, payment gateway, delivery across India, budget 40k, launch before Rakhi", "site",
    ["✓ Project: e-commerce site for selling handmade jewellery", "✓ Must do: around 50 products", "✓ Must do: delivery across India", "✓ Payments and logins: payment gateway", "✓ Budget: budget 40k", "? Deadline: launch before Rakhi"], ["Pages"]],
  ["Urgent! Wedding invitation website, 12 Feb wedding, photos gallery, RSVP form, Hindi and English", "site", ["✓ Must do: photos gallery", "✓ Must do: RSVP form", "✓ Must do: Hindi and English", "? Deadline: 12 Feb wedding"]],
  ["We need the site before the 12 Feb wedding.", "site", ["✓ Deadline: need the site before the 12 Feb"]],
  ["need food delivery app android ios both, restaurant panel, rider tracking, upi payment, 1 lakh budget", "app", ["✓ Must do: restaurant panel", "✓ Must do: rider tracking", "✓ Payments and logins: upi payment", "✓ Budget: 1 lakh budget"]],
  ["Hello, can you make a site like Amazon in 5000 rupees by tomorrow?", "site", ["✓ Budget: 5000 rupees", "? Deadline: by tomorrow", "? Look and feel: like Amazon"]],
  ["I need a website for my gym. Budget around 25k. Need it in 3 weeks budget can go up a bit.", "site", ["✓ Budget: Budget around 25k", "✓ Deadline: Need it in 3 weeks"]],
  ["Website with around 6 to 7 pages, around 10 March.", "site", ["? Pages: around 6 to 7 pages"]],
  ["Free delivery on orders above 500 rs, and a blog on our website.", "site", ["✓ Must do: a blog on our website"], ["Budget"]],
];

/** What Gemini really answered on the live site, 31 December. */
const LIVE: [string, [string, string, string?][], string[], string[]?][] = [
  ["Need an e-commerce site for selling handmade jewellery, around 50 products, payment gateway, delivery across India, budget 40k, launch before Rakhi",
    [["project", "e-commerce site for selling handmade jewellery"], ["pages", "around 50 products", "unsure"], ["functions", "around 50 products, payment gateway, delivery across India"], ["payments", "payment gateway"], ["budget", "budget 40k"], ["deadline", "launch before Rakhi"]],
    ["✓ Payments and logins: payment gateway", "✓ Budget: budget 40k", "? Deadline: launch before Rakhi"], ["Pages"]],
  // The same message on another day: this time the AI skipped the delivery. The keyword rules did not.
  ["Need an e-commerce site for selling handmade jewellery, around 50 products, payment gateway, delivery across India, budget 40k, launch before Rakhi",
    [["project", "e-commerce site for selling handmade jewellery"], ["pages", "around 50 products"], ["payments", "payment gateway"], ["budget", "budget 40k"], ["deadline", "launch before Rakhi"]],
    ["✓ Must do: around 50 products", "? Must do: delivery across India", "✓ Payments and logins: payment gateway"], ["Pages"]],
  ["Hotel booking website, 12 rooms, calendar, payment by card and UPI, admin panel to change prices, in English and Hindi, finish by end of January",
    [["project", "Hotel booking website"], ["pages", "12 rooms"], ["functions", "calendar"], ["functions", "admin panel to change prices"], ["content", "in English and Hindi"], ["payments", "payment by card and UPI"], ["deadline", "finish by end of January"]],
    ["✓ Must do: 12 rooms", "✓ Must do: in English and Hindi", "✓ Deadline: finish by end of January"], ["Pages", "Text and images"]],
  ["I run a clinic. Patients should book an appointment and get a reminder on WhatsApp. Doctors: 3. Not sure about online payment yet. Maybe Hindi version later.",
    [["project", "I run a clinic"], ["pages", "Maybe Hindi version later", "unsure"], ["functions", "Patients should book an appointment"], ["functions", "get a reminder on WhatsApp"], ["payments", "Not sure about online payment yet", "unsure"]],
    ["? Project: I run a clinic", "? Must do: Maybe Hindi version later", "? Payments and logins: Not sure about online payment yet"], ["Pages"]],
  // The project takes the whole sentence, so it is no function as well. And then the shop question is asked.
  ["I want a website to sell my mom's pickles. UPI payment only.", [["project", "website to sell my mom's pickles"], ["payments", "UPI payment only"]], ["✓ Project: website to sell my mom's pickles", "✓ Payments and logins: UPI payment only"], ["What it must do", "Pages"]],
  ["Need simple landing page for our startup, 1 page, waitlist form. We have the copy, design is up to you.", [["project", "landing page for our startup"], ["pages", "1 page"], ["functions", "waitlist form"], ["content", "We have the copy"], ["look", "design is up to you"]],
    ["✓ Page text: We have the copy", "? Look and feel: We have the copy, design is up to you"], ["Finish line", "Images"]],
  // A second language at the end of a list, which the AI skipped twice.
  ["Mere NGO ke liye website banani hai. Donation online chahiye, gallery bhi. Hindi aur English dono me. Budget 10-12 hazar.", [["project", "Mere NGO ke liye website banani hai"], ["payments", "Donation online chahiye"], ["functions", "gallery bhi"], ["budget", "10-12 hazar"]],
    ["✓ Payments and logins: Donation online chahiye", "✓ Must do: gallery bhi", "? Must do: Hindi aur English"], ["Pages"]],
  ["Website for a law firm: about, practice areas, team, contact. Partner approves everything. No stock photos please.", [["project", "Website for a law firm"], ["pages", "about, practice areas, team, contact"], ["done", "Partner approves everything"], ["content", "No stock photos please", "refuses"]],
    ["✓ Pages: about, practice areas, team, contact", "✓ Finish line: Partner approves everything", "✗ Not needed: No stock photos please"], ["Text and images"]],
  // An estimate of the money stays a question when the AI hears a doubt in it.
  ["Hi, I need a website for my gym. Budget around 25k.", [["project", "website for my gym"], ["budget", "Budget around 25k", "unsure"]], ["? Budget: Budget around 25k"]],
];

describe("first messages the live AI read", () => {
  it.each(LIVE)("%s", (text, said, want, missing = []) => {
    const proposals = said.map(([field, quote, stance]) => ({ field, quote, by: "ai", stance: stance ?? "wants" }) as Proposal), r = review(text, { proposals });
    const got = r.points.filter((p) => p.label !== "missing").map((p) => `${p.excluded ? "✗" : p.label === "confirmed" ? "✓" : "?"} ${p.title}: ${p.quotes.join(" ")}`);
    expect(got).toEqual(expect.arrayContaining(want));
    expect(r.points.filter((p) => p.label === "missing").map((p) => p.title)).toEqual(expect.arrayContaining(missing));
  });
});

describe("everyday requests, with the AI off", () => {
  it.each(CASES)("%s", (text, kind, want, missing = []) => {
    const r = review(text, null);
    const got = r.points.filter((p) => p.label !== "missing").map((p) => `${p.excluded ? "✗" : p.label === "confirmed" ? "✓" : "?"} ${p.title}: ${p.quotes.join(" ")}`);
    if (r.kind !== kind) throw new Error(`read as ${r.kind}`);
    expect(got).toEqual(expect.arrayContaining(want));
    expect(r.points.filter((p) => p.label === "missing" || (p.label === "unclear" && missing.includes(p.title))).map((p) => p.title)).toEqual(expect.arrayContaining(missing));
  });
});
