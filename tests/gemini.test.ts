import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readTwice, readWithGemini } from "@/lib/gemini";

let server: Server, seen: { url: string; key?: string; body: any }[] = [], reply: (n: number, res: ServerResponse, body: any) => void;
const answer = (res: ServerResponse, text: string) => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })); };
const good = JSON.stringify({ kind: "site", points: [{ field: "pages", quote: "5 pages", value: "5" }] });

beforeAll(async () => {
  server = createServer((req: IncomingMessage, res) => {
    let raw = "";
    req.on("data", (d) => (raw += d)).on("end", () => { const body = JSON.parse(raw); seen.push({ url: req.url!, key: req.headers["x-goog-api-key"] as string, body }); reply(seen.length, res, body); });
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  process.env.GEMINI_BASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.GEMINI_API_KEY = "test-key";
});
beforeEach(() => { seen = []; });
afterAll(() => { server.closeAllConnections(); server.close(); });

it("asks for JSON in a fixed shape and keeps the key out of the address", async () => {
  reply = (_, res) => answer(res, good);
  const r = await readWithGemini("We need 5 pages");
  expect(r).toEqual({ kind: "site", proposals: [{ field: "pages", quote: "5 pages", value: "5", by: "ai" }], note: "gemini-3.5-flash-lite, try 1 of 1" });
  expect(seen[0].url).toBe("/v1beta/models/gemini-3.5-flash-lite:generateContent");
  expect(seen[0].key).toBe("test-key");
  expect(JSON.stringify(seen[0].body)).not.toContain("test-key");
  expect(seen[0].body.generationConfig.responseMimeType).toBe("application/json");
});
it("tries again when the answer is not in the right shape", async () => {
  reply = (n, res) => answer(res, n === 1 ? '{"points":[{"field":"mood","quote":"x"}]}' : good);
  await expect(readWithGemini("We need 5 pages")).resolves.toMatchObject({ kind: "site" });
  expect(seen).toHaveLength(2);
});
it("uses the other documented spelling when the first is refused", async () => {
  reply = (_, res, body) => { if (body.generationConfig.responseFormat) return answer(res, good); res.statusCode = 400; res.end("{}"); };
  await expect(readWithGemini("We need 5 pages")).resolves.toMatchObject({ kind: "site" });
});
it("sends a second runner when the first is slow, and takes the first good answer", async () => {
  reply = (n, res) => { if (n > 1) answer(res, good); };
  const started = Date.now();
  await expect(readWithGemini("We need 5 pages")).resolves.toMatchObject({ kind: "site", note: "gemini-3.1-flash-lite, try 2 of 2" });
  expect(Date.now() - started).toBeLessThan(4000);
});
it("moves to the other model when the quota of the first is used up", async () => {
  reply = (n, res) => { if (n > 1) return answer(res, good); res.statusCode = 429; res.end("{}"); };
  await expect(readWithGemini("We need 5 pages")).resolves.toMatchObject({ note: "gemini-3.1-flash-lite, try 2 of 2 after http 429" });
});
it.each([[429, 2], [403, 1]])("does not keep asking after http %i", async (status, asked) => {
  reply = (_, res) => { res.statusCode = status; res.end("{}"); };
  await expect(readWithGemini("We need 5 pages")).rejects.toThrow(`http ${status}`);
  expect(seen).toHaveLength(asked);
});
it.each([
  ["broken JSON", (res: ServerResponse) => answer(res, "Sure! Here is"), "not JSON"],
  ["an empty answer", (res: ServerResponse) => { res.setHeader("content-type", "application/json"); res.end("{}"); }, "not JSON"],
  ["a server error", (res: ServerResponse) => { res.statusCode = 503; res.end("{}"); }, "http 503"],
  ["a used-up quota", (res: ServerResponse) => { res.statusCode = 429; res.end("{}"); }, "http 429"],
  ["silence", () => {}, "too slow"],
])("gives up cleanly on %s", async (_, act, why) => {
  reply = (_n, res) => act(res);
  await expect(readWithGemini("We need 5 pages", {}, 400)).rejects.toThrow(why);
});
it("does not call anyone without a key", async () => {
  delete process.env.GEMINI_API_KEY;
  await expect(readWithGemini("We need 5 pages")).rejects.toThrow("off");
  expect(seen).toHaveLength(0);
  process.env.GEMINI_API_KEY = "test-key";
});

describe("a voice note or a picture is read twice", () => {
  const heard = (text: string) => JSON.stringify({ pieces: [{ start: "0:07", text }] }), is = (n: number, body: any, name: string) => seen[n - 1].url.includes(name);
  it("asks both models, shows the better one, and sends the file as it is", async () => {
    reply = (n, res, body) => answer(res, heard(is(n, body, "3.5") ? "5 pages" : "9 pages"));
    const r = await readTwice("voice", "audio/ogg", "QUJD");
    expect(r).toEqual({ first: { pieces: [{ text: "5 pages", sec: 7 }] }, second: { pieces: [{ text: "9 pages", sec: 7 }] } });
    expect(seen).toHaveLength(2);
    expect(seen[0].body.contents[0].parts[0]).toEqual({ inlineData: { mimeType: "audio/ogg", data: "QUJD" } });
  });
  it("lets the other model read twice when one is down", async () => {
    reply = (n, res, body) => { if (is(n, body, "3.5")) { res.statusCode = 503; return res.end("{}"); } answer(res, heard("5 pages")); };
    await expect(readTwice("voice", "audio/ogg", "QUJD")).resolves.toMatchObject({ first: { pieces: [{ text: "5 pages" }] }, second: { pieces: [{ text: "5 pages" }] } });
  });
  it("turns the box around and keeps who wrote it, when and where", async () => {
    reply = (_n, res) => answer(res, JSON.stringify({ title: "Priya", pieces: [{ side: "left", name: "", time: "10:02 am", text: "5 pages", box: [100, 20, 200, 800] }, { side: "right", name: "", time: "", text: "ok", box: [5, 5, 1, 1] }] }));
    const { first } = await readTwice("picture", "image/png", "QUJD");
    expect(first).toEqual({ name: "Priya", pieces: [{ text: "5 pages", who: "left", time: "10:02 am", box: [20, 100, 800, 200] }, { text: "ok", who: "right", time: undefined, box: undefined }] });
  });
  it("gives up cleanly when both are down", async () => {
    reply = (_n, res) => { res.statusCode = 429; res.end("{}"); };
    await expect(readTwice("voice", "audio/ogg", "QUJD")).rejects.toThrow("http 429");
  });
});
