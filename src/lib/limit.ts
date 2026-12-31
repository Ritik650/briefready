// A small per-visitor limit on AI calls. Past it the review still works, on keyword rules.
const WINDOW = 10 * 60_000, LIMIT = 60;
const calls = new Map<string, number[]>();
export const visitor = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
export function mayUseAi(who: string, cost = 1): boolean {
  const now = Date.now(), recent = (calls.get(who) ?? []).filter((t) => now - t < WINDOW);
  if (calls.size > 5000) calls.clear();
  calls.set(who, [...recent, ...Array<number>(cost).fill(now)]);
  return recent.length < LIMIT;
}
