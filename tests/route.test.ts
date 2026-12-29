import { beforeAll, expect, it } from "vitest";
import { GET } from "@/app/api/status/route";
import { POST } from "@/app/api/review/route";
import { BAKERY } from "./helpers";

const post = (body: unknown, ip = "1.1.1.1") => POST(new Request("http://x/api/review", { method: "POST", headers: { "x-forwarded-for": ip }, body: typeof body === "string" ? body : JSON.stringify(body) }));
beforeAll(() => { delete process.env.GEMINI_API_KEY; });

it("answers a normal message without a key", async () => {
  const res = await post({ text: BAKERY });
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(await res.json()).toMatchObject({ engine: "rules", kind: "site", notice: expect.stringContaining("switched off") });
});
it.each([[{}, 400], [{ text: "" }, 400], [{ text: " ?! " }, 400], [{ text: 5 }, 400], ["not json", 400], [{ text: "a".repeat(8001) }, 413]])("says what is wrong with %j", async (body, status) => {
  const res = await post(body);
  expect(res.status).toBe(status);
  expect((await res.json()).error).toBeTruthy();
});
it("keeps working past the limit, on keyword rules", async () => {
  for (let i = 0; i < 30; i++) await post({ text: "website" }, "2.2.2.2");
  const res = await post({ text: "website" }, "2.2.2.2");
  expect(res.status).toBe(200);
  expect((await res.json()).notice).toContain("a lot in the last ten minutes");
  expect((await (await post({ text: "website" }, "3.3.3.3")).json()).notice).toContain("switched off");
});
it("shows which reader is on, never the key", async () => {
  process.env.GEMINI_API_KEY = "secret-key";
  const body = await GET().text();
  delete process.env.GEMINI_API_KEY;
  expect(body).toContain("gemini-3.5-flash-lite");
  expect(body).not.toContain("secret-key");
});
