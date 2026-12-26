/** Downloads and answers on their way, in the browser's own database. Nothing about signing in is kept here. */
export function createDb(name) {
  let opening = null;
  function open() {
    opening ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('days', { keyPath: ['owner', 'date'] }).createIndex('owner', 'owner');
        request.result.createObjectStore('records', { keyPath: 'id' }).createIndex('owner', 'owner');
      };
      request.onsuccess = () => { request.result.onclose = () => { opening = null; }; resolve(request.result); };
      request.onerror = () => { opening = null; reject(request.error); };
    });
    return opening;
  }

  /** Resolves only when the browser has really stored it. */
  async function run(store, mode, work) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(store, mode);
      const request = work(transaction.objectStore(store));
      transaction.oncomplete = () => resolve(request?.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  }

  const all = (store, owner) => run(store, 'readonly', (s) => s.index('owner').getAll(owner));

  return {
    days: (owner) => all('days', owner),
    putDay: (day) => run('days', 'readwrite', (s) => s.put(day)),
    removeDay: (owner, date) => run('days', 'readwrite', (s) => s.delete([owner, date])),
    records: (owner) => all('records', owner),
    addRecords: (records) => run('records', 'readwrite', (s) => { records.forEach((r) => s.put(r)); }),
    removeRecords: (ids) => run('records', 'readwrite', (s) => { ids.forEach((id) => s.delete(id)); }),
  };
}

/** Words. Grammar has a database of its own, so neither can get in the way of the other's answers. */
export default createDb('taskflow-offline');
