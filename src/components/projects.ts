import type { Draft } from "@/lib/draft";
import { type Files, projectFile, readProject } from "@/lib/project";
import { nameOf } from "@/lib/shelf";
import { fileOf } from "@/lib/store";

const base64 = (b: Blob) => new Promise<string>((yes, no) => { const r = new FileReader(); r.onload = () => yes(String(r.result).split(",")[1] ?? ""); r.onerror = () => no(r.error); r.readAsDataURL(b); });

/** Put the whole project into one file and hand it to the browser to save. */
export async function saveProject(d: Draft): Promise<void> {
  const files: Files = new Map();
  for (const m of d.media ?? []) { const f = await fileOf(m.id); if (f) files.set(m.id, { type: f.type, data: await base64(f) }); }
  const url = URL.createObjectURL(new Blob([projectFile(d, files)], { type: "text/html" })), a = document.createElement("a");
  a.href = url; a.download = `BriefReady ${nameOf(d).replace(/[^\p{L}\p{M}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 50).trim() || "project"}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const isProject = (f: File) => /\.html?$/i.test(f.name) || f.type === "text/html";
export async function openProject(f: File): Promise<{ draft: Draft; files: { id: string; blob: Blob }[] } | { problem: string }> {
  if (f.size > 40_000_000) return { problem: "This file is too big for a project file." };
  const r = readProject(await f.text());
  if ("problem" in r) return r;
  return { draft: r.draft, files: [...r.files].map(([id, x]) => ({ id, blob: new Blob([Uint8Array.from(atob(x.data), (c) => c.charCodeAt(0))], { type: x.type }) })) };
}
