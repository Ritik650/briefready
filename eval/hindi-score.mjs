/** Scores reviews of the Hindi and Hinglish messages in hindi.json. Plain JavaScript, so it also runs in a browser console. */
const NEAR = {
  pages: ["pages", "functions"], functions: ["functions", "payments", "pages"], payments: ["payments", "functions"],
  content: ["content", "look"], look: ["look", "content", "functions"], deadline: ["deadline"], budget: ["budget"],
  done: ["done", "functions", "content", "pages"], platform: ["platform", "functions"], hosting: ["hosting"],
  aftercare: ["aftercare", "functions"], audience: ["audience", "project"],
};
const said = (p) => (p.excluded ? "no" : p.label === "confirmed" ? "yes" : "maybe");

/** `read` gives the review of a message, or null. */
export function scoreHindi(messages, read) {
  const n = { messages: 0, facts: 0, found: 0, right: 0, careful: 0, wrong: 0, lost: 0, shown: 0, noQuote: 0 }, notes = [];
  for (const m of messages) {
    const r = read(m);
    if (!r) continue;
    n.messages++;
    for (const p of r.points) if (p.label !== "missing") { n.shown++; if (!p.quotes.length || p.quotes.some((q) => !m.text.includes(q))) n.noQuote++; }
    for (const f of m.facts) {
      n.facts++;
      const at = m.text.indexOf(f.words), end = at + f.words.length;
      const hit = r.points.filter((p) => p.label !== "missing" && (p.excluded || NEAR[f.field].includes(p.field)) && p.spans.some((s) => s.start < end && at < s.end));
      const got = [...new Set(hit.map(said))], ok = got.some((g) => f.want.includes(g));
      // Shown as wanted although the client refused it or was not sure, or the other way round.
      const bad = got.some((g) => !f.want.includes(g) && g !== "maybe") && !(ok && f.want === "yes");
      if (hit.length) n.found++;
      if (bad) n.wrong++; else if (ok) n.right++; else if (hit.length) n.careful++;
      else if (r.points.some((p) => p.field === f.field && p.label === "missing")) n.lost++;
      if (bad || !ok) notes.push(`${m.id} ${f.field} «${f.words}» want ${f.want}, got ${got.join("+") || "nothing"}${hit.length ? `: ${hit.map((p) => `[${p.field}] ${p.quotes.join(" | ")} (${p.why})`).join("; ")}` : ""}`);
    }
  }
  return { ...n, notes };
}
