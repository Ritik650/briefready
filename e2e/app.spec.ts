import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const example = async (page: Page, name: string) => { await page.goto("/"); await page.getByRole("button", { name }).click(); await expect(page.getByRole("tab", { name: "Review" })).toBeVisible(); };
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

test("paste, review, edit, copy", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  page.on("pageerror", (e) => problems.push(e.message));

  await page.goto("/");
  await page.getByLabel("Client’s message").fill("Hi, need a modern website for my dance school. 4 pages: Home, Classes, Fees and Contact. Maybe online booking later. Parents pay by UPI. asap please");
  await page.getByRole("button", { name: "Review message" }).click();

  // Click a point and its phrase lights up in the message.
  await page.getByRole("button", { name: "4 pages: Home, Classes, Fees and Contact" }).click();
  await expect(page.locator("mark.hl-on").first()).toHaveText("4 pages: Home, Classes, Fees and Contact");

  await page.getByRole("button", { name: "Copy 5 questions" }).click();
  await expect.poll(() => clipboard(page)).toContain("2. You wrote “asap”. On which date must the site be live?");

  await page.getByRole("button", { name: "Open draft brief" }).click();
  await page.getByLabel("Deadline", { exact: true }).fill("15 March 2027");
  await page.getByLabel("How you know: Deadline").fill("client said on call");
  await page.getByLabel("Pages", { exact: true }).fill("5 pages: Home, Classes, Fees, Gallery and Contact");
  await expect(page.getByText("Added by you", { exact: true })).toHaveCount(2);
  await page.getByRole("button", { name: "Copy the full brief" }).click();
  await expect.poll(() => clipboard(page)).toContain("- Deadline: 15 March 2027 (client said on call; client wrote “asap”)");
  expect(await clipboard(page)).toContain("- Pages: 5 pages: Home, Classes, Fees, Gallery and Contact (client wrote “4 pages: Home, Classes, Fees and Contact”)");

  await page.getByRole("button", { name: "Undo my change" }).click();
  await expect(page.getByLabel("Pages", { exact: true })).toHaveValue("4 pages: Home, Classes, Fees and Contact");

  await page.getByRole("tab", { name: "Checklist" }).click();
  await page.getByRole("button", { name: "Add a deliverable" }).click();
  await page.keyboard.type("Photo gallery");
  await page.getByRole("checkbox", { name: "Done: Home page" }).check();
  await page.getByRole("button", { name: "Copy checklist" }).click();
  await expect.poll(() => clipboard(page)).toContain("[x] Home page");
  expect(await clipboard(page)).toContain("[ ] Photo gallery (added by us, please confirm)");

  await page.getByRole("tab", { name: "Questions" }).click();
  await page.getByRole("checkbox", { name: /^Send: Who gives the final yes/ }).uncheck();
  await page.getByRole("button", { name: "Copy as email" }).click();
  await expect.poll(() => clipboard(page)).toContain("Subject: 4 questions before we start");

  // Nothing is lost on a reload.
  await page.reload();
  await page.getByRole("tab", { name: "Draft brief" }).click();
  await expect(page.getByLabel("Deadline", { exact: true })).toHaveValue("15 March 2027");
  expect(problems).toEqual([]);
});

test("a pasted chat: say who the client is, and only their words count", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Client’s message").fill("Riya: hi, I need a portfolio website\nAman: sure, 4 pages and a blog for 15k, ok?\nRiya: yes\nAman: live by 3 March 2027");
  await expect(page.getByRole("radio", { name: "Riya" })).toBeChecked();
  await page.getByRole("button", { name: "Review message" }).click();
  const confirmed = page.getByRole("region", { name: "Confirmed", exact: true });
  await expect(confirmed).toContainText("“15k”, “yes”You asked: sure, 4 pages and a blog for 15k, ok?");
  await expect(page.getByRole("heading", { name: "Chat with Riya" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Missing", exact: true })).toContainText("Deadline"); // the last line was never answered
  // Picked the wrong person? Go back and change it.
  await page.getByRole("button", { name: "Edit and review again" }).click();
  await page.getByRole("radio", { name: "Aman" }).check();
  await page.getByRole("button", { name: "Review message" }).click();
  await expect(confirmed).toContainText("“live by 3 March 2027”");
});

test("paste the client's reply: the brief updates, your edits stay, and it can be undone", async ({ page }) => {
  await example(page, "Bakery website");
  await page.getByRole("tab", { name: "Draft brief" }).click();
  await page.getByLabel("Budget", { exact: true }).fill("Rs 30,000");
  await page.getByRole("button", { name: "Paste their reply" }).click();
  await page.getByLabel("Client’s reply").fill("1. 15 Feb 2027\n2. my sister writes it\n3. me\nAnd please make it 6 pages, add an FAQ page.");
  await page.getByRole("button", { name: "Update the brief" }).click();
  const changes = page.getByRole("region", { name: "What the reply changed" });
  await expect(changes).toContainText("SettledDeadline: “15 Feb 2027”Before: “Need it ASAP, the festival rush starts soon”");
  await expect(changes).toContainText("SettledFinish line: “me”");
  await expect(changes).toContainText("ChangedPages: “6 pages”Before: “Five pages: Home, Menu, About, Gallery and Contact”");
  await expect(changes).toContainText("NewPages: “FAQ page”");
  await expect(page.getByRole("region", { name: "Client’s message" })).toContainText("Client’s reply1. 15 Feb 2027");
  await page.getByRole("tab", { name: "Draft brief" }).click();
  await expect(page.getByLabel("Budget", { exact: true })).toHaveValue("Rs 30,000");
  await expect(page.getByLabel("Deadline", { exact: true })).toHaveValue("15 Feb 2027");
  await page.getByRole("button", { name: "Copy for the client" }).click();
  await expect.poll(() => clipboard(page)).toContain("Please reply “yes” if it is right");
  await page.getByRole("button", { name: "Copy the full brief" }).click();
  await expect.poll(() => clipboard(page)).toContain("REPLY\n1. 15 Feb 2027");
  await page.reload();
  await page.getByRole("button", { name: "Undo the reply" }).click();
  await expect(changes).toBeHidden();
  await expect(page.getByRole("region", { name: "Unclear", exact: true })).toContainText("Need it ASAP");
});

test("a Hinglish chat gets Hinglish questions, and one click changes them to English", async ({ page }) => {
  await example(page, "WhatsApp chat in Hinglish");
  await expect(page.getByRole("region", { name: "Confirmed", exact: true })).toContainText("Not needed“Login nahi chahiye”");
  await page.getByRole("button", { name: "Copy 5 questions" }).click();
  await expect.poll(() => clipboard(page)).toContain("Pages ka text kaun likhega?");
  await page.getByRole("tab", { name: "Questions" }).click();
  await page.getByRole("radio", { name: "English" }).check();
  await page.getByRole("button", { name: "Copy 5 questions" }).click();
  await expect.poll(() => clipboard(page)).toContain("Who will write the text for the pages?");
});

test("anyone can play the AI and try to fool the check", async ({ page }) => {
  await example(page, "Bakery website");
  await page.getByText("Try to fool the check").click();
  const claim = async (field: string, words: string) => { await page.getByLabel("Decision").selectOption({ label: field }); await page.getByLabel("Made-up claim").fill(words); await page.getByRole("button", { name: "Check it" }).click(); };
  await claim("Budget", "budget is 50,000");
  await expect(page.getByText("Refused. The client did not write these words.")).toBeVisible();
  await claim("Payments and logins", "need a login");
  await expect(page.getByText("Kept as a no. The client wrote “We don't need a login”.")).toBeVisible();
  await claim("Must do", "a blog");
  await expect(page.getByText("Only Unclear: “Maybe a blog”. The client is not sure (“maybe”).")).toBeVisible();
});

test("the brief prints on its own, without the buttons", async ({ page }) => {
  await example(page, "Bakery website");
  await page.getByRole("tab", { name: "Draft brief" }).click();
  await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("heading", { name: "Project brief" })).toBeVisible();
  await expect(page.getByText("“We don't need a login”")).toBeVisible();
  await expect(page.getByRole("tablist")).toBeHidden();
});

test("removing a line can be undone", async ({ page }) => {
  await example(page, "Bakery website");
  await page.getByRole("tab", { name: "Draft brief" }).click();
  await page.getByRole("button", { name: "Remove Audience" }).click();
  await expect(page.getByLabel("Audience", { exact: true })).toBeHidden();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByLabel("Audience", { exact: true })).toBeVisible();
});

test("an empty box and an endless message both get a clear answer", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Review message" }).click();
  await expect(page.getByText("Paste the client’s message first.")).toBeVisible();
  await page.getByLabel("Client’s message").fill("a ".repeat(4100));
  await expect(page.getByText("That is 200 characters too long. Please trim it. Nothing is cut for you.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Review message" })).toBeDisabled();
});

test("the server is gone and the review still works", async ({ page }) => {
  await page.goto("/");
  await page.route("**/api/review", (r) => r.abort());
  await page.getByRole("button", { name: "Coaching centre" }).click();
  await expect(page.getByText("The server did not answer")).toBeVisible();
  await expect(page.getByText("Two different answers in the message").first()).toBeVisible();
});

test("a dead connection costs two seconds, not twenty", async ({ page }) => {
  await page.goto("/");
  let calls = 0;
  // The first ping and the first message never get an answer. Later ones do.
  await page.route("**/api/**", (r) => (++calls <= 2 ? undefined : r.continue()));
  await page.getByRole("button", { name: "Bakery website" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("tab", { name: "Review" })).toBeVisible({ timeout: 4000 });
  await expect(page.getByText("The server did not answer")).toBeHidden();
});

test("no network at all: the browser reads the message itself", async ({ page }) => {
  await page.goto("/");
  await page.route("**/api/**", () => undefined);
  await page.getByRole("button", { name: "Bakery website" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("The server did not answer")).toBeVisible({ timeout: 10_000 });
});

test("works with the keyboard alone and fits the screen", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Client’s message").focus();
  await page.keyboard.type("Build a modern website quickly");
  await page.keyboard.press("Control+Enter");
  await expect(page.getByRole("heading", { name: /^Review ready: 1 confirmed, 2 unclear, \d+ missing$/ })).toBeFocused();
  await page.getByRole("tab", { name: "Review" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Draft brief" })).toBeFocused();
  await expect(page.getByLabel("Pages", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Paste their reply" }).click();
  await page.keyboard.type("Home and Contact pages, live by 5 March 2027");
  await page.keyboard.press("Control+Enter");
  await expect(page.getByRole("region", { name: "What the reply changed" })).toBeVisible();
  for (const width of [page.viewportSize()!.width, 360]) {
    await page.setViewportSize({ width, height: 740 });
    for (const t of ["Review", "Draft brief", "Checklist", "Questions"]) {
      await page.getByRole("tab", { name: t }).click();
      const right = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, ...[...document.querySelectorAll("button")].map((b) => b.getBoundingClientRect().right)));
      expect(right, `${t} at ${width}`).toBeLessThanOrEqual(width);
    }
  }
});

test("no accessibility problems that a machine can find", async ({ page }) => {
  const check = async (where: string) => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${where}: ${v.id} ${v.nodes[0].html}`)).toEqual([]);
  };
  await page.goto("/");
  await check("paste");
  await page.getByLabel("Client’s message").fill("Client: need a website\nMe: how many pages?\nClient: 5");
  await expect(page.getByRole("radio", { name: "Client" })).toBeChecked();
  await check("paste a chat");
  await page.getByRole("button", { name: "WhatsApp chat in Hinglish" }).click();
  await expect(page.getByRole("tab", { name: "Review" })).toBeVisible();
  await check("chat");
  await page.getByText("Try to fool the check").click();
  await page.getByRole("button", { name: "Paste their reply" }).click();
  await check("reply box");
  await page.getByLabel("Client’s reply").fill("Text bhi main likhungi. Ek FAQ page bhi add karo");
  await page.getByRole("button", { name: "Update the brief" }).click();
  await expect(page.getByRole("region", { name: "What the reply changed" })).toBeVisible();
  await check("after a reply");
  await page.getByRole("button", { name: "New message" }).click();
  await page.getByRole("button", { name: "Coaching centre" }).click();
  for (const t of ["Review", "Draft brief", "Checklist", "Questions"]) { await page.getByRole("tab", { name: t }).click(); await check(t); }
});
