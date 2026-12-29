import { cleanSettings, type Data } from '../domain/backup';
import type { Settings } from '../domain/alerts';
import type { Item, Photo } from '../domain/item';

/** Where warranties are kept. On the phone that is IndexedDB, private to the app. */
export interface Storage {
  load(): Promise<{ items: Item[]; settings: Settings }>;
  /** Saves items with their new photos, and drops photos no item uses, in one step. */
  save(items: Item[], photos: Photo[]): Promise<void>;
  remove(id: string): Promise<void>;
  photos(ids: string[]): Promise<Photo[]>;
  all(): Promise<Data>;
  saveSettings(settings: Settings): Promise<void>;
}

const done = (tx: IDBTransaction) =>
  new Promise<void>((ok, no) => {
    tx.oncomplete = () => ok();
    tx.onabort = tx.onerror = () => no(tx.error ?? new Error('storage'));
  });
const get = <T>(req: IDBRequest<T>) =>
  new Promise<T>((ok, no) => {
    req.onsuccess = () => ok(req.result);
    req.onerror = () => no(req.error);
  });

function open(): Promise<IDBDatabase> {
  const req = indexedDB.open('covered', 1);
  req.onupgradeneeded = () => {
    req.result.createObjectStore('items', { keyPath: 'id' });
    req.result.createObjectStore('photos', { keyPath: 'id' });
    req.result.createObjectStore('meta');
  };
  return get(req);
}

export function phoneStorage(): Storage {
  let opened: Promise<IDBDatabase> | null = null;
  const db = () => (opened ??= open().catch((e) => ((opened = null), Promise.reject(e))));

  /** Deletes photos that no saved item points to, inside the same transaction. */
  const sweep = async (tx: IDBTransaction) => {
    const items = await get(tx.objectStore('items').getAll() as IDBRequest<Item[]>);
    const inUse = new Set(items.flatMap((i) => i.photos));
    const store = tx.objectStore('photos');
    for (const key of await get(store.getAllKeys())) if (!inUse.has(key as string)) store.delete(key);
  };

  return {
    async load() {
      const tx = (await db()).transaction(['items', 'meta']);
      const [items, settings] = await Promise.all([get(tx.objectStore('items').getAll() as IDBRequest<Item[]>), get(tx.objectStore('meta').get('settings'))]);
      return { items, settings: cleanSettings(settings) };
    },
    async save(items, photos) {
      const tx = (await db()).transaction(['items', 'photos'], 'readwrite');
      const finished = done(tx);
      photos.forEach((p) => tx.objectStore('photos').put(p));
      items.forEach((i) => tx.objectStore('items').put(i));
      await Promise.all([sweep(tx), finished]);
    },
    async remove(id) {
      const tx = (await db()).transaction(['items', 'photos'], 'readwrite');
      const finished = done(tx);
      tx.objectStore('items').delete(id);
      await Promise.all([sweep(tx), finished]);
    },
    async photos(ids) {
      const store = (await db()).transaction('photos').objectStore('photos');
      const found = await Promise.all(ids.map((id) => get(store.get(id) as IDBRequest<Photo | undefined>)));
      return found.filter((p): p is Photo => !!p);
    },
    async all() {
      const tx = (await db()).transaction(['items', 'photos']);
      const [items, photos] = await Promise.all([get(tx.objectStore('items').getAll() as IDBRequest<Item[]>), get(tx.objectStore('photos').getAll() as IDBRequest<Photo[]>)]);
      return { items, photos };
    },
    async saveSettings(settings) {
      const tx = (await db()).transaction('meta', 'readwrite');
      tx.objectStore('meta').put(settings, 'settings');
      await done(tx);
    },
  };
}

/** The preview's storage: sample items, forgotten when the page closes. */
export function memoryStorage(start: Data, startSettings: Settings): Storage {
  let items = [...start.items];
  let kept = [...start.photos];
  let settings = startSettings;
  const sweep = () => (kept = kept.filter((p) => items.some((i) => i.photos.includes(p.id))));
  return {
    load: async () => ({ items: [...items], settings }),
    save: async (next, photos) => {
      const ids = new Set(next.map((i) => i.id));
      const photoIds = new Set(photos.map((p) => p.id));
      items = [...items.filter((i) => !ids.has(i.id)), ...next];
      kept = [...kept.filter((p) => !photoIds.has(p.id)), ...photos];
      sweep();
    },
    remove: async (id) => {
      items = items.filter((i) => i.id !== id);
      sweep();
    },
    photos: async (ids) => ids.flatMap((id) => kept.find((p) => p.id === id) ?? []),
    all: async () => ({ items: [...items], photos: [...kept] }),
    saveSettings: async (next) => void (settings = next),
  };
}
