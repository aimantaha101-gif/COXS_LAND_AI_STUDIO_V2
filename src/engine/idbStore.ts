import type { SaveStore } from '../core/save.ts';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('coxs-land', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('saves');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction('saves', mode);
      const request = work(transaction.objectStore('saves'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export const idbStore: SaveStore = {
  async read(slot) {
    if (typeof indexedDB === 'undefined') return null;
    const value = await run<unknown>('readonly', (s) => s.get(slot));
    return typeof value === 'string' ? value : null;
  },
  async write(slot, text) {
    if (typeof indexedDB === 'undefined') return;
    await run('readwrite', (s) => s.put(text, slot));
  },
};
