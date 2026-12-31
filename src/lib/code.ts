/*
 * A short code for a text that two people agreed on. It is worked out from the words alone (SHA-256, the first 60 bits), so
 * both sides can work it out again. One changed word gives another code. Written here because browsers offer it on https only.
 */
const K = [...Array(64)].map((_, n) => { let c = 0, p = 2; for (;; p++) { let prime = true; for (let d = 2; d * d <= p; d++) if (p % d === 0) { prime = false; break; } if (prime && c++ === n) break; } return Math.floor((Math.cbrt(p) % 1) * 2 ** 32) >>> 0; });
const START = [2, 3, 5, 7, 11, 13, 17, 19].map((p) => Math.floor((Math.sqrt(p) % 1) * 2 ** 32) >>> 0);
const turn = (x: number, n: number) => (x >>> n) | (x << (32 - n));

export function sha256(text: string): number[] {
  const own = new TextEncoder().encode(text), size = ((own.length + 72) >> 6) << 6, bytes = new Uint8Array(size);
  bytes.set(own); bytes[own.length] = 0x80;
  const view = new DataView(bytes.buffer), h = [...START], w = new Array<number>(64);
  view.setUint32(size - 8, Math.floor((own.length * 8) / 2 ** 32)); view.setUint32(size - 4, (own.length * 8) >>> 0);
  for (let at = 0; at < size; at += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(at + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15], b = w[i - 2];
      w[i] = (w[i - 16] + (turn(a, 7) ^ turn(a, 18) ^ (a >>> 3)) + w[i - 7] + (turn(b, 17) ^ turn(b, 19) ^ (b >>> 10))) >>> 0;
    }
    let [a, b, c, d, e, f, g, k] = h;
    for (let i = 0; i < 64; i++) {
      const x = (k + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0, y = ((turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      k = g; g = f; f = e; e = (d + x) >>> 0; d = c; c = b; b = a; a = (x + y) >>> 0;
    }
    [a, b, c, d, e, f, g, k].forEach((x, i) => { h[i] = (h[i] + x) >>> 0; });
  }
  return h;
}

/** Without I, L, O and U, so nobody mixes up a letter and a number on the phone. */
const SIGNS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
/** WhatsApp turns *stars* into bold text and may change spaces. The words count, not that. */
const words = (s: string) => s.normalize("NFC").replace(/[*_~`]/g, "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
export function codeOf(text: string): string {
  const [a, b] = sha256(words(text));
  let bits = (BigInt(a) << 32n) | BigInt(b), out = "";
  bits >>= 4n; // 60 bits are 12 signs
  for (let i = 0; i < 12; i++) { out = SIGNS[Number(bits & 31n)] + out; bits >>= 5n; }
  return out.replace(/(.{4})(?=.)/g, "$1-");
}
