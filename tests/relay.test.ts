import { afterEach, describe, expect, it, vi } from "vitest";
import { makePact, offerUrl, readOffer } from "@/lib/agree";
import { newDraft } from "@/lib/draft";
import { answersUrl, makeLink, readAnswers, readSheet, sheetUrl } from "@/lib/link";
import { boxOf, isKey, keysOf, letters, listen, lock, newKey, post, putIn, takeOut, unlock } from "@/lib/relay";
import { review } from "@/lib/review";
import { BAKERY } from "./helpers";

const d = newDraft(BAKERY, review(BAKERY, null)), me = { name: "Rahul", phone: "" }, SITE = "https://x.test";
afterEach(() => vi.unstubAllGlobals());

describe("answers that come back by themselves", () => {
  it("are locked before they leave, and only the key opens them", async () => {
    const key = newKey(), text = answersUrl(SITE, { id: "abc123", list: [{ taps: [0], own: "" }], also: "मेरी बहन photos bhejegi" }), sent = await lock(key, text);
    expect(isKey(key)).toBe(true);
    expect(sent).not.toContain("a="); expect(await lock(key, text)).not.toBe(sent); // never the same twice
    expect(await unlock(key, sent)).toBe(text);
    expect(await unlock(newKey(), sent)).toBeNull();
    expect(await unlock(key, `${sent.slice(0, 30)}${sent[30] === "A" ? "B" : "A"}${sent.slice(31)}`)).toBeNull();
    expect(readAnswers((await unlock(key, sent))!)!.also).toBe("मेरी बहन photos bhejegi");
  });
  it("go to a letter box whose name does not give the key away", () => { const key = newKey(); expect(boxOf(key)).toMatch(/^br[0-9a-f]{32}$/); expect(boxOf(key)).not.toContain(key.slice(0, 6)); expect(boxOf(key)).toBe(boxOf(key)); expect(boxOf(newKey())).not.toBe(boxOf(key)); });
  it("need the key from the link, and links from before still open", () => {
    const l = makeLink(d), p = makePact(d), key = newKey();
    expect(readSheet(new URL(sheetUrl(SITE, l, me)).hash)!.key).toBeUndefined(); expect(readSheet(new URL(sheetUrl(SITE, { ...l, key }, me)).hash)!.key).toBe(key);
    expect(readOffer(new URL(offerUrl(SITE, p, me)).hash)!.key).toBeUndefined(); expect(readOffer(new URL(offerUrl(SITE, { ...p, key }, me)).hash)!.key).toBe(key);
    expect(keysOf([{ ...d, links: [{ ...l, key }], pacts: [p, { ...p, key }] }])).toEqual([key]);
    expect(isKey("../../evil")).toBe(false);
  });
  it("say so when the server does not take them", async () => {
    const calls: [string, RequestInit][] = [], ok = (status: number) => vi.stubGlobal("fetch", async (u: string, o: RequestInit) => { calls.push([u, o]); return new Response("{}", { status }); }), key = newKey();
    ok(200); expect(await post(key, "hello")).toBe(true);
    const sent = JSON.parse(String(calls[0][1].body));
    expect(calls[0][0]).toBe("/api/letter"); expect(sent.box).toBe(boxOf(key)); expect(await unlock(key, sent.data)).toBe("hello"); expect(JSON.stringify(sent)).not.toContain(key);
    ok(429); expect(await post(key, "hello")).toBe(false);
    vi.stubGlobal("fetch", async () => { throw new Error("offline"); }); expect(await post(key, "hello")).toBe(false);
    ok(200); expect(await post(key, "x".repeat(13_000))).toBe(false); expect(calls).toHaveLength(2); // too long, so it is not even sent
  });
  it("arrive once, are thrown away when they are here, and strangers' letters are ignored", async () => {
    vi.useFakeTimers();
    const key = newKey(), other = newKey(), got: string[] = [], calls: string[] = [], letters: Record<string, string> = { [boxOf(key)]: await lock(key, "one"), [boxOf(other)]: "spamspamspamspamspamspamspamspamspamspam", [boxOf(newKey())]: await lock(key, "not asked for") };
    vi.stubGlobal("document", { hidden: false, addEventListener: () => {}, removeEventListener: () => {} });
    vi.stubGlobal("fetch", async (u: string, o?: RequestInit) => { calls.push(`${o?.method ?? "GET"} ${u}`); return Response.json({ letters }); });
    const stop = listen([key, other], (t) => got.push(t));
    await vi.waitFor(() => expect(got).toEqual(["one"]));
    await vi.advanceTimersByTimeAsync(9000);
    expect(calls.filter((c) => c.startsWith("GET"))).toEqual(Array(3).fill(`GET /api/letter?boxes=${boxOf(key)},${boxOf(other)}`));
    expect(calls.filter((c) => c.startsWith("DELETE"))).toEqual([`DELETE /api/letter?box=${boxOf(key)}`]);
    expect(got).toEqual(["one"]);
    stop(); const n = calls.length; await vi.advanceTimersByTimeAsync(60_000); expect(calls).toHaveLength(n);
    vi.useRealTimers();
  });
  it("asks nothing when there is no link to answer", () => { const calls: string[] = []; vi.stubGlobal("fetch", async (u: string) => { calls.push(u); return Response.json({}); }); listen([], () => {})(); expect(calls).toEqual([]); });
  it("wait in this browser until they are opened, and a newer answer replaces the older one", () => {
    const box = new Map<string, string>(); vi.stubGlobal("localStorage", { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) });
    const one = answersUrl(SITE, { id: "abc123", list: [{ taps: [0], own: "" }], also: "" }), two = answersUrl(SITE, { id: "abc123", list: [{ taps: [1], own: "" }], also: "" }), other = answersUrl(SITE, { id: "zzz999", list: [{ taps: [1], own: "" }], also: "" });
    putIn(one); putIn(other); expect(putIn(two).map((l) => l.text)).toEqual([other, two]); expect(putIn("spam")).toHaveLength(2);
    expect(takeOut(letters()[0]).map((l) => l.text)).toEqual([two]);
    box.set("briefready-mail", "{broken"); expect(letters()).toEqual([]);
  });
});
