// Keep the recording out of the list index so searching doesn't deserialize every sample.
function transact(mode, action) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('sensor-atlas-library', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('index', { keyPath: 'id' });
      request.result.createObjectStore('entries', { keyPath: 'id' });
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction(['entries', 'index'], mode);
      tx.onabort = () => reject(tx.error);
      db.close();
      try {
        const result = action(tx.objectStore('entries'), tx.objectStore('index'));
        tx.oncomplete = () => resolve(result.result);
      } catch (error) {
        tx.abort();
        reject(error);
      }
    };
  });
}

export async function list() {
  const items = await transact('readonly', (_, index) => index.getAll());
  return items.sort((a, b) => b.updated - a.updated);
}

export async function read(id) {
  const entry = await transact('readonly', entries => entries.get(id));
  if (!entry) throw new Error('This run is no longer in the library.');
  return entry;
}

export function save(entry) {
  return transact('readwrite', (entries, index) => {
    const { id, group, notes, run: { name } } = entry;
    index.put({ id, name, group, notes, updated: Date.now() });
    return entries.put(entry);
  });
}

export function remove(id) {
  return transact('readwrite', (entries, index) => {
    index.delete(id);
    return entries.delete(id);
  });
}
