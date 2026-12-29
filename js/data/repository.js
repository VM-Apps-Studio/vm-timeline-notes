// Storage की एक ही जगह: आगे Google Drive sync यहीं जुड़ेगा
import { CONFIG } from '../config.js';
let dbPromise;
function open() {
  return dbPromise ||= new Promise((resolve, reject) => {
    const req = indexedDB.open(CONFIG.dbName, CONFIG.dbVersion);
    req.onupgradeneeded = () => {
      // migration: पुराना data बना रहता है, केवल नए store जुड़ते हैं
      for (const name of [CONFIG.store, CONFIG.pageStore])
        if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function run(store, mode, work) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = work(tx.objectStore(store));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
// restore एक ही transaction में: या पूरा हो, या कुछ न बदले
async function restore(entries, pages) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([CONFIG.store, CONFIG.pageStore], 'readwrite');
    for (const [name, items] of [[CONFIG.store, entries], [CONFIG.pageStore, pages]]) {
      const store = tx.objectStore(name);
      store.clear();
      items.forEach(item => store.put(item));
    }
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
export const repository = {
  restore,
  all: (store = CONFIG.store) => run(store, 'readonly', s => s.getAll()),
  save: (item, store = CONFIG.store) => run(store, 'readwrite', s => s.put(item)),
  remove: (id, store = CONFIG.store) => run(store, 'readwrite', s => s.delete(id))
};
