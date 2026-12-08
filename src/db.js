import { openDB } from 'idb';

export const STORES = ['workouts', 'exercises', 'templates', 'bodyweight', 'cardio', 'meals', 'foods', 'kv'];

const dbp = openDB('fitapp', 1, {
  upgrade(db) {
    for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
  },
});

export const getAll = async (s) => (await dbp).getAll(s);
export const get = async (s, id) => (await dbp).get(s, id);
export const put = async (s, v) => (await dbp).put(s, JSON.parse(JSON.stringify(v)));
export const del = async (s, id) => (await dbp).delete(s, id);

export async function exportAll() {
  const db = await dbp;
  const out = { app: 'fitapp', version: 1, exportedAt: new Date().toISOString(), data: {} };
  for (const s of STORES) out.data[s] = await db.getAll(s);
  return out;
}

export async function importAll(json) {
  if (!json || json.app !== 'fitapp' || !json.data) throw new Error('Keine gültige Backup-Datei');
  const db = await dbp;
  const tx = db.transaction(STORES, 'readwrite');
  for (const s of STORES) {
    const store = tx.objectStore(s);
    await store.clear();
    for (const row of json.data[s] || []) await store.put(row);
  }
  await tx.done;
}

export async function clearAll() {
  const db = await dbp;
  const tx = db.transaction(STORES, 'readwrite');
  for (const s of STORES) await tx.objectStore(s).clear();
  await tx.done;
}
