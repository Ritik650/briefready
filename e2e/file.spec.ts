import { expect, type Page, test } from "@playwright/test";

const open = async (page: Page, name: string) => { await page.goto("/"); await page.getByLabel("Add a voice note, a picture, or a chat, Word or PDF file").setInputFiles(`e2e/files/${name}`); };
const box = (page: Page) => page.getByLabel("Client’s message");

test("an exported WhatsApp chat opens as a chat, from Android and from an iPhone", async ({ page }) => {
  for (const name of ["chat.txt", "chat.zip"]) {
    await open(page, name);
    await expect(box(page)).toHaveValue(/Priya Boutique: Hi, mujhe apne boutique/);
    await expect(page.getByRole("radio", { name: "Priya Boutique" })).toBeChecked();
    await page.getByRole("button", { name: "Review message" }).click();
    await expect(page.getByRole("region", { name: "Confirmed", exact: true })).toContainText("“Home, Collection, About aur Contact”");
    await page.evaluate(() => localStorage.clear()); // start again without the brief from last time
  }
});

test("a Word file and a PDF give the client's words, and nothing is uploaded", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => { if (r.method() !== "GET") sent.push(r.url()); });
  for (const name of ["brief.docx", "brief.pdf"]) {
    await open(page, name);
    await expect(box(page)).toHaveValue("We need a website for our dance school.\nFour pages: Home, Classes, Fees & Contact.\nParents should be able to pay fees online.\nIt must be live by 5 March 2027.");
  }
  expect(sent).toEqual([]);
  await page.getByRole("button", { name: "Review message" }).click();
  await expect(page.getByRole("region", { name: "Confirmed", exact: true })).toContainText("“live by 5 March 2027”");
});

test("a file without text says what to do", async ({ page }) => {
  await open(page, "scan.pdf");
  await expect(page.getByRole("alert").filter({ hasText: "It may be a scan" })).toBeVisible();
  await box(page).fill("A website for my cafe");
  await expect(page.getByText("It may be a scan")).toHaveCount(0);
});
