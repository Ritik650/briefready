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
