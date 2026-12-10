// IndexedDB storage for custom New Tab wallpaper blobs, keeping chrome.storage.local small and fast.
(() => {
  const DB_NAME = 'argon-newtab';
  const STORE_NAME = 'wallpapers';
  const KEY = 'custom';

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function withStore(mode, fn) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      const store = tx.objectStore(STORE_NAME);
      const req = fn(store);
      tx.oncomplete = () => { db.close(); resolve(req?.result ?? null); };
      tx.onerror = () => { db.close(); reject(tx.error); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    });
  }

  window.ArgonWallpaperStore = {
    saveWallpaper(blob) {
      return withStore('readwrite', (store) => store.put(blob, KEY));
    },
    loadWallpaper() {
      return withStore('readonly', (store) => store.get(KEY)).catch(() => null);
    },
    clearWallpaper() {
      return withStore('readwrite', (store) => store.delete(KEY));
    }
  };
})();
