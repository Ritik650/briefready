import { describe, expect, it } from "vitest";
import { DELETE, GET, POST } from "@/app/api/letter/route";
import { boxOf, lock, newKey } from "@/lib/relay";

const send = (body: unknown, from = "1.1.1.1") => POST(new Request("https://x.test/api/letter", { method: "POST", headers: { "x-forwarded-for": from }, body: typeof body === "string" ? body : JSON.stringify(body) }));
const look = async (...boxes: string[]) => (await (await GET(new Request(`https://x.test/api/letter?boxes=${boxes.join()}`))).json()).letters;

describe("the letter box on the server", () => {
  it("keeps a locked letter until it is picked up, and a newer one takes its place", async () => {
    const key = newKey(), box = boxOf(key), one = await lock(key, "one"), two = await lock(key, "two");
    expect((await send({ box, data: one })).status).toBe(200); expect(await look(box, boxOf(newKey()))).toEqual({ [box]: one });
    await send({ box, data: two }); expect(await look(box)).toEqual({ [box]: two });
    await DELETE(new Request(`https://x.test/api/letter?box=${box}`, { method: "DELETE" })); expect(await look(box)).toEqual({});
  });
  it("takes nothing else", async () => {
    const box = boxOf(newKey());
    for (const bad of ["not json", {}, { box, data: "Hello, this is plain text that nobody locked." }, { box: "../etc", data: "a".repeat(60) }, { box, data: "a".repeat(20_000) }, { box, data: 7 }]) expect((await send(bad)).status).toBe(400);
    expect(await look("..", "", "br1")).toEqual({});
  });
  it("stops somebody who sends without end", async () => {
    const key = newKey(), box = boxOf(key), data = await lock(key, "x"), all = [];
    for (let i = 0; i < 32; i++) all.push((await send({ box, data }, "9.9.9.9")).status);
    expect(all.filter((s) => s === 200)).toHaveLength(30); expect(all.at(-1)).toBe(429);
    expect((await send({ box, data }, "8.8.8.8")).status).toBe(200);
  });
});
