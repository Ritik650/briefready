import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const example = async (page: Page, name: string) => { await page.goto("/"); await page.getByRole("button", { name }).click(); await expect(page.getByRole("tab", { name: "Review" })).toBeVisible(); };
/** Make the link and give back its address. */
const makeLink = async (page: Page, name = "Rahul") => {
  await page.getByRole("button", { name: "Send as a link" }).click();
  await page.getByLabel("Your name").fill(name);
  return (await page.getByRole("link", { name: "See what they see" }).getAttribute("href"))!;
};

test("the client taps the answers on their own phone, and the message brings them back", async ({ page, browser, contextOptions }) => {
  await example(page, "Bakery website");
  await page.getByRole("button", { name: "Send as a link" }).click();
  await page.getByLabel("Your name").fill("Rahul");
  await page.getByLabel("Your WhatsApp number").fill("98765 43210");
  await page.getByRole("button", { name: "Copy the message" }).click();
  await expect.poll(() => clipboard(page)).toMatch(/^Hi! Before I start, I have 5 quick questions\. You can tap the answers here, it takes about a minute: http\S+\/answer#[\w-]+$/);
  const link = (await clipboard(page)).split(" ").at(-1)!;
  await page.getByRole("button", { name: "Close" }).click();

  // Another browser: the client has no account and no draft.
  const theirs = await browser.newContext(contextOptions), phone = await theirs.newPage(), asked: string[] = [];
  phone.on("request", (r) => asked.push(r.url()));
  await phone.goto(link);
  await expect(phone.getByRole("heading", { level: 1 })).toHaveText("Rahul has 5 questions for you");
  await expect(phone.getByText("You made this link")).toHaveCount(0);
  await phone.getByLabel("Pick a day").fill("2027-02-15");
  await phone.getByText("I will write it", { exact: true }).click();
  await phone.getByText("Pay online", { exact: true }).click();
  await phone.getByText("Both ways", { exact: true }).click(); // changed their mind
  await phone.getByText("I give the final yes", { exact: true }).click();
  await phone.getByText("I give the final yes", { exact: true }).click(); // and took one back
  await phone.getByLabel("Anything else?").fill("Please also add a page for wedding cakes");
  await expect(phone.getByRole("status").first()).toHaveText("3 of 5 answered");
  const wa = new URL((await phone.getByRole("link", { name: "Send on WhatsApp" }).getAttribute("href"))!), message = wa.searchParams.get("text")!;
  expect(wa.origin + wa.pathname).toBe("https://wa.me/919876543210");
  expect(message).toContain("Hi Rahul! Here are the answers:\n\n1. On which date must the site be live?\n15 February 2027");
  // Nothing about the project went to a server: the part after the # stays in the browser.
  expect(asked.filter((u) => u.includes("#") || /answer\?|api\//.test(u))).toEqual([]);
  // The page may be closed by the phone while WhatsApp is open. The answers are still there.
  await phone.reload();
  await expect(phone.getByRole("status").first()).toHaveText("3 of 5 answered");
  await theirs.close();

  // The freelancer pastes the message as it arrived.
  await page.getByRole("button", { name: "Paste their reply" }).click();
  await page.getByLabel("Client’s reply").fill(message);
  await page.getByRole("button", { name: "Update the brief" }).click();
  const changes = page.getByRole("region", { name: "What the reply changed" });
  for (const x of ["Deadline: “15 February 2027”", "Page text: “I will write it”", "Payment: “Both ways”", "Pages: “page for wedding cakes”"]) await expect(changes).toContainText(x);
  await expect(page.getByRole("region", { name: "Confirmed", exact: true })).not.toContainText("receive or collect the order”");
});

test("opening the link in the answers updates the brief at once, also in a second tab, and only once", async ({ page, context }) => {
  await example(page, "Bakery website");
  const link = await makeLink(page), client = await context.newPage();
  await client.goto(link);
  await expect(client.getByText("You made this link")).toBeVisible();
  await client.getByText("Please write it for me", { exact: true }).click();
  const back = (await client.getByRole("link", { name: "Put these answers in my brief" }).getAttribute("href"))!;
  await client.getByRole("link", { name: "Put these answers in my brief" }).click();
  await expect(client.getByRole("region", { name: "What the reply changed" })).toContainText("Page text: “Please write it for me”");
  expect(client.url()).not.toContain("#a=");
  await expect(page.getByRole("region", { name: "What the reply changed" })).toContainText("Page text"); // the first tab follows
  await client.goto(back);
  await expect(client.getByRole("status").filter({ hasText: "already in this brief" })).toBeVisible();
  await expect(client.getByText("Client’s reply")).toHaveCount(1);
});

test("answers for a brief that is not here, and links that were cut off", async ({ page, browser, contextOptions }) => {
  await example(page, "Bakery website");
  const link = await makeLink(page), client = await page.context().newPage();
  await client.goto(link);
  await client.getByText("Please write it for me", { exact: true }).click();
  const back = (await client.getByRole("link", { name: "Put these answers in my brief" }).getAttribute("href"))!;
  const other = await (await browser.newContext(contextOptions)).newPage();
  await other.goto(back);
  await expect(other.getByRole("status").filter({ hasText: "not in this browser" })).toBeVisible();
  await other.goto(link.slice(0, -12));
  await expect(other.getByRole("heading", { name: "This link is not complete" })).toBeVisible();
  await other.goto(`${back.slice(0, -9)}`);
  await expect(other.getByRole("status").filter({ hasText: "not complete" })).toBeVisible();
  await other.context().close();
});

test("the link in Hinglish, by keyboard only", async ({ page, context }) => {
  await example(page, "WhatsApp chat in Hinglish");
  const link = await makeLink(page, "Rahul"), client = await context.newPage();
  await client.goto(link);
  await expect(client.getByRole("heading", { level: 1 })).toHaveText("Rahul ke 5 sawaal");
  await client.getByRole("radio", { name: "Hum likhenge" }).focus();
  await client.keyboard.press("Space");
  await expect(client.getByRole("radio", { name: "Hum likhenge" })).toBeChecked();
  await expect(client.getByRole("status").first()).toHaveText("5 me se 1 ke jawab diye");
  await client.getByRole("link", { name: "Put these answers in my brief" }).press("Enter");
  await expect(client.getByRole("region", { name: "What the reply changed" })).toContainText("“Hum likhenge”");
});

test("after the client's yes, a later message is compared first", async ({ page }) => {
  await example(page, "Bakery website");
  await page.getByRole("tab", { name: "Draft brief" }).click();
  await page.getByRole("button", { name: "The client said yes" }).click();
  await expect(page.getByText(/^Agreed on \d+ \w+ 20\d\d\./)).toBeVisible();
  await page.getByRole("button", { name: "Copy the full brief" }).click();
  await expect.poll(() => clipboard(page)).toMatch(/^PROJECT BRIEF \(AGREED WITH THE CLIENT ON/);
  await page.getByRole("button", { name: "Check a later message" }).click();
  await page.getByLabel("Client’s later message").fill("Hi, looks great! Can we also add a login for regular customers? Customers can order cakes online, right? Can you also design our pamphlets? Same budget please.");
  await page.getByRole("button", { name: "Check the message" }).click();
  const box = page.getByRole("region", { name: "Later message" });
  await expect(box.getByRole("heading")).toHaveText("This message asks for one thing beyond the agreed brief");
  await expect(box).toContainText("add a login for regular customers”Agreed: “We don't need a login”");
  await expect(box).toContainText("In the brief");
  await expect(box).toContainText("They want this at the same price: “Same budget please”");
  await expect(box).toContainText("Please read this part yourself.");
  await box.getByRole("button", { name: "Copy the answer" }).click();
  await expect.poll(() => clipboard(page)).toContain("I will send you the price and the new date first");
  // The brief is as it was, until you say so.
  await expect(page.getByRole("region", { name: "Confirmed", exact: true })).toContainText("We don't need a login");
  await box.getByRole("button", { name: "Add it to the brief" }).click();
  await expect(page.getByRole("region", { name: "Confirmed", exact: true })).toContainText("add a login for regular customers");
  await page.getByRole("tab", { name: "Draft brief" }).click();
  await expect(page.getByText("The brief has changed since the yes")).toBeVisible();
});

test("answers on the link that arrive after the yes are compared first too", async ({ page, context }) => {
  await example(page, "Bakery website");
  const link = await makeLink(page);
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("tab", { name: "Draft brief" }).click();
  await page.getByRole("button", { name: "The client said yes" }).click();
  const client = await context.newPage();
  await client.goto(link);
  await client.getByText("Please write it for me", { exact: true }).click();
  await client.getByLabel("Anything else?").fill("Please add a login too");
  await client.getByRole("link", { name: "Put these answers in my brief" }).click();
  const box = client.getByRole("region", { name: "Later message" });
  await expect(box.getByRole("heading")).toHaveText("This message asks for one thing beyond the agreed brief");
  await expect(box).toContainText("Now settledPage text: “Please write it for me”");
  await box.getByRole("button", { name: "Leave the brief as it is" }).click();
  await expect(client.getByRole("region", { name: "Confirmed", exact: true })).not.toContainText("Please write it for me");
  await client.getByRole("tab", { name: "Draft brief" }).click();
  await expect(client.getByText(/^Agreed on \d+ \w+ 20\d\d\./)).toBeVisible();
});

test("a plain yes from the client can close the brief", async ({ page }) => {
  await example(page, "Bakery website");
  await page.getByRole("button", { name: "Paste their reply" }).click();
  await page.getByLabel("Client’s reply").fill("Yes, all good 👍");
  await page.getByRole("button", { name: "Update the brief" }).click();
  await expect(page.getByRole("heading", { name: "The client said yes" })).toBeVisible();
  await page.getByRole("button", { name: "Mark the brief as agreed" }).click();
  await expect(page.getByRole("button", { name: "Check a later message" })).toBeVisible();
});

test("no accessibility problems and nothing cut off on the new screens", async ({ page, context }) => {
  const clean = async (p: Page, what: string) => {
    expect((await new AxeBuilder({ page: p }).analyze()).violations.map((v) => `${what}: ${v.id} ${v.nodes[0].target}`)).toEqual([]);
    expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), what).toBeLessThanOrEqual(0);
  };
  await example(page, "One line");
  const link = await makeLink(page);
  await clean(page, "link box");
  const client = await context.newPage();
  for (const width of [360, 1280]) {
    await client.setViewportSize({ width, height: 800 });
    await client.goto(link);
    await client.getByText("Home", { exact: true }).click();
    await clean(client, `answers at ${width}`);
  }
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("tab", { name: "Draft brief" }).click();
  await page.getByRole("button", { name: "The client said yes" }).click();
  await page.getByRole("button", { name: "Check a later message" }).click();
  await page.getByLabel("Client’s later message").fill("Add a login. Same price please. Also print our boxes.");
  await page.getByRole("button", { name: "Check the message" }).click();
  await expect(page.getByRole("region", { name: "Later message" })).toBeVisible();
  await clean(page, "later message");
});
