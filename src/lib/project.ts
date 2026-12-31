import { copyOf } from "./agree";
import { agreedText, type Line } from "./brief";
import { whenSaid } from "./claim";
import { sha256 } from "./code";
import type { Draft } from "./draft";
import { timeOf } from "./history";
import { clock, type Media, momentOf } from "./media";
import { nameOf, stateOf } from "./shelf";
import { DECISIONS, type Point } from "./types";
import { dayText } from "./when";

/*
 * One file with everything: the brief, the client's words, their voice notes and pictures. It opens in any browser without
 * internet, so it still works when this site is gone. BriefReady can open it again, on this or on another device.
 */
export type Files = Map<string, { type: string; data: string }>;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const sum = (s: string) => sha256(s).map((n) => n.toString(16).padStart(8, "0")).join("");

const STYLE = `:root{color-scheme:light}body{margin:0;font:17px/1.55 system-ui,sans-serif;color:#1c2333;background:#fff}main{max-width:46rem;margin:0 auto;padding:2.2rem 1.2rem 4rem}h1{font-size:1.7rem;line-height:1.2;margin:0}h2{font-size:1.2rem;margin:2.4rem 0 .5rem}p{margin:.4rem 0}.soft{color:#556075}.small{font-size:.9rem}q,.said{font-family:Georgia,"Source Serif 4",serif}.box{background:#f3f5fb;border-radius:8px;padding:1rem 1.2rem;margin-top:1rem}.copy{white-space:pre-wrap;margin:0}table{border-collapse:collapse;width:100%}td{border-top:1px solid #d5dbe8;padding:.6rem .8rem .6rem 0;vertical-align:top}td:first-child{font-weight:600;width:9rem}audio{display:block;width:100%;margin:.5rem 0}button{font:inherit;font-size:.9rem;font-weight:600;color:#2743c4;background:#fff;border:1px solid #b9c2d6;border-radius:6px;padding:.25rem .7rem;cursor:pointer}figure{position:relative;margin:.8rem 0;max-width:26rem}figure img{display:block;width:100%}figure i{position:absolute;border:3px solid #3f9a68;border-radius:6px}figure i.unclear{border:3px dashed #a86b00}figcaption{font-size:.9rem;color:#556075;margin-top:.3rem}.talk{white-space:pre-wrap;overflow-wrap:anywhere}mark{background:#c8eed5;color:inherit;text-decoration:underline #3f9a68 2px}mark.unclear{background:#ffe294;text-decoration:underline dotted #a86b00 2px}.ok{color:#0f5d36}.bad{color:#a3261b}@media print{button,audio{display:none}}@media(max-width:34rem){td{display:block;border:0;padding:.1rem 0}td:first-child{border-top:1px solid #d5dbe8;width:auto;padding-top:.7rem}}`;
/** Plays from the second of a quote and stops where the next thought begins. The page can be read without it. */
const PLAY = `document.addEventListener("click",function(e){var b=e.target.closest("button[data-a]");if(!b)return;var a=document.getElementById(b.dataset.a);if(!a.paused&&a.dataset.b===b.dataset.t){a.pause();return}a.dataset.b=b.dataset.t;var t=Math.max(0,b.dataset.t-.35),end=b.dataset.e?+b.dataset.e+.35:1e9;function go(){a.currentTime=t;a.play()}if(a.readyState)go();else{a.onloadedmetadata=go;a.load()}a.ontimeupdate=function(){if(a.currentTime>=end)a.pause()}});`;

/** The same sum as in code.ts, with what every browser has built in. */
const CHECK = `(async function(){var c=document.getElementById("copy"),o=document.getElementById("fits");if(!c||!window.crypto||!crypto.subtle)return;var w=c.textContent.normalize("NFC").replace(/[*_~\`]/g,"").replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/\\s+/g," ").trim(),h=new DataView(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(w))),n=((BigInt(h.getUint32(0))<<32n)|BigInt(h.getUint32(4)))>>4n,s="";for(var i=0;i<12;i++){s="0123456789ABCDEFGHJKMNPQRSTVWXYZ"[Number(n&31n)]+s;n>>=5n}s=s.replace(/(.{4})(?=.)/g,"$1-");var ok=s===c.dataset.code;o.className=ok?"ok":"bad";o.textContent=ok?"\u2713 Checked just now on this device: not one word was changed since the yes.":"This text was changed after the yes. It no longer fits its code."})();`;

/** The conversation with every point marked where it was said. */
function marked(d: Draft): string {
  const marks = d.review.points.filter((p) => p.label !== "missing").flatMap((p) => p.spans.map((s) => ({ ...s, label: p.label })));
  const cuts = [...new Set([0, d.text.length, ...marks.flatMap((m) => [m.start, m.end])])].sort((a, b) => a - b);
  return cuts.slice(0, -1).map((from, i) => {
    const on = marks.filter((m) => m.start <= from && m.end >= cuts[i + 1]), words = esc(d.text.slice(from, cuts[i + 1]));
    return on.length ? `<mark${on.some((m) => m.label === "unclear") ? ' class="unclear"' : ""}>${words}</mark>` : words;
  }).join("");
}
const listen = (m: Media, p: { sec?: number }, till?: number) => (p.sec === undefined ? "" : ` <button type="button" data-a="v-${esc(m.id)}" data-t="${p.sec}"${till === undefined ? "" : ` data-e="${till}"`}>▶ ${clock(p.sec)}</button>`);

export function projectFile(d: Draft, files: Files, today = new Date()): string {
  const { before: _, ...own } = d, name = nameOf(d), said = d.review.points.filter((p) => p.label !== "missing").sort((a, b) => DECISIONS.indexOf(a.field as never) - DECISIONS.indexOf(b.field as never));
  const row = (p: Point) => {
    const at = p.spans.at(-1)!, m = momentOf(d.media, at), has = m && files.has(m.media.id);
    return `<tr><td>${esc(p.title)}${p.label === "unclear" ? '<br><span class="small soft">not clear yet</span>' : ""}</td><td>${p.quotes.map((x) => `<span class="said">“${esc(x)}”</span>`).join(", ")}${has ? listen(m.media, m.piece, m.till) : ""}<br><span class="small soft">${esc([p.asked && `answer to “${p.asked}”`, whenSaid(d, at).replace(/^(voice note), .*/, "$1")].filter(Boolean).join(", "))}</span></td></tr>`;
  };
  const media = (d.media ?? []).flatMap((m) => {
    const f = files.get(m.id);
    if (!f) return [];
    const src = `data:${esc(f.type)};base64,${f.data}`;
    if (m.open.kind === "voice") return [`<h3>${esc(m.name)}</h3><audio id="v-${esc(m.id)}" controls preload="metadata" src="${src}"></audio><p class="talk said">${m.pieces.map((p, i) => `${listen(m, p, m.pieces[i + 1]?.sec)} ${esc(d.text.slice(p.start, p.end))}`).join("\n")}</p>`];
    const frames = m.pieces.flatMap((x) => { const here = said.filter((p) => p.spans.some((s) => s.start < x.end && x.start < s.end)); if (!x.box || !here.length) return []; const [l, t, r, b] = x.box; return [`<i${here.some((p) => p.label === "unclear") ? ' class="unclear"' : ""} title="${esc(here.map((p) => p.title).join(", "))}" style="left:${l / 10}%;top:${t / 10}%;width:${(r - l) / 10}%;height:${(b - t) / 10}%"></i>`]; });
    return [`<figure><img alt="${esc(m.name)}" src="${src}">${frames.join("")}</figure><p class="small soft">${esc(m.name)}. The frames show where a point was found.</p>`];
  });
  const open = d.review.points.filter((p) => p.label === "missing").map((p) => p.title), text = d.agreed?.text ?? agreedText(d), now = agreedText(d);
  const data = JSON.stringify({ draft: own, files: Object.fromEntries((d.media ?? []).filter((m) => files.has(m.id)).map((m) => [m.id, files.get(m.id)])) }).replace(/</g, "\\u003c");
  // The exact copy that the client said yes to. The page itself works out the code of these words again, also without internet.
  const pact = d.agreed?.code ? d.pacts?.find((p) => p.got === d.agreed!.code) : undefined, copy = pact && copyOf(pact, d.agreed!.by ?? "", d.agreed!.on);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(name)}</title><style>${STYLE}</style></head>
<body><main>
<h1>${esc(name)}</h1>
<p class="soft">${esc(stateOf({ ...d, at: undefined }))}. Saved on ${dayText(today)}. Every quote is in the client’s own words.</p>
<h2>${d.agreed ? "The agreed brief" : "The brief so far"}</h2>
<div class="box"><p class="copy"${copy ? ` id="copy" data-code="${esc(d.agreed!.code!)}"` : ""}>${esc(copy ?? text)}</p></div>
${d.agreed ? `<p>${d.agreed.code ? `${esc(d.agreed.by ?? "The client")} said yes on their own phone. Check code of their message: <b>${esc(d.agreed.code)}</b>.` : `Marked as agreed on ${esc(d.agreed.on)}.`}${text === now ? "" : " The brief was changed after this yes."}</p><p id="fits"></p>` : ""}${d.finished ? `
<p><b>${esc(d.finished.by)}</b> checked the finished work and said yes on ${esc(d.finished.on)}. Check code of that message: <b>${esc(d.finished.code)}</b>.</p>` : ""}
<h2>Where each point was said</h2>
<table>${said.map(row).join("")}</table>
${open.length ? `<p class="soft">Never mentioned: ${esc(open.join(", ").toLowerCase())}.</p>` : ""}
${media.length ? `<h2>Voice notes and pictures</h2>${media.join("")}` : ""}
${d.log?.length ? `<h2>What happened when</h2><table>${d.log.map((e) => `<tr><td class="soft">${esc(timeOf(e.at))}</td><td>${esc(e.what)}</td></tr>`).join("")}</table>` : ""}
<h2>The whole conversation</h2>
<p class="talk said">${marked(d)}</p>
<p class="small soft" style="margin-top:3rem">Made with BriefReady. To go on with this project, on any device, open BriefReady and add this file. This file holds the whole conversation, so share it with care.</p>
</main>
<script type="application/json" id="briefready-project" data-sum="${sum(data)}">${data}</script>
<script>${PLAY}${CHECK}</script>
</body></html>
`;
}

const isText = (x: unknown): x is string => typeof x === "string", isList = Array.isArray, isAt = (s: unknown) => { const x = s as { start?: unknown; end?: unknown } | null; return !!x && Number.isInteger(x.start) && Number.isInteger(x.end); };
const all = (x: unknown, ok: (v: never) => boolean) => isList(x) && (x as never[]).every((v) => !!v && ok(v));
/** Only a file that this app wrote, and that nobody changed since, is opened. */
export function readProject(html: string): { draft: Draft; files: Files } | { problem: string } {
  const m = html.match(/<script type="application\/json" id="briefready-project" data-sum="([0-9a-f]{64})">([\s\S]*?)<\/script>/);
  if (!m) return { problem: "This is not a BriefReady project file. Choose the .html file that you saved from the Draft brief." };
  if (sum(m[2]) !== m[1]) return { problem: "This project file was changed after it was saved, so it cannot be opened." };
  try {
    const { draft: d, files } = JSON.parse(m[2]) as { draft: Draft; files: Record<string, { type: string; data: string }> };
    const whole = d.v === 2 && isText(d.text) && isText(d.words) && (d.lang === "en" || d.lang === "hi") && ["site", "app", "other"].includes(d.review.kind)
      && all(d.review.points, (p: Point) => isText(p.id) && isText(p.title) && isText(p.why) && all(p.spans, isAt) && all(p.quotes, isText)) && [d.review.questions, d.review.rejected, d.changes].every(isList)
      && all(d.lines, (l: Line) => [l.id, l.title, l.text, l.quote, l.note, l.why].every(isText) && !!l.start) && all(d.items, (i: { text: string }) => isText(i.text)) && all(d.asks, (a: { text: string }) => isText(a.text)) && all(d.replies, isAt)
      && (d.media === undefined || all(d.media, (x: Media) => isText(x.id) && isText(x.name) && all(x.pieces, isAt) && all(x.open.pieces, (p: { text: string }) => isText(p.text)) && isList(x.open.doubts)))
      && (d.links === undefined || all(d.links, (l: { id: string; asks: unknown }) => isText(l.id) && isList(l.asks))) && (d.pacts === undefined || all(d.pacts, (x: { id: string; rows: unknown; text: string }) => isText(x.id) && isList(x.rows) && isText(x.text))) && (d.agreed === undefined || (isText(d.agreed.on) && isText(d.agreed.text))) && (d.finished === undefined || [d.finished?.on, d.finished?.by, d.finished?.code].every(isText)) && (d.log === undefined || all(d.log, (e: { at: number; what: string }) => Number.isFinite(e.at) && isText(e.what)));
    if (!whole) throw new Error("shape");
    return { draft: d, files: new Map(Object.entries(files).filter(([, f]) => isText(f?.type) && isText(f?.data) && /^(?:audio|image)\/[\w.+-]+$/.test(f.type))) };
  } catch { return { problem: "This project file could not be read. It may be from a newer version of BriefReady." }; }
}
