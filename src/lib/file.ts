/*
 * A client's words can also arrive as a file: an exported WhatsApp chat (.txt, or .zip on an iPhone), a Word file or a PDF.
 * The file is opened in the browser and never uploaded. Its text lands in the box, where a person can read and trim it first.
 */
export const FILES = ".txt,.zip,.docx,.pdf";
const MAX_BYTES = 10_000_000;
export class FileProblem extends Error {}

/** Unpack one file from a zip. Word files are zips as well. */
async function unzip(data: ArrayBuffer, wanted: (name: string) => boolean): Promise<string | null> {
  const v = new DataView(data);
  // The list of files is at the end, behind this mark.
  let end = data.byteLength - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) return null;
  let at = v.getUint32(end + 16, true);
  for (let n = v.getUint16(end + 10, true); n > 0 && at + 46 <= data.byteLength && v.getUint32(at, true) === 0x02014b50; n--) {
    const how = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), full = v.getUint32(at + 24, true), nameSize = v.getUint16(at + 28, true), start = v.getUint32(at + 42, true);
    if (wanted(new TextDecoder().decode(new Uint8Array(data, at + 46, nameSize)))) {
      if (full > 4 * MAX_BYTES) throw new FileProblem("This file is too big to open here. Please paste the part you need.");
      const from = start + 30 + v.getUint16(start + 26, true) + v.getUint16(start + 28, true), packed = new Uint8Array(data, from, size);
      return how === 0 ? new TextDecoder().decode(packed) : new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
    }
    at += 46 + nameSize + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return null;
}

/** The text of a Word file: one line per paragraph. */
function fromWord(xml: string): string {
  const body = xml.replace(/<w:(?:del|instrText|pPr|rPr)\b[^>]*>[\s\S]*?<\/w:(?:del|instrText|pPr|rPr)>/g, "");
  return body.replace(/<w:tab\b[^>]*\/>/g, "\t").replace(/<w:br\b[^>]*\/>|<\/w:p>/g, "\n").replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}

async function fromPdf(data: ArrayBuffer): Promise<string> {
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const doc = await pdf.getDocument({ data }).promise, pages: string[] = [];
  for (let n = 1; n <= Math.min(doc.numPages, 20); n++) {
    let out = "", y: number | null = null;
    for (const item of (await (await doc.getPage(n)).getTextContent()).items) {
      if (!("str" in item)) continue;
      // A new height on the page is a new line. A big step down is a new paragraph.
      const now = item.transform[5], step = y === null ? 0 : Math.abs(y - now);
      if (y !== null && step > 2 && !out.endsWith("\n")) out += step > 1.8 * (item.height || 12) ? "\n\n" : "\n";
      out += item.str + (item.hasEOL ? "\n" : "");
      if (item.str.trim()) y = now;
    }
    pages.push(out);
  }
  return pages.join("\n\n");
}

export async function textOf(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new FileProblem("This file is too big to open here. Please paste the part you need.");
  const name = file.name.toLowerCase();
  let text: string | null = null;
  try {
    if (name.endsWith(".docx")) { const xml = await unzip(await file.arrayBuffer(), (n) => n === "word/document.xml"); text = xml && fromWord(xml); }
    else if (name.endsWith(".zip")) text = await unzip(await file.arrayBuffer(), (n) => /\.txt$/i.test(n) && !n.startsWith("__MACOSX"));
    else if (name.endsWith(".pdf")) text = await fromPdf(await file.arrayBuffer());
    else if (name.endsWith(".txt") || file.type.startsWith("text/")) text = await file.text();
    else throw new FileProblem("Please choose a .txt, .zip, .docx or .pdf file, or paste the text.");
  } catch (e) {
    if (e instanceof FileProblem) throw e;
    throw new FileProblem("This file could not be opened. Please paste the text.");
  }
  const clean = (text ?? "").replace(/^\ufeff/, "").replace(/[\ue000-\uf8ff]/g, "•").replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!clean) throw new FileProblem(name.endsWith(".pdf") ? "There is no text in this PDF. It may be a scan, so please type or paste the words." : "There is no text in this file.");
  return clean;
}
