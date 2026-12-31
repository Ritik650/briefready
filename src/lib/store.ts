/** Voice notes and pictures stay in this browser, in its own small database, so that a quote can still be played tomorrow. */
const NAME = "briefready", TABLE = "media";
function open(): Promise<IDBDatabase> {
  return new Promise((yes, no) => {
    const r = indexedDB.open(NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(TABLE);
    r.onsuccess = () => yes(r.result);
    r.onerror = () => no(r.error);
  });
}
async function run<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try { return await new Promise<T>((yes, no) => { const r = act(db.transaction(TABLE, mode).objectStore(TABLE)); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); }); } finally { db.close(); }
}
export const keepFile = (id: string, file: Blob) => run("readwrite", (s) => s.put(file, id)).catch(() => { /* it still plays until the page is closed */ });
export const fileOf = (id: string) => run<Blob | undefined>("readonly", (s) => s.get(id)).catch(() => undefined);
/** Forget every file that no brief uses any more. */
export async function keepOnly(ids: string[]): Promise<void> {
  try { for (const k of await run("readonly", (s) => s.getAllKeys())) if (!ids.includes(String(k))) await run("readwrite", (s) => s.delete(k)); } catch { /* nothing to clean */ }
}
