const AGAIN_MS = 1_500, UNREACHABLE_MS = 8_000, TOO_SLOW_MS = 28_000;

/**
 * Send the message to our server. On a weak network an open connection can be dead without the browser knowing, and
 * a request on it hangs for 20 seconds. So a small ping goes along with the message:
 * no ping back in 1.5 seconds, and we ask again over a new connection. Nothing in 8 seconds, and we stop waiting.
 */
export function ask(body: { text: string; client?: string; questions?: string[] }): Promise<Response> {
  const runs: AbortController[] = [], timers: ReturnType<typeof setTimeout>[] = [];
  return new Promise<Response>((resolve, reject) => {
    let heard = false, failed = 0;
    // Browsers keep requests with and without cookies on separate connections. We use no cookies, so both work.
    const send = (credentials: RequestCredentials) => {
      const run = new AbortController(), { signal } = run;
      runs.push(run);
      fetch("/api/status", { cache: "no-store", credentials, signal }).then(() => { heard = true; }, () => { /* the review below tells */ });
      fetch("/api/review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), credentials, signal }).then(
        (res) => { for (const other of runs) if (other !== run) other.abort(); resolve(res); },
        (e) => { if (++failed === runs.length) reject(e); },
      );
    };
    send("same-origin");
    timers.push(
      setTimeout(() => { if (!heard) send("omit"); }, AGAIN_MS),
      setTimeout(() => { if (!heard) reject(new Error("unreachable")); }, UNREACHABLE_MS),
      setTimeout(() => reject(new Error("too slow")), TOO_SLOW_MS),
    );
  }).catch((e) => { for (const run of runs) run.abort(); throw e; }).finally(() => timers.forEach(clearTimeout));
}
