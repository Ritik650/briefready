import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const add = (page: Page, name: string) => page.getByLabel("Add a voice note, a picture, or a chat, Word or PDF file").setInputFiles(name);
const box = (page: Page) => page.getByLabel("Client’s message");
const group = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const VOICE = "public/examples/voice-note.ogg", PICTURE = "public/examples/screenshot.png";

test("a voice note becomes text, and what two readers heard differently is never confirmed", async ({ page }) => {
  await page.goto("/");
  await add(page, VOICE);
  await expect(box(page)).toHaveValue(/Login nahi chahiye\nWebsite 20 February tak live honi chahiye$/);
  const note = page.getByRole("region", { name: "Voice note" });
  await expect(note).toContainText("They heard this differently");
  await expect(note.getByRole("button", { name: "Listen at 0:14" })).toBeVisible();
  await page.getByRole("button", { name: "Review message" }).click();
  await expect(group(page, "Unclear")).toContainText("Heard in two ways: “20 February” and “21 February”. Listen at 0:14");
  await expect(group(page, "Unclear")).toContainText("Only one of two readers heard this. Listen at 0:12");
  await expect(group(page, "Confirmed")).not.toContainText("February");
  await page.getByRole("tab", { name: "Questions" }).click();
  await expect(page.getByRole("textbox", { name: "Question" }).first()).toHaveValue(/^Aapne “.+” kaha hai\. /);
});

test("a person listens, chooses, and the point is settled", async ({ page }) => {
  await page.goto("/");
  await add(page, VOICE);
  const note = page.getByRole("region", { name: "Voice note" });
  await note.getByRole("button", { name: "21 February", exact: true }).click();
  await expect(box(page)).toHaveValue(/Website 21 February tak/);
  await note.getByRole("button", { name: "nahi", exact: true }).click();
  await expect(note.getByText("They heard this differently")).toHaveCount(0);
  await page.getByRole("button", { name: "Review message" }).click();
  await expect(group(page, "Unclear")).not.toContainText("Heard in two ways");
  await expect(page.getByRole("region", { name: "Client’s message" })).toContainText("21 February");
});

test("a quote plays the moment it was said, also after the page is opened again", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Voice note in Hinglish" }).click();
  await expect(page.getByRole("heading", { name: "Client’s voice note" })).toBeVisible();
  for (const again of [false, true]) {
    if (again) await page.reload();
    const play = page.getByRole("button", { name: /^Listen to “Login nahi chahiye” at 0:12$/ });
    await play.click();
    await expect(page.getByRole("button", { name: /^Stop “Login nahi chahiye” at 0:12$/ })).toBeVisible();
    await expect(play).toBeVisible({ timeout: 8000 }); // it stops where the next thought begins
  }
});

test("a picture of a chat keeps apart who wrote what, and shows where each point comes from", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Screenshot of a chat" }).click();
  await expect(page.getByRole("heading", { name: "Chat with Meera Florist" })).toBeVisible();
  await expect(group(page, "Confirmed")).toContainText("5 pages");
  await expect(group(page, "Confirmed")).toContainText("“Budget 25k”, “yes”");
  const frame = page.getByRole("region", { name: "Client’s message" }).getByRole("button", { name: /Pages, confirmed/ });
  await group(page, "Confirmed").getByRole("button", { name: /^Pages/ }).first().click();
  await expect(frame).toHaveAttribute("data-on", "true");
  await page.getByRole("radio", { name: "Text" }).check();
  await expect(page.getByRole("region", { name: "Client’s message" })).toContainText("Me: Sure. How many pages?");
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join()}`)).toEqual([]);
});

test("the client can answer with a voice note, and it is checked in the same way", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "One line" }).click();
  await page.getByRole("button", { name: "Paste their reply" }).click();
  await add(page, VOICE);
  await expect(page.getByLabel("Client’s reply")).toHaveValue(/20 February/);
  await page.getByRole("button", { name: "Update the brief" }).click();
  await expect(group(page, "Unclear")).toContainText("Heard in two ways: “20 February” and “21 February”");
  await expect(page.getByRole("button", { name: /^Listen to “.*20 February.*” at 0:14$/ }).first()).toBeVisible();
});

test("“Edit and review again” brings the voice note and its doubts back", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Voice note in Hinglish" }).click();
  await page.getByRole("button", { name: "Edit and review again" }).click();
  await expect(page.getByRole("region", { name: "Voice note" })).toContainText("They heard this differently");
  await expect(box(page)).toHaveValue(/^Hello, mujhe apne yoga studio/);
});

test("a file that is no sound and no picture is refused with a clear sentence", async ({ page }) => {
  await page.goto("/");
  await add(page, "e2e/files/broken.png");
  await expect(page.getByRole("alert").filter({ hasText: "This picture could not be opened" })).toBeVisible();
  const status = async (data: object) => (await page.request.post("/api/open", { data })).status();
  expect(await status({ kind: "voice", mime: "audio/ogg", data: "not base64!" })).toBe(400);
  expect(await status({ kind: "voice", mime: "text/html", data: "A".repeat(400) })).toBe(400);
  expect(await status({ kind: "picture", mime: "image/png", data: "A".repeat(4_100_000) })).toBe(413);
});

test("a request can be spoken straight into the page", async ({ page, request }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Record" }).click();
  await expect(page.getByRole("button", { name: /^Stop recording, 0:0[12]/ })).toBeVisible();
  await page.getByRole("button", { name: /^Stop recording/ }).click();
  await expect(box(page)).toHaveValue(/^Hello, mujhe apne yoga studio/);
  expect(await (await request.get("http://127.0.0.1:4010/last")).text()).toMatch(/"mimeType":"audio\/(?:webm|mp4|ogg)"/);
  await expect(page.getByRole("region", { name: "Voice note" })).toContainText("They heard this differently");
});
