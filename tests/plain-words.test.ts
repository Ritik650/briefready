import { describe, expect, it } from "vitest";
import { draftChecklist } from "@/lib/brief";
import { review } from "@/lib/review";
import type { Field, Kind, Proposal, Stance } from "@/lib/types";
import { find, quotes } from "./helpers";

/** Messages the way people type them, with the answer that Gemini gave on the live site. Every one of them went wrong once. */
const read = (text: string, kind: Kind, ...points: [Field, string, Stance?][]) =>
  review(text, { kind, proposals: points.map(([field, quote, stance = "wants"]): Proposal => ({ field, quote, stance, by: "ai" })) });
const list = (...x: Parameters<typeof read>) => draftChecklist(read(...x)).filter((i) => i.from === "client").map((i) => i.text);
const why = (r: ReturnType<typeof review>, field: Field) => find(r, field, "unclear").map((p) => p.why);

describe("a list that ends with a maybe", () => {
  const text = "I'd like a website with a gallery, about page, contact form, and maybe a blog.", ai = [["project", "a website"], ["pages", "gallery, about page, contact form, and maybe a blog"]] as [Field, string][];
  it("keeps the settled pages and asks about the last one alone", () => {
    const r = read(text, "site", ...ai);
    expect(quotes(r, "pages", "confirmed")).toEqual(["gallery, about page, contact form"]);
    expect(quotes(r, "pages", "unclear")).toEqual(["maybe a blog"]);
    expect(r.questions.find((q) => q.field === "pages")?.text).toBe("You wrote “maybe a blog”. Do you want this now, later, or not at all?");
    expect(list(text, "site", ...ai)).toEqual(["Gallery page", "About page", "Contact form"]);
  });
  it("leaves a doubt about the number open as a whole", () => {
    const r = read("Need a site with 5 pages, maybe 6.", "site", ["pages", "5 pages, maybe 6"]);
    expect(find(r, "pages", "confirmed")).toEqual([]);
    expect(quotes(r, "pages", "unclear").join(" ")).toContain("maybe 6");
  });
});

describe("a change of mind inside one message", () => {
  it("takes the blog back and keeps the news section", () => {
    const r = read("We want a blog. Actually no, not a blog, a news section. And a login for members only.", "site", ["project", "We want a blog"], ["project", "not a blog", "refuses"], ["functions", "a news section"], ["payments", "a login for members only"]);
    expect(why(r, "project")).toEqual(["Taken back later in the message"]);
    expect(quotes(r, "functions", "confirmed")).toContain("a news section");
    expect(r.points.filter((p) => p.excluded).flatMap((p) => p.quotes)).toEqual(["no, not a blog"]);
    expect(r.questions[0].text).toBe("You wrote “blog”, “no, not a blog”. So what should I make?");
  });
  it("lets the last words count after an “actually”", () => {
    const r = read("We need a site for our club. We need a login. Actually no login.", "site", ["project", "site for our club"], ["payments", "We need a login"]);
    expect(find(r, "payments", "confirmed").filter((p) => !p.excluded)).toEqual([]);
    const no = r.points.find((p) => p.excluded)!;
    expect([no.quotes[0], no.was]).toEqual(["no login", ["We need a login"]]);
  });
  it("lets a later wish count after an earlier no", () => {
    const r = read("A site for our club. No login needed. Actually, add a login for members.", "site", ["project", "site for our club"], ["payments", "No login needed", "refuses"], ["payments", "add a login for members"]);
    expect(r.points.filter((p) => p.excluded)).toEqual([]);
    expect(find(r, "payments", "confirmed")[0].was).toEqual(["No login needed"]);
  });
  it("asks which one is right when nothing says so", () => {
    const r = read("A site for our club. There must be a login for members. Our members are over 60. Please no login.", "site", ["project", "site for our club"], ["payments", "a login for members"], ["payments", "no login", "refuses"]);
    expect(why(r, "payments")).toEqual(["Two different answers in the message", "Two different answers in the message"]);
    expect(r.questions.find((q) => q.field === "payments")?.text).toContain("Which one is right?");
  });
  it("does not mix up two different things", () => {
    const r = read("No login for guests, but a login for staff. No online payment, cash on delivery only.", "site", ["payments", "No login for guests", "refuses"], ["payments", "a login for staff"], ["payments", "No online payment", "refuses"], ["payments", "cash on delivery only"]);
    expect(quotes(r, "payments", "confirmed")).toEqual(expect.arrayContaining(["a login for staff", "cash on delivery only"]));
    expect(r.points.filter((p) => p.excluded)).toHaveLength(2);
  });
});

describe("words in the right place", () => {
  it("a logo or a video says what to deliver", () => {
    const text = "We need 3 banners and 1 intro video for our YouTube channel.", r = read(text, "other", ["project", "3 banners and 1 intro video"]);
    expect(quotes(r, "pages", "confirmed")).toEqual(["3 banners", "1 intro video"]);
    expect(list(text, "other", ["project", "3 banners and 1 intro video"])).toEqual(["3 banners", "1 intro video"]);
    expect(list("Looking for a logo. We'd need it in PNG and SVG.", "other", ["project", "Looking for a logo"], ["done", "We'd need it in PNG and SVG"])).toEqual(["Logo", "In PNG and SVG"]);
  });
  it("work on Instagram is a job, and three months are not a deadline", () => {
    const text = "Need someone to run our Instagram for 3 months, 12 posts a month, reels included.", r = read(text, "other", ["project", "run our Instagram"], ["deadline", "for 3 months"], ["functions", "12 posts a month, reels included"]);
    expect(quotes(r, "project", "confirmed")).toEqual(["run our Instagram"]);
    expect(quotes(r, "pages", "confirmed")).toEqual(["12 posts a month, reels included"]);
    expect(why(r, "deadline")).toEqual(["Says how long it runs, not when it is due"]);
    expect(r.questions.find((q) => q.field === "deadline")?.text).toContain("On which date should it start?");
    expect(quotes(review(text, null), "project")).toEqual(["run our Instagram for 3 months"]);
  });
  it("how the freelancer is paid is not how customers pay", () => {
    for (const said of ["Payment on completion", "50% advance", "Half payment after completion", "can pay around 15-20k"]) {
      const r = read(`Need a website. ${said}.`, "site", ["project", "a website"], ["payments", said]);
      expect(find(r, "payments", "confirmed").concat(find(r, "payments", "unclear")), said).toEqual([]);
    }
    expect(find(read("Need a website. Payment will be by credit card.", "site", ["payments", "Payment will be by credit card"]), "payments", "confirmed")).toHaveLength(1);
    expect(quotes(review("Need a landing page. can pay around 15-20k", null), "budget")).toEqual(["15-20k"]);
  });
  it("redesigning one page leaves the logo and the other pages alone", () => {
    const text = "Please redesign our homepage only. Keep the colours and the logo. Don't touch the other pages.";
    for (const r of [read(text, "site", ["pages", "redesign our homepage only"], ["look", "Keep the colours and the logo"], ["pages", "Don't touch the other pages", "refuses"]), review(text, null)]) {
      expect([r.kind, ...quotes(r, "project")]).toEqual(["site", "redesign our homepage"]);
      expect(quotes(r, "look", "confirmed")).toEqual(["Keep the colours and the logo"]);
      expect(r.points.filter((p) => p.excluded).flatMap((p) => p.quotes)).toEqual(["Don't touch the other pages"]);
    }
  });
  it.each<[string, string, Kind, [Field, string, Stance?], Field, string, string]>([
    ["an address is a domain", "I want a chatbot. Site is www.example.in.", "site", ["hosting", "www.example.in"], "hosting", "confirmed", "www.example.in"],
    ["offline is something it does", "Build an inventory system. It should run offline.", "app", ["platform", "run offline"], "functions", "confirmed", "run offline"],
    ["uploading is something people do", "ek app banwana h. photos upload ho.", "app", ["content", "photos upload ho"], "functions", "confirmed", "photos upload ho"],
    ["the client uploads their own photos", "A site for my shop. I will upload the photos.", "site", ["content", "I will upload the photos"], "content", "confirmed", "I will upload the photos"],
    ["a platform that stays", "Redo our site. It currently runs on WordPress and we want to keep it.", "site", ["platform", "runs on WordPress"], "platform", "confirmed", "It currently runs on WordPress and we want to keep it"],
    ["a platform that may go", "Redo our site. It currently runs on WordPress.", "site", ["platform", "runs on WordPress"], "platform", "unclear", "runs on WordPress"],
    ["the whole wish stays in one piece", "Make my website better. It looks old.", "site", ["project", "Make my website better"], "project", "confirmed", "Make my website better"],
    ["half a sentence gets its other half", "Also an offers page that I can change myself.", "site", ["functions", "that I can change myself"], "functions", "confirmed", "an offers page that I can change myself"],
    ["the second half of a list", "Need someone to finish the login and the dashboard.", "app", ["functions", "finish the dashboard"], "functions", "confirmed", "the dashboard"],
    ["not fancy is no wish for fancy", "It doesn't have to be fancy.", "site", ["look", "It doesn't have to be fancy"], "look", "unclear", "It doesn't have to be fancy"],
  ])("%s", (_, text, kind, ai, field, label, quote) => expect(find(read(text, kind, ai), field).filter((p) => p.label !== "missing").map((p) => [p.label, p.quotes.join()])).toEqual([[label, quote]]));
  it.each<[string, string, Field, string]>([
    ["I'd like to see the first draft next week.", "next week", "deadline", "The day of a first look, not the day it must be finished"],
    ["Launch by Q2.", "Launch by Q2", "deadline", "A quarter of the year, not a date"],
    ["We don't have much money.", "We don't have much money", "budget", "No figure given"],
  ])("“%s” says why it is open", (text, quote, field, reason) => expect(why(read(`A website for my shop. ${text}`, "site", [field, quote]), field)).toEqual([reason]));
  it("never makes up the rest of a list", () => {
    for (const [text, quote] of [["Add a login and maybe a dashboard.", "add a dashboard"], ["Add a login but no dashboard.", "add a dashboard"], ["We have a login. The dashboard is old.", "have a dashboard"]]) expect(find(read(text, "app", ["functions", quote]), "functions", "confirmed").filter((p) => !p.excluded), text).toEqual([]);
  });
});

describe("one line for one thing", () => {
  it("lists a donation page once, with the longer words", () => {
    const text = "Our NGO needs a site. We need a donation page with Razorpay, an events page and a way for volunteers to sign up.";
    expect(list(text, "site", ["pages", "donation page"], ["pages", "events page"], ["functions", "donation page"], ["payments", "donation page with Razorpay"], ["functions", "way for volunteers to sign up"])).toEqual(["Donation page with Razorpay", "Events page", "Way for volunteers to sign up"]);
  });
  it("lists the pages by name when the number stands next to them", () => {
    expect(draftChecklist(review("Can we do a 5 page site? Home, about, services, testimonials, contact.", null)).filter((i) => i.from === "client").map((i) => i.text)).toEqual(["Home page", "About page", "Services page", "Testimonials page", "Contact page"]);
  });
  it("shows a vague word once", () => {
    const r = read("need website. modern. clean. like apple.", "site", ["look", "modern"], ["look", "clean"], ["look", "like apple"]);
    expect(find(r, "look").map((p) => p.quotes.join("+"))).toEqual(["modern+clean", "like apple"]);
  });
});

describe("thirty more messages", () => {
  const no = (r: ReturnType<typeof review>) => r.points.filter((p) => p.excluded).flatMap((p) => p.quotes);
  const asks = (r: ReturnType<typeof review>) => r.questions.slice(0, 5).map((q) => q.text);

  it("asks repair questions about a repair", () => {
    const text = "Our website is slow and crashes. Please fix it. It's on WordPress.", r = read(text, "site", ["project", "Our website is slow and crashes"], ["platform", "It's on WordPress"]);
    expect(quotes(r, "project", "confirmed")).toEqual(["Our website is slow and crashes. Please fix it"]);
    expect(asks(r).slice(0, 4)).toEqual(["On which pages or screens does this happen?", "What exactly goes wrong, and what should happen instead?", "On which date must it be fixed?", "How will we both see that it is fixed?"]);
    const bug = read("URGENT!!! need someone to fix checkout bug in my store today", "site", ["project", "fix checkout bug in my store"], ["deadline", "today"]);
    expect([find(bug, "project", "confirmed").length, find(bug, "payments", "unclear").length]).toEqual([1, 0]);
    expect(list("URGENT!!! need someone to fix checkout bug in my store today", "site", ["project", "fix checkout bug in my store"])).toEqual(["Fix checkout bug in my store today"]);
    expect(quotes(review(text, null), "project")).toEqual(["Our website is slow and crashes. Please fix it"]);
    // A new site gets the usual questions.
    expect(asks(read("A website for my shop.", "site", ["project", "website for my shop"]))[0]).toContain("Which pages do you need?");
  });
  it("keeps a sum that was corrected", () => {
    const r = read("Budget is 20k. Sorry, I meant 30k. The site needs 4 pages: Home, Work, Prices, Contact.", "site", ["budget", "Budget is 20k", "refuses"], ["budget", "I meant 30k"], ["pages", "The site needs 4 pages: Home, Work, Prices, Contact"]);
    expect(find(r, "budget").map((p) => [p.label, p.quotes.join(), p.was?.join()])).toEqual([["confirmed", "I meant 30k", "Budget is 20k"]]);
  });
  it("lets users log in after all", () => {
    const text = "We want to launch fast. No login needed. Actually, users should be able to log in to save their favourites.";
    const r = read(text, "site", ["deadline", "fast"], ["payments", "No login needed", "refuses"], ["payments", "users should be able to log in to save their favourites"]);
    expect(no(r)).toEqual([]);
    expect(find(r, "payments", "confirmed")[0].was).toEqual(["No login needed"]);
    expect([quotes(r, "deadline", "unclear"), find(r, "done", "unclear")]).toEqual([["We want to launch fast"], []]);
  });
  it("does not take our CRM or a banner for the job", () => {
    expect(find(review("Property listing with filters. Leads should go to our CRM.", null), "project", "confirmed")).toEqual([]);
    const r = read("We need the following:\n- Home page with video banner\n- About us\n- Enquiry form", "site", ["pages", "Home page with video banner"], ["functions", "Home page with video banner"], ["pages", "About us"], ["functions", "Enquiry form"]);
    expect(find(r, "project").map((p) => p.label)).toEqual(["missing"]);
    expect(asks(r)[0]).toBe("Is this a new website or a change to an old one, and who is it for?");
    expect(draftChecklist(r).filter((i) => i.from === "client").map((i) => i.text)).toEqual(["Home page with video banner", "About us page", "Enquiry form"]);
  });
  it("does not count twenty paintings as twenty pages", () => {
    const r = read("I want to sell my paintings online. Not too many, maybe 20. People should pay by card.", "site", ["project", "sell my paintings online"], ["pages", "maybe 20", "unsure"], ["payments", "pay by card"]);
    expect(find(r, "pages").map((p) => p.label)).toEqual(["missing"]);
    expect(r.rejected.map((x) => x.why)).toContain("A number, but not a number of pages");
    expect(find(read("Site for my shop, maybe 20 pages.", "site", ["pages", "maybe 20 pages"]), "pages", "unclear")).toHaveLength(1);
  });
  it("knows when the client does not know", () => {
    const r = read("I'm not sure what I need. People keep asking if we have a website. We sell furniture.", "site", ["project", "website"]);
    expect(find(r, "project").map((p) => [p.label, p.quotes[0]])).toEqual([["unclear", "I'm not sure what I need"]]);
  });
  it("sees a site that is there already and stays as it is", () => {
    const r = read("I already have a website but I want to add a blog and a newsletter. Don't change the design.", "site", ["project", "I already have a website"], ["functions", "add a blog"], ["functions", "a newsletter"], ["look", "Don't change the design", "refuses"]);
    expect(quotes(r, "project", "confirmed")).toEqual(["I already have a website but I want to add a blog and a newsletter"]);
    expect(no(r)).toEqual(["Don't change the design"]);
  });
  it("names the pages behind “3 pages only”", () => {
    const text = "Can you do it for 8000? 3 pages only. Home, Services, Contact. I will write text. You find images.", r = read(text, "site", ["budget", "Can you do it for 8000?", "unsure"], ["pages", "3 pages only. Home, Services, Contact."], ["content", "I will write text."], ["content", "You find images."]);
    expect(find(r, "pages").map((p) => p.title)).toEqual(["Pages"]);
    expect(find(r, "content").map((p) => [p.label, p.title])).toEqual([["confirmed", "Page text"], ["confirmed", "Images"]]);
    expect(quotes(r, "budget", "confirmed")).toEqual(["Can you do it for 8000"]);
  });
  it("finds the parts that the AI left out behind “like zomato”", () => {
    const r = read("Can u make a website like zomato for my area with rider app and restaurant panel in 15k?", "site", ["project", "a website like zomato for my area with rider app and restaurant panel"], ["budget", "15k"]);
    expect(quotes(r, "functions", "unclear")).toEqual(["rider app", "restaurant panel"]);
  });
  it("does not read a reminder as a deadline, or a cheap phone as a low budget", () => {
    expect(find(review("Build a booking system for my salon. Send a reminder one day before.", null), "deadline").map((p) => p.label)).toEqual(["missing"]);
    expect(find(review("A site for farmers. They will use it on cheap phones.", null), "budget").map((p) => p.label)).toEqual(["missing"]);
  });
  it.each<[string, string, Kind, [Field, string, Stance?], Field, string, string]>([
    ["colours alone", "A portfolio site. Black and white, big photos.", "site", ["look", "Black and white"], "look", "confirmed", "Black and white"],
    ["only the client", "An invoice generator. Only I will use it.", "app", ["audience", "Only I will use it"], "audience", "confirmed", "Only I will use it"],
    ["a laptop", "An invoice generator. Windows laptop.", "app", ["platform", "Windows laptop"], "platform", "confirmed", "Windows laptop"],
    ["tablets", "A dashboard for our trucks. Must work on tablets.", "app", ["platform", "Must work on tablets"], "functions", "confirmed", "Must work on tablets"],
    ["two sides", "Design a visiting card, two-sided card.", "other", ["pages", "two-sided card"], "pages", "confirmed", "two-sided card"],
    ["a store by its platform", "Do you do Shopify? I need my store set up.", "site", ["project", "my store set up"], "project", "confirmed", "my store set up"],
    ["who is bad at writing", "A site for our homestay. We're bad at writing.", "site", ["content", "We're bad at writing"], "content", "unclear", "We're bad at writing"],
  ])("%s", (_, text, kind, ai, field, label, quote) => expect(find(read(text, kind, ai), field).filter((p) => p.label !== "missing").map((p) => [p.label, p.quotes.join()])).toEqual([[label, quote]]));
  it("keeps the 5 in “by March 5.” and the list in “1. Login 2. Cart”", () => {
    expect(quotes(review("Need a website for my shop by March 5. Thanks a lot.", null), "deadline")).toEqual(["by March 5"]);
    expect(quotes(review("Need a website with: 1. Online booking 2. Photo gallery 3. Contact form", null), "functions")).toEqual(["Online booking", "Photo gallery", "Contact form"]);
  });
});

describe("and thirty more", () => {
  const no = (r: ReturnType<typeof review>) => r.points.filter((p) => p.excluded).flatMap((p) => p.quotes);

  it("“without internet” is a wish, and no refusal", () => {
    for (const r of [read("online quiz app for my students. should work without internet also.", "app", ["project", "online quiz app for my students"], ["functions", "work without internet also"]), review("online quiz app for my students. should work without internet also.", null)]) {
      expect(no(r)).toEqual([]);
      expect(quotes(r, "functions", "confirmed").join()).toContain("work without internet");
    }
  });
  it("“we have no content” stays in one piece", () => {
    const r = read("The website needs 6 pages. We have no content. You may use AI for writing but not for images.", "site", ["pages", "6 pages"], ["content", "We have no content"], ["content", "You may use AI for writing"], ["content", "not for images", "refuses"]);
    expect(find(r, "content", "unclear").map((p) => [p.quotes.join(), p.why])).toEqual([["We have no content", "The client does not have this yet"]]);
    expect(no(r)).toEqual(["You may use AI for writing but not for images"]);
  });
  it("a list of small jobs is read job by job, and a page to remove is no page to build", () => {
    const text = "Fix the header, make the logo bigger, change the phone number and remove the old team page.";
    expect(quotes(review(text, null), "functions")).toEqual(["Fix the header", "make the logo bigger", "change the phone number"]);
    const r = read(text, "site", ["pages", "remove the old team page"]);
    expect(quotes(r, "functions", "unclear")).toEqual(["Fix the header", "make the logo bigger", "change the phone number"]);
    expect(draftChecklist(r).filter((i) => i.from === "client").map((i) => i.text)).toEqual(["Remove the old team page"]);
  });
  it("the day they send the text is not the deadline", () => {
    const r = read("Need a brochure for our hospital. Content is with our doctor, he will send it in 3 days. We need it printed before the camp on 2 February.", "other", ["project", "brochure for our hospital"], ["content", "Content is with our doctor"], ["deadline", "he will send it in 3 days"], ["deadline", "printed before the camp on 2 February"]);
    expect(find(r, "deadline").map((p) => [p.label, p.quotes.join()])).toEqual([["unclear", "he will send it in 3 days"], ["confirmed", "printed before the camp on 2 February"]]);
    expect(quotes(r, "content", "confirmed")).toEqual(["Content is with our doctor"]);
  });
  it("a list of what is on the page asks who sends it, once", () => {
    const r = read("Simple one-page site: my name, what I do, 3 photos, email. No forms.", "site", ["project", "Simple one-page site"], ["pages", "one-page site"], ["content", "my name"], ["content", "what I do"], ["content", "3 photos"], ["functions", "email"], ["functions", "No forms", "refuses"]);
    expect(quotes(r, "functions", "confirmed").filter((q) => q !== "No forms")).toEqual(["my name", "what I do", "3 photos", "email"]);
    expect(find(r, "content").map((p) => p.label)).toEqual(["missing"]);
  });
  it("a list in one quote becomes a list to tick off, and a filter stays one thing", () => {
    expect(list("Landing page needed. Headline, 3 benefits, video, email signup.", "site", ["pages", "Landing page"], ["functions", "Headline, 3 benefits, video, email signup"])).toEqual(["Landing page", "Headline", "3 benefits", "Video", "Email signup"]);
    expect(list("A shop for sarees. Filter by colour, fabric, size and price.", "site", ["functions", "Filter by colour, fabric, size and price"])).toEqual(["Filter by colour, fabric, size and price"]);
  });
  it("a new part for an app that is there asks nothing about its pages first", () => {
    const text = "Can you add Google login and dark mode to our existing React app? Nothing else should change.", r = read(text, "app", ["project", "our existing React app"], ["platform", "React"], ["payments", "Google login"], ["look", "dark mode"]);
    expect([find(r, "platform", "confirmed").length, find(r, "functions", "missing").length]).toEqual([1, 0]);
    expect(r.questions[0].field).toBe("deadline");
    expect(no(review(text, null))).toEqual(["Nothing else should change"]);
  });
  it("does not know what they need when they do not know it", () => {
    const text = "I'm opening a yoga studio and need some kind of online presence, don't know if website or Instagram is better.";
    expect(find(read(text, "site", ["project", "don't know if website or Instagram is better", "unsure"]), "project").map((p) => p.label)).toEqual(["unclear"]);
    expect(find(read(text, "site", ["project", "don't know if website or Instagram is better"]), "project").map((p) => p.label)).toEqual(["unclear"]);
  });
  it("adds up two parts of the money", () => {
    const text = "E-commerce for sarees. We pay 40k now and 20k after launch.", of = (value: string) => find(review(text, { kind: "site", proposals: [{ field: "budget", quote: "We pay 40k now and 20k after launch", value, by: "ai" }] }), "budget")[0].label;
    expect([of("Total budget of 60k"), of("Total budget of 80k")]).toEqual(["confirmed", "unclear"]);
  });
  it("keeps “Mrs. D'Souza” and “Rs. 25,000” in one piece", () => {
    expect(quotes(read("Our school wants a website. The principal, Mrs. D'Souza, decides.", "site", ["done", "The principal, Mrs. D'Souza, decides"]), "done", "confirmed")).toEqual(["The principal, Mrs. D'Souza, decides"]);
    expect(quotes(review("A website for my shop. Budget is Rs. 25,000 only.", null), "budget").join()).toContain("25,000");
  });
  it.each<[string, string, Kind, [Field, string, Stance?], Field, string, string]>([
    ["the day of a fest", "Event page for our college fest, 14-16 March.", "site", ["deadline", "14-16 March"], "deadline", "unclear", "Event page for our college fest, 14-16 March"],
    ["who pays whom", "A booking site for my taxi service. Customers pay the driver.", "site", ["payments", "Customers pay the driver"], "payments", "confirmed", "Customers pay the driver"],
    ["a colour after a colon", "Landing page. Colours: teal and white.", "site", ["look", "Colours: teal and white"], "look", "confirmed", "Colours: teal and white"],
    ["a style with a name", "Make a game. Cartoon style.", "app", ["look", "Cartoon style"], "look", "confirmed", "Cartoon style"],
    ["a browser", "Make a game. Should run in browser.", "app", ["platform", "Should run in browser"], "platform", "confirmed", "Should run in browser"],
    ["two words for who sends it", "Our school wants a website. Text: me.", "site", ["content", "Text: me"], "content", "confirmed", "Text: me"],
    ["nobody named", "Our school wants a website. Text: later.", "site", ["content", "Text: later"], "content", "unclear", "Text: later"],
    ["another language later", "Site for my shop, maybe Bengali later.", "site", ["pages", "maybe Bengali later"], "functions", "unclear", "maybe Bengali later"],
    ["what a text must be like", "Write 10 blog posts. SEO friendly.", "other", ["functions", "SEO friendly"], "pages", "confirmed", "SEO friendly"],
    ["the whole wish", "Our school wants a website.", "site", ["project", "Our school wants a website"], "project", "confirmed", "Our school wants a website"],
    ["Spanish", "Necesito una página web para mi restaurante.", "site", ["project", "página web para mi restaurante"], "project", "confirmed", "página web para mi restaurante"],
  ])("%s", (_, text, kind, ai, field, label, quote) => expect(find(read(text, kind, ai), field).filter((p) => p.label !== "missing" && !(field === "pages" && p.quotes[0] === "10 blog posts")).map((p) => [p.label, p.quotes.join()])).toEqual([[label, quote]]));
  it("does not make a page of full-screen photos, or readers of trained staff", () => {
    expect(find(review("Website for a photographer. Full-screen photos, contact form.", null), "pages").map((p) => p.label)).toEqual(["missing"]);
    expect(quotes(review("A hospital management system. Training for staff required.", null), "audience")).toEqual([]);
  });
});
