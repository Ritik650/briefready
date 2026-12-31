import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const example = async (page: Page, name: string) => { await page.goto("/"); await page.getByRole("button", { name }).click(); await expect(page.getByRole("tab", { name: "Review" })).toBeVisible(); };
/** The brief goes out as a link. */
const send = async (page: Page) => {
  await page.getByRole("tab", { name: "Draft brief" }).click();
  await page.getByRole("button", { name: "Ask for their yes" }).click();
  await page.getByLabel("Your name").fill("Rahul");
  await page.getByLabel("Your WhatsApp number").fill("98765 43210");
  const url = (await page.getByRole("link", { name: "See what they see" }).getAttribute("href"))!;
  await page.getByRole("button", { name: "Close" }).click();
  return url;
};
const sent = async (phone: Page, name: string) => new URL((await phone.getByRole("link", { name }).getAttribute("href"))!).searchParams.get("text")!;
const paste = async (page: Page, text: string, field = "Client’s reply", go = "Update the brief") => {
  await page.getByRole("button", { name: /Paste their reply|Check a later message/ }).click();
  await page.getByLabel(field).fill(text);
  await page.getByRole("button", { name: go }).click();
};

test("the client reads the brief on their own phone and says yes with their name", async ({ page, browser, contextOptions }) => {
  await example(page, "Bakery website");
  const url = await send(page), theirs = await browser.newContext(contextOptions), phone = await theirs.newPage(), asked: string[] = [];
  phone.on("request", (r) => asked.push(r.url()));
  await phone.goto(url);
  await expect(phone.getByRole("heading", { level: 1 })).toHaveText("Rahul’s brief for your project");
  await expect(phone.getByRole("region", { name: "What will be made" })).toContainText("Order cakes online");
  await expect(phone.getByRole("region", { name: "Not included" })).toContainText("We don't need a login");
  await expect(phone.getByRole("region", { name: "Still open" })).toContainText("Not mentioned yet");
  // A yes needs a name.
  await phone.getByRole("button", { name: "Yes, this is right" }).click();
  await expect(phone.getByText("Please write your name first")).toBeVisible();
  await phone.getByLabel("Your name").fill("Priya");
  const message = await sent(phone, "Yes, this is right"), code = message.match(/Check code: (\S+)/)![1];
  await expect(phone.getByRole("region", { name: "Your copy" })).toContainText(code);
  expect(message).toMatch(/^Hi Rahul! Yes, this is right\.\n\nAGREED BRIEF\n\nWhat will be made:\n- Home page/);
  expect(asked.filter((u) => u.includes("#") || /agree\?|api\//.test(u))).toEqual([]); // nothing went to a server
  // Either side can check a copy. One changed word is enough to see it.
  await phone.goto("/agree");
  await phone.getByLabel("The whole message").fill(message);
  await expect(phone.getByRole("status")).toContainText("Nothing was changed. The text still fits its code. Agreed by Priya on");
  await phone.getByLabel("The whole message").fill(message.replace("Gallery page", "Gallery page with videos"));
  await expect(phone.getByRole("status")).toContainText("This text was changed after the yes.");
  await theirs.close();

  await paste(page, message);
  await expect(page.getByRole("status").first()).toContainText("Priya said yes on");
  await expect(page.getByRole("tabpanel")).toContainText(`Check code ${code}`);
  await page.getByRole("button", { name: "Copy the full brief" }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain(`Priya said yes on their own phone. Check code of their message: ${code}`);
  // The yes belongs to this text only.
  await page.getByRole("tabpanel").getByLabel("Project", { exact: true }).fill("shop for our bakery");
  await expect(page.getByText("The brief has changed since the yes on")).toBeVisible();
});

test("the client changes a line, and it comes back like any other answer", async ({ page, context }) => {
  await example(page, "WhatsApp chat in Hinglish");
  const url = await send(page), phone = await context.newPage();
  await phone.goto(url);
  await expect(phone.getByText("You made this link")).toBeVisible();
  await phone.getByRole("button", { name: /^Ye badlein: Deadline/ }).click();
  await phone.getByRole("textbox", { name: /Live by 25 January/ }).fill("10 February 2027");
  await expect(phone.getByRole("status").first()).toHaveText("1 badlav");
  await phone.reload(); // the phone closed the page, and the change is still there
  await expect(phone.getByRole("textbox", { name: /Live by 25 January/ })).toHaveValue("10 February 2027");
  await phone.getByRole("link", { name: "Put this in my brief" }).click();
  const changes = phone.getByRole("region", { name: "What the reply changed" });
  await expect(changes).toContainText("ChangedDeadline: “10 February 2027”");
  await expect(changes).toContainText("Before: “Live by 25 January");
  await expect(phone.getByText("agreed on")).toHaveCount(0);
});

test("extra work gets a price first, and only a yes brings it into the brief", async ({ page, context }) => {
  await example(page, "Bakery website");
  const url = await send(page), phone = await context.newPage();
  await phone.goto(url);
  await phone.getByLabel("Your name").fill("Priya");
  await paste(page, await sent(phone, "Yes, this is right"));
  await expect(page.getByText("Priya agreed on")).toBeVisible();

  await paste(page, "Can we also add a page for wedding cakes? Same budget please", "Client’s later message", "Check the message");
  const later = page.getByRole("region", { name: "Later message" });
  await expect(later).toContainText("beyond the agreed brief");
  await later.getByRole("button", { name: "Send a price for it" }).click();
  await expect(page.getByText("Fill in a price or a date, and the message appears here.")).toBeVisible();
  await page.getByLabel("Price for the extra work").fill("₹4,000 more");
  await page.getByRole("dialog").getByLabel("New date").fill("2027-03-20");
  const offer = (await page.getByRole("link", { name: "See what they see" }).getAttribute("href"))!;
  await page.getByRole("button", { name: "Close" }).click();

  await phone.goto(offer);
  await expect(phone.getByRole("heading", { level: 1 })).toHaveText("Rahul sends you a price for the extra work");
  await expect(phone.getByText("₹4,000 more")).toBeVisible();
  await expect(phone.getByText("20 March 2027")).toBeVisible();
  // First a no: the brief stays as it was.
  const no = await sent(phone, "No, leave it out");
  await paste(page, no, "Client’s later message", "Check the message");
  await expect(page.getByRole("status").first()).toContainText("said no to the extra work. Your brief stays as it was agreed.");
  await expect(page.getByRole("region", { name: "Client’s message" })).not.toContainText("wedding");
  // Then they change their mind.
  await phone.getByLabel("Your name").fill("Priya");
  const yes = await sent(phone, "Yes, go ahead");
  expect(yes).toContain("Price: ₹4,000 more\nNew date: 20 March 2027");
  await paste(page, yes, "Client’s later message", "Check the message");
  await expect(page.getByRole("status").first()).toContainText("The extra work is in your brief.");
  await expect(page.getByRole("textbox", { name: "Extra work", exact: true })).toHaveValue("price ₹4,000 more, new date 20 March 2027");
  await expect(page.getByText("Priya agreed on")).toBeVisible();
});

test("the client’s page has no accessibility problems and fits a phone", async ({ page }) => {
  await example(page, "Coaching centre");
  await page.goto(await send(page));
  for (const width of [360, 820]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  }
  await page.getByRole("button", { name: /^Change this/ }).first().click();
  await page.getByLabel("Your name").fill("Asha");
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join()}`)).toEqual([]);
  await page.goto("/agree#broken");
  await expect(page.getByRole("heading", { name: "This link is not complete" })).toBeVisible();
});
