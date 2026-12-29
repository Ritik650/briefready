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
  await page.getByRole("button", { name: "Coaching centre" }).click();
  for (const t of ["Review", "Draft brief", "Checklist", "Questions"]) { await page.getByRole("tab", { name: t }).click(); await check(t); }
});
