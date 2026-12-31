// Small per-visitor limits. Past the first one the review still works, on keyword rules.
const WINDOW = 10 * 60_000;
export const visitor = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
function limiter(most: number) {
  const calls = new Map<string, number[]>();
  return (who: string, cost = 1): boolean => {
    const now = Date.now(), recent = (calls.get(who) ?? []).filter((t) => now - t < WINDOW);
    if (calls.size > 5000) calls.clear();
    calls.set(who, [...recent, ...Array<number>(cost).fill(now)]);
    return recent.length < most;
  };
}
/** AI calls. */
export const mayUseAi = limiter(60);
/** Answers that clients send back. */
export const mayPost = limiter(30);
