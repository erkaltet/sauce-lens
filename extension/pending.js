// Serah-terima file gambar popup/background -> halaman search lewat
// IndexedDB (File bisa disimpan langsung, tidak kena kuota storage.local).

const DB_NAME = "saucelens";
const STORE = "pending";
const KEY = "current";

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx(db, mode, run) {
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const store = t.objectStore(STORE);
    const req = run(store);
    t.oncomplete = () => resolve(req ? req.result : undefined);
    t.onerror = () => reject(t.error);
  });
}

export async function savePending(payload) {
  const db = await openDb();
  try {
    await tx(db, "readwrite", (s) => s.put(payload, KEY));
  } finally {
    db.close();
  }
}

export async function takePending() {
  const db = await openDb();
  try {
    const value = await tx(db, "readonly", (s) => s.get(KEY));
    if (value) await tx(db, "readwrite", (s) => s.delete(KEY));
    return value || null;
  } finally {
    db.close();
  }
}
