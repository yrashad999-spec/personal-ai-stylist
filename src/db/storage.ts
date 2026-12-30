import { AppAISettings, Outfit, UserProfile, WardrobeItem } from '../types';

const DB_NAME = 'personal_ai_stylist_pro_v1';
const DB_VERSION = 1;

export interface ExportBundle {
  version: number;
  exportedAt: string;
  profile: UserProfile;
  items: WardrobeItem[];
  outfits: Outfit[];
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('profiles')) {
        db.createObjectStore('profiles', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('items')) {
        const s = db.createObjectStore('items', { keyPath: 'id' });
        s.createIndex('userId', 'userId', { unique: false });
      }
      if (!db.objectStoreNames.contains('outfits')) {
        const s = db.createObjectStore('outfits', { keyPath: 'id' });
        s.createIndex('userId', 'userId', { unique: false });
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txPromise<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = fn(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
      })
  );
}

export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  try {
    const res = await txPromise<{ key: string; value: T } | undefined>('meta', 'readonly', (s) =>
      s.get(key)
    );
    return res ? res.value : fallback;
  } catch {
    return fallback;
  }
}

export async function setMeta<T>(key: string, value: T): Promise<void> {
  await txPromise('meta', 'readwrite', (s) => s.put({ key, value }));
}

export async function listProfiles(): Promise<UserProfile[]> {
  return (await txPromise<UserProfile[]>('profiles', 'readonly', (s) => s.getAll())) || [];
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  await txPromise('profiles', 'readwrite', (s) => s.put({ ...profile, updatedAt: Date.now() }));
}

export async function createDefaultProfile(name = 'My Wardrobe', lang: 'ar' | 'en' = 'ar'): Promise<UserProfile> {
  const profile: UserProfile = {
    id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    tryOnPhotos: [],
    measurements: {},
    preferredStyles: [],
    preferredColors: [],
    language: lang,
    theme: 'dark',
    season: 'all',
    onboardingCompleted: false,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  await saveProfile(profile);
  await setMeta('activeUserId', profile.id);
  return profile;
}

export async function listItemsByUser(userId: string): Promise<WardrobeItem[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('items', 'readonly');
    const idx = tx.objectStore('items').index('userId');
    const req = idx.getAll(userId);
    req.onsuccess = () => {
      const rows = (req.result || []) as WardrobeItem[];
      rows.sort((a, b) => b.createdAt - a.createdAt);
      resolve(rows);
    };
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export async function saveItem(item: WardrobeItem): Promise<void> {
  await txPromise('items', 'readwrite', (s) => s.put({ ...item, updatedAt: Date.now() }));
}

export async function saveItemsBatch(items: WardrobeItem[]): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('items', 'readwrite');
    const store = tx.objectStore('items');
    for (const item of items) {
      store.put({ ...item, updatedAt: Date.now() });
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function deleteItem(itemId: string): Promise<void> {
  await txPromise('items', 'readwrite', (s) => s.delete(itemId));
}

export async function listOutfitsByUser(userId: string): Promise<Outfit[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('outfits', 'readonly');
    const idx = tx.objectStore('outfits').index('userId');
    const req = idx.getAll(userId);
    req.onsuccess = () => {
      const rows = (req.result || []) as Outfit[];
      rows.sort((a, b) => b.createdAt - a.createdAt);
      resolve(rows);
    };
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export async function saveOutfit(outfit: Outfit): Promise<void> {
  await txPromise('outfits', 'readwrite', (s) => s.put(outfit));
}

export async function deleteOutfit(outfitId: string): Promise<void> {
  await txPromise('outfits', 'readwrite', (s) => s.delete(outfitId));
}

export async function deleteUserCompletely(userId: string): Promise<void> {
  const items = await listItemsByUser(userId);
  const outfits = await listOutfitsByUser(userId);
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['profiles', 'items', 'outfits'], 'readwrite');
    tx.objectStore('profiles').delete(userId);
    const iStore = tx.objectStore('items');
    for (const i of items) iStore.delete(i.id);
    const oStore = tx.objectStore('outfits');
    for (const o of outfits) oStore.delete(o.id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function exportUserBundle(userId: string): Promise<ExportBundle | null> {
  const profiles = await listProfiles();
  const profile = profiles.find((p) => p.id === userId);
  if (!profile) return null;
  const items = await listItemsByUser(userId);
  const outfits = await listOutfitsByUser(userId);
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile,
    items,
    outfits,
  };
}

export async function importUserBundle(bundle: ExportBundle): Promise<UserProfile> {
  if (!bundle?.profile || !Array.isArray(bundle.items)) {
    throw new Error('INVALID_BACKUP_FILE');
  }
  const newUserId = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const profile: UserProfile = {
    ...bundle.profile,
    id: newUserId,
    updatedAt: Date.now(),
  };
  await saveProfile(profile);
  const remappedIds = new Map<string, string>();
  const newItems = bundle.items.map((item) => {
    const id = `itm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    remappedIds.set(item.id, id);
    return { ...item, id, userId: newUserId, updatedAt: Date.now() };
  });
  await saveItemsBatch(newItems);
  if (Array.isArray(bundle.outfits)) {
    for (const o of bundle.outfits) {
      const slots: typeof o.slots = {};
      for (const [k, v] of Object.entries(o.slots || {})) {
        if (v && remappedIds.has(v)) {
          slots[k as keyof typeof slots] = remappedIds.get(v);
        }
      }
      await saveOutfit({
        ...o,
        id: `out_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        userId: newUserId,
        slots,
      });
    }
  }
  await setMeta('activeUserId', newUserId);
  return profile;
}

export const DEFAULT_AI_SETTINGS: AppAISettings = {
  geminiApiKey: '',
  useServerProxy: false,
  autoRemoveBg: true,
  autoDetectDuplicates: true,
  enableHighQualityAnalysis: true,
  studioBackdrop: 'white',
  studioShadow: true,
  autoAiStudio: false,
};

export async function loadAISettings(): Promise<AppAISettings> {
  const saved = await getMeta<Partial<AppAISettings>>('aiSettings', {});
  return { ...DEFAULT_AI_SETTINGS, ...saved };
}

export async function saveAISettings(settings: AppAISettings): Promise<void> {
  await setMeta('aiSettings', settings);
}
