import fs from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const tab = (page: Page, name: string) => page.getByRole("tab", { name });
const example = async (page: Page, name: string) => { await page.goto("/"); await page.getByRole("button", { name, exact: true }).click(); await expect(tab(page, "Review")).toBeVisible(); };
const another = async (page: Page, name: string) => { await page.getByRole("button", { name: "New message" }).click(); await page.getByRole("button", { name, exact: true }).click(); await expect(tab(page, "Review")).toBeVisible(); };
const agree = async (page: Page) => { await tab(page, "Draft brief").click(); await page.getByRole("button", { name: "The client said yes" }).click(); };
const later = async (page: Page, text: string) => { await page.getByRole("button", { name: "Check a later message" }).click(); await page.getByLabel("Client’s later message").fill(text); await page.getByRole("button", { name: "Check the message" }).click(); return page.getByRole("region", { name: "Later message" }); };

const makeLink = async (page: Page, button: string) => {
  await page.getByRole("button", { name: button }).click();
  await page.getByLabel("Your name").fill("Rahul");
  const url = (await page.getByRole("link", { name: "See what they see" }).getAttribute("href"))!;
  await page.getByRole("button", { name: "Close" }).click();
  return url;
};

test("shows how a message compares with 250 real ones", async ({ page }) => {
  await example(page, "One line");
  const box = page.getByRole("region", { name: "Compared with 250 real requests" });
  await expect(box).toContainText("None of the 5 points we count is settled here. 51 of 250 real requests start the same way.");
  await expect(box).toContainText("84% give no clear date");
  await another(page, "Cafe logo"); // we counted sites and apps only
  await expect(box).toHaveCount(0);
});

test("settles “I told you already” with the client's own words", async ({ page }) => {
  await example(page, "WhatsApp chat in Hinglish");
  await agree(page);
  const box = await later(page, "Maine pehle hi bola tha ki online payment chahiye");
  await expect(box).toContainText("They say you already talked about this");
  await expect(box).toContainText("You asked them about this, and they answered.");
  await expect(box).toContainText("“Customers online payment karenge?”");
  await expect(box).toContainText("They answered: “abhi nahi, shayad baad me. WhatsApp pe order aa jaye bas”");
  await expect(box).toContainText("You, 10:06 am, 28/12/2026");
  await expect(box.getByLabel("Your answer to the client")).toHaveValue(/Aapka jawab tha: “abhi nahi, shayad baad me/);
  await box.getByRole("button", { name: "Show it" }).click();
  await expect(page.getByRole("region", { name: "Client’s message" }).locator("[data-on]")).toHaveText("Customers online payment karenge");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  // The client can be right as well.
  await box.getByRole("button", { name: "Leave the brief as it is" }).click();
  await expect(await later(page, "Aapne kaha tha live 25 January")).toContainText("They are right. It is in the agreed brief.");
});

test("works out the price and the new date from days of work", async ({ page }) => {
  await example(page, "WhatsApp chat in Hinglish");
  await agree(page);
  const box = await later(page, "Blog bhi chahiye");
  await box.getByRole("button", { name: "Send a price for it" }).click();
  await page.getByLabel("Extra days of work").fill("2");
  await page.getByLabel("Your price for one day").fill("₹4,000");
  await expect(page.getByLabel("Price for the extra work")).toHaveValue("₹8,000 more (2 days)");
  await expect(page.getByLabel("New date")).toHaveValue(/^20\d\d-01-27$/);
  const url = (await page.getByRole("link", { name: "See what they see" }).getAttribute("href"))!;
  await page.goto(url);
  await expect(page.getByText("₹8,000 more (2 days)")).toBeVisible();
  await expect(page.locator("main")).not.toContainText("₹4,000"); // the day price stays with the freelancer
});

test("keeps several briefs, and opens the one an answer belongs to", async ({ page, context }) => {
  await example(page, "Bakery website");
  await tab(page, "Draft brief").click();
  await page.getByRole("tabpanel").getByLabel("Project", { exact: true }).fill("Sweet Oven website");
  await tab(page, "Review").click();
  const link = await makeLink(page, "Send as a link");
  await another(page, "Cafe logo");
  await page.getByRole("button", { name: "New message" }).click();
  await expect(page.getByRole("heading", { name: "Your 2 briefs" })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  // Back to the first one, with everything that was typed.
  await page.getByRole("button", { name: /^Sweet Oven website/ }).click();
  await tab(page, "Draft brief").click();
  await expect(page.getByRole("tabpanel").getByLabel("Project", { exact: true })).toHaveValue("Sweet Oven website");
  // The logo is open again when the bakery's answers arrive.
  await page.getByRole("button", { name: "New message" }).click();
  await page.getByRole("button", { name: /logo for my cafe/ }).first().click();
  const phone = await context.newPage();
  await phone.goto(link);
  await phone.getByText("I will write it", { exact: true }).click();
  const back = (await phone.getByRole("link", { name: "Put these answers in my brief" }).getAttribute("href"))!;
  await page.goto(back);
  await expect(page.getByRole("region", { name: "What the reply changed" })).toContainText("I will write it");
  await expect(page.getByRole("region", { name: "Client’s message" })).toContainText("bakery in Pune");
  // Deleting one asks first and leaves the other alone.
  await page.getByRole("button", { name: "New message" }).click();
  await page.getByRole("button", { name: /^Delete .*logo for my cafe/ }).click();
  await page.getByRole("button", { name: /^Yes, delete/ }).click();
  await expect(page.getByRole("heading", { name: "Your last brief" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("region", { name: "Client’s message" })).toContainText("bakery in Pune");
});

test("saves a project as one file that works without the app, and opens it on another device", async ({ page, browser, contextOptions }, info) => {
  await example(page, "WhatsApp chat in Hinglish");
  await agree(page);
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save as one file" }).click()]), path = info.outputPath("project.html");
  expect(file.suggestedFilename()).toBe("BriefReady Priya Boutique website.html");
  await file.saveAs(path);
  const other = await browser.newContext({ ...contextOptions, offline: true }), reader = await other.newPage();
  await reader.goto(`file://${path}`);
  await expect(reader.getByRole("heading", { level: 1 })).toHaveText("Priya Boutique: website");
  await expect(reader.locator("table").first()).toContainText("“photos main bhej dungi”");
  await expect(reader.locator("table").first()).toContainText("10:12 am, 28/12/2026");
  await expect(reader.locator("table").last()).toContainText("The client said yes to the brief");
  await other.setOffline(false);
  const device = await other.newPage();
  await device.goto(new URL("/", page.url()).href);
  await device.getByLabel("Add a voice note, a picture, or a chat, Word or PDF file").setInputFiles(path);
  await expect(device.getByRole("button", { name: "Check a later message" })).toBeVisible(); // it is still agreed
  await expect(device.getByRole("region", { name: "Client’s message" })).toContainText("photos main bhej dungi");
  // One changed word, and it is refused.
  const changed = info.outputPath("changed.html");
  fs.writeFileSync(changed, fs.readFileSync(path, "utf8").replace('"text":"[10:02 am', '"text":"[11:02 am'));
  await device.getByRole("button", { name: "New message" }).click();
  await device.getByLabel("Add a voice note, a picture, or a chat, Word or PDF file").setInputFiles(changed);
  await expect(device.getByText("This project file was changed after it was saved")).toBeVisible();
  await other.close();
});

test("answers appear by themselves, locked on the way", async ({ page, browser, contextOptions }) => {
  const theirs = await browser.newContext(contextOptions), phone = await theirs.newPage(), sent: { box: string; data: string }[] = [];
  phone.on("request", (r) => { if (r.url().includes("/api/letter")) sent.push(r.postDataJSON()); });
  await example(page, "Bakery website");
  const link = await makeLink(page, "Send as a link");
  await phone.goto(link);
  await phone.getByText("I will write it", { exact: true }).click();
  await phone.getByText("Elegant, with classic letters", { exact: true }).click(); // "modern" becomes a picture they pointed at
  expect((await new AxeBuilder({ page: phone }).analyze()).violations).toEqual([]);
  await phone.getByLabel("Anything else?").fill("My husband is Suresh");
  expect(sent).toEqual([]); // nothing leaves before send
  await phone.evaluate(() => document.querySelectorAll("a[target=_blank]").forEach((a) => a.addEventListener("click", (e) => e.preventDefault()))); // WhatsApp itself is not opened here
  await phone.getByRole("link", { name: "Send my answers" }).click();
  await expect(phone.getByRole("status").first()).toContainText("Sent. Rahul has your answers now.");
  expect(sent).toHaveLength(1); expect(sent[0].data).toMatch(/^[\w-]+$/); expect(Buffer.from(sent[0].data, "base64url").toString("latin1")).not.toContain("Suresh"); expect(link).not.toContain(sent[0].box);
  // The freelancer did nothing, and it is there. Nothing changes before they open it.
  await expect(page.getByText("Your client answered 2 of 5 questions.")).toBeVisible();
  await expect(page).toHaveTitle(/^\(1\) /);
  await expect(page.getByRole("region", { name: "What the reply changed" })).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("button", { name: "Show it in the brief" }).click();
  await expect(page.getByRole("region", { name: "What the reply changed" })).toContainText("I will write it");
  await expect(page.getByRole("region", { name: "What the reply changed" })).toContainText("Look and feel: “Elegant, with classic letters”Before: “modern”");
  await expect(page.getByRole("region", { name: "Client’s message" })).toContainText("My husband is Suresh");
  await page.reload(); // it was picked up, so it does not come twice
  await page.waitForTimeout(500);
  await expect(page.getByText("Your client answered")).toHaveCount(0);

  // The yes to the brief takes the same way, with the same check code.
  await tab(page, "Draft brief").click();
  await phone.goto(await makeLink(page, "Ask for their yes"));
  await phone.getByLabel("Your name").fill("Priya");
  await phone.evaluate(() => document.querySelectorAll("a[target=_blank]").forEach((a) => a.addEventListener("click", (e) => e.preventDefault())));
  await phone.getByRole("link", { name: "Yes, this is right" }).click();
  await expect(page.getByText("Priya said yes to your brief.")).toBeVisible();
  await page.getByRole("button", { name: "Show it in the brief" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("Check code");
  await page.getByText("What happened so far").click();
  await expect(page.locator("details", { hasText: "What happened so far" }).getByRole("listitem")).toHaveText([/Priya said yes to the brief, check code/, /The brief put in a link for their yes/, /Their answers from the link: 2 settled/, /5 questions put in a link for them/, /Their first message/]);
  await theirs.close();
});

test("when the letter box does not answer, WhatsApp is still there", async ({ page, browser, contextOptions }) => {
  const theirs = await browser.newContext(contextOptions), phone = await theirs.newPage();
  await theirs.route("**/api/letter**", (r) => r.fulfill({ status: 503, body: "{}" }));
  await example(page, "Bakery website");
  await phone.goto(await makeLink(page, "Send as a link"));
  await phone.getByText("I will write it", { exact: true }).click();
  await phone.evaluate(() => document.querySelectorAll("a[target=_blank]").forEach((a) => a.addEventListener("click", (e) => e.preventDefault())));
  await phone.getByRole("link", { name: "Send my answers" }).click();
  await expect(phone.getByRole("status").first()).toContainText("Now press send in WhatsApp.");
  expect(decodeURIComponent((await phone.getByRole("link", { name: "Send my answers" }).getAttribute("href"))!)).toContain("I will write it");
  // And whoever wants only WhatsApp switches it off.
  await page.getByRole("button", { name: "Send as a link" }).click();
  await page.getByLabel(/Let the answer appear here by itself/).uncheck();
  await phone.goto((await page.getByRole("link", { name: "See what they see" }).getAttribute("href"))!);
  await expect(phone.getByRole("link", { name: "Send on WhatsApp" })).toBeVisible();
  await expect(phone.getByText("locked on this phone")).toHaveCount(0);
  await theirs.close();
});

test("goes the whole way with both sides on one screen", async ({ page, isMobile }, info) => {
  test.skip(isMobile || info.project.name === "phone", "there is no room for a second screen on a phone");
  const asked: string[] = []; page.on("request", (r) => asked.push(r.url()));
  await page.goto("/");
  await page.getByRole("button", { name: "See the whole way in a minute" }).click();
  const phone = page.frameLocator("iframe[title='What your client sees']"), side = page.getByRole("region", { name: "Original message" }), panel = page.getByRole("tabpanel");
  // 1. The client taps the answers. They stand in the brief at once.
  await expect(side).toContainText("Step 1 of 5.");
  await phone.getByText("I will write it", { exact: true }).click();
  await phone.getByText("Dark, with strong colours", { exact: true }).click();
  await phone.getByRole("link", { name: "Send my answers" }).click();
  await expect(phone.getByRole("status").first()).toContainText("Now look at the brief beside this phone.");
  await expect(page.getByRole("region", { name: "What the reply changed" })).toContainText("Dark, with strong colours");
  // 2. The phone shows the brief that was just answered, and the client says yes.
  await expect(side).toContainText("Step 2 of 5.");
  await page.getByRole("button", { name: "Show them the brief" }).click();
  await expect(phone.getByRole("main")).toContainText("Dark, with strong colours");
  await expect(phone.getByText("Done when: a test order arrives")).toBeAttached();
  await phone.getByLabel("Your name").fill("Priya");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await phone.getByRole("link", { name: "Yes, this is right" }).click();
  await expect(panel).toContainText("Priya agreed on");
  // 3. The client writes again. "Maybe" was not a promise.
  await expect(side).toContainText("But we agreed on a blog!");
  await page.getByRole("button", { name: "Check this message" }).click();
  const later = page.getByRole("region", { name: "Later message" });
  await expect(later).toContainText("Maybe a blog later");
  await expect(later).toContainText("gift card page");
  // 4. The new work gets a price, and only their yes brings it into the brief.
  await page.getByRole("button", { name: "Send a price: 2 days at ₹4,000" }).click();
  await expect(phone.getByRole("main")).toContainText("₹8,000 more (2 days)");
  await phone.getByLabel("Your name").fill("Priya");
  await phone.getByRole("link", { name: "Yes, go ahead" }).click();
  await expect(panel).toContainText("price ₹8,000 more (2 days)");
  // 5. The work is done, and the client checks it point by point.
  await page.getByRole("button", { name: "Ask for the final yes" }).first().click();
  await expect(phone.getByRole("heading", { level: 1 })).toHaveText("Your project is finished");
  await expect(phone.getByText("Done when: a test order arrives")).toBeAttached(); // what to try stands at the point
  // The page that was paid for is on the list too.
  await expect(phone.getByRole("main")).toContainText("Gift card page");
  await phone.getByRole("button", { name: "Not yet: Gallery page" }).click();
  await phone.getByPlaceholder("What is still missing?").fill("The photos of the wedding cakes");
  await phone.getByRole("link", { name: "Send what is missing" }).click();
  await expect(panel).toContainText("Your client says it is not finished: “The photos of the wedding cakes”");
  await side.getByRole("button", { name: "Ask for the final yes" }).click();
  await phone.getByLabel("Your name").fill("Priya");
  await phone.getByRole("link", { name: "Yes, everything works" }).click();
  await expect(panel).toContainText("Priya checked the finished work and said yes on");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await expect(side).toContainText("That was the whole way");
  // Nothing had to travel for it: no letter, no WhatsApp.
  expect(asked.filter((u) => u.includes("/api/letter") || u.includes("wa.me"))).toEqual([]);
  await page.getByRole("button", { name: "Start with my own message" }).click();
  await expect(page.getByLabel("Client’s message", { exact: true })).toHaveValue("");
  await expect(page.getByRole("heading", { name: "Your last brief" })).toBeVisible();
});

test("puts any link beside the brief", async ({ page, isMobile }, info) => {
  test.skip(isMobile || info.project.name === "phone", "there is no room for a second screen on a phone");
  await example(page, "Cafe logo");
  await page.getByRole("button", { name: "Send as a link" }).click();
  await page.getByRole("button", { name: "Try it side by side" }).click();
  const phone = page.frameLocator("iframe[title='What your client sees']");
  await expect(phone.getByRole("heading", { level: 1 })).toContainText("about your project");
  await page.getByRole("button", { name: "Close the phone" }).click();
  await expect(page.getByRole("region", { name: "Original message" })).toContainText("simple logo for my cafe");
});

test("the client reads the questions in Tamil, and the freelancer reads the answer in English", async ({ page, context }) => {
  await example(page, "Bakery website");
  await page.getByRole("button", { name: "Send as a link" }).click();
  const link = await page.getByRole("link", { name: "See what they see" }).getAttribute("href");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  const phone = await context.newPage();
  await phone.goto(link!);
  await phone.getByLabel("Language").selectOption({ label: "தமிழ்" });
  await expect(phone.getByRole("main")).toHaveAttribute("lang", "ta");
  await expect(phone.getByRole("heading", { level: 1 })).toHaveText("உங்கள் புராஜெக்ட் பற்றி 5 கேள்விகள்");
  // Our sentences change. The client's own words do not.
  await expect(phone.getByText("நீங்கள் எழுதியது: “modern”")).toBeVisible();
  await phone.getByText("நானே எழுதுகிறேன்", { exact: true }).click();
  expect((await new AxeBuilder({ page: phone }).analyze()).violations).toEqual([]);
  await phone.getByRole("link", { name: "Put these answers in my brief" }).click();
  const changed = phone.getByRole("region", { name: "What the reply changed" });
  await expect(changed).toContainText("I will write it");
  await expect(phone.getByText("Your client read the questions in Tamil")).toBeVisible();
  // The choice stays on this phone, also for the brief.
  await tab(phone, "Draft brief").click();
  await phone.getByRole("button", { name: "Ask for their yes" }).click();
  const brief = await phone.getByRole("link", { name: "See what they see" }).getAttribute("href");
  await phone.goto(brief!);
  await expect(phone.getByRole("heading", { level: 1 })).toHaveText("உங்கள் புராஜெக்டின் விவரம்");
  await expect(phone.getByRole("main")).toContainText("“My sister will send the photos”");
  await phone.getByLabel("உங்கள் பெயர்").fill("Priya");
  await expect(phone.getByRole("main")).toContainText(/[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}/);
  expect((await new AxeBuilder({ page: phone }).analyze()).violations).toEqual([]);
});

test("asks the conversation, and gets their words or a plain no", async ({ page }) => {
  await example(page, "WhatsApp chat in Hinglish");
  await page.getByRole("button", { name: "Ask what was said" }).click();
  const box = page.getByRole("region", { name: "What was said" }), field = page.getByLabel("What do you want to know?");
  await box.getByRole("button", { name: "Who sends the photos?" }).click();
  await expect(box).toContainText("photos main bhej dungi");
  await expect(box).toContainText("10:12 am, 28/12/2026");
  await box.getByRole("button", { name: "Show it" }).click();
  await expect(page.locator("mark.hl-on")).toContainText("photos main bhej dungi");
  // You asked, they answered. Both stand together.
  await field.fill("Do they pay online?");
  await expect(box).toContainText("They answered: “abhi nahi, shayad baad me");
  await field.fill("did they say 40k?");
  await expect(box).toContainText("Nothing says exactly this.");
  await field.fill("newsletter");
  await expect(box).toContainText("None of the 8 messages says this.");
  await field.fill("What about hosting?");
  await expect(box).toContainText("Nobody has mentioned this yet: domain and hosting.");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await field.press("Escape");
  await expect(page.getByRole("button", { name: "Paste their reply" })).toBeVisible();
});

test("the client's name is asked once, and never typed behind the buttons", async ({ page, browser }) => {
  await example(page, "WhatsApp chat in Hinglish");
  await tab(page, "Draft brief").click();
  const brief = await makeLink(page, "Ask for their yes");
  await page.getByRole("button", { name: "The client said yes" }).click();
  await (await later(page, "Blog bhi chahiye")).getByRole("button", { name: "Send a price for it" }).click();
  await page.getByLabel("Price for the extra work").fill("₹8,000");
  const price = (await page.getByRole("link", { name: "See what they see" }).getAttribute("href"))!;

  const phone = await (await browser.newContext({ viewport: { width: 360, height: 460 }, hasTouch: true })).newPage();
  await phone.goto(brief);
  const box = phone.getByLabel("Aapka naam");
  await box.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().bottom - innerHeight + 8)); // now it is behind the bar with the buttons
  await phone.getByRole("button", { name: "Haan, ye sahi hai" }).click(); // no name yet, so the box gets the focus
  await expect(box).toBeFocused();
  await box.pressSequentially("Priya");
  // What a finger would touch in the middle of the box is the box itself, not the bar with the buttons.
  expect(await box.evaluate((el) => { const r = el.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === el; })).toBe(true);
  await phone.goto("about:blank");
  await phone.goto(price);
  await expect(phone.getByLabel("Aapka naam")).toHaveValue("Priya");
  await expect(phone.getByRole("link", { name: "Haan, kar dijiye" })).toHaveAttribute("href", /Agreed%20by%20Priya|Priya/);
  // The price is on the first screen.
  expect((await phone.getByText("₹8,000", { exact: true }).boundingBox())!.y).toBeLessThan(460);
  await phone.context().close();
});

test("gives every point a small test, and the client says yes to it as well", async ({ page, browser }) => {
  await example(page, "Bakery website");
  await tab(page, "Checklist").click();
  await expect(page.getByLabel(/^Done when/)).toHaveCount(0); // nothing is filled in before you ask for it
  await page.getByRole("button", { name: "Add the tests" }).click();
  await expect(page.getByLabel("Done when: Order cakes online")).toHaveValue("a test order arrives");
  await page.getByLabel("Done when: Home page").fill("my sister has read it");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await tab(page, "Draft brief").click();
  const url = await makeLink(page, "Ask for their yes");

  const theirs = await browser.newContext(), phone = await theirs.newPage();
  await phone.goto(url);
  await expect(phone.getByText("Done when: a test order arrives")).toBeVisible();
  await phone.getByLabel("Language").selectOption("ta");
  await expect(phone.getByText("ஒரு சோதனை ஆர்டர் வந்து சேர்ந்தால்")).toBeVisible();
  await expect(phone.getByText("my sister has read it")).toBeVisible(); // your own words stay your own words
  expect((await new AxeBuilder({ page: phone }).analyze()).violations).toEqual([]);
  await phone.getByLabel("Language").selectOption("en");
  await phone.getByLabel("Your name").fill("Priya");
  const back = decodeURIComponent((await phone.getByRole("link", { name: "Yes, this is right" }).getAttribute("href"))!);
  expect(back).toContain("- Order cakes online. Done when: a test order arrives");
  await theirs.close();
  // The yes comes home, and the agreed copy holds the tests.
  await page.goto(back.match(/http\S+#y=\S+/)![0]);
  await expect(page.getByRole("tabpanel")).toContainText("Priya agreed on");

  // The window with the link offers the same with one press.
  await another(page, "Coaching centre");
  await tab(page, "Draft brief").click();
  await page.getByRole("button", { name: "Ask for their yes" }).click();
  const link = page.getByRole("link", { name: "See what they see" }), before = await link.getAttribute("href");
  await page.getByRole("dialog").getByRole("button", { name: "Add the tests" }).click();
  await expect(page.getByRole("dialog")).toContainText(/points have a small test|One point has a small test/);
  expect(await link.getAttribute("href")).not.toBe(before);
});
