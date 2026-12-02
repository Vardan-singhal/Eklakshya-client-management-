/*
 * LocalStorage repository.
 * Every collection is stored as its own key so a future API layer can replace
 * this module without touching any screen.
 */

export const STORAGE_PREFIX = 'eklakshya_bm:v1';

export const COLLECTIONS = [
  'clients',
  'projects',
  'projectTasks',
  'payments',
  'domains',
  'hosting',
  'quotations',
  'invoices',
  'maintenanceContracts',
  'supportTickets',
  'expenses',
  'followups',
  'documents',
  'activities',
  'referencePersons',
];

const keyFor = (collection) => `${STORAGE_PREFIX}:${collection}`;
const metaKey = `${STORAGE_PREFIX}:meta`;

function safeParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch {
    return fallback;
  }
}

export function loadCollection(collection, fallback = []) {
  if (typeof window === 'undefined') return fallback;
  try {
    return safeParse(window.localStorage.getItem(keyFor(collection)), fallback);
  } catch {
    return fallback;
  }
}

export function saveCollection(collection, rows) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(keyFor(collection), JSON.stringify(rows));
  } catch {
    /* quota exceeded — ignore silently, UI keeps working in memory */
  }
}

export function loadMeta(fallback = {}) {
  if (typeof window === 'undefined') return fallback;
  try {
    return safeParse(window.localStorage.getItem(metaKey), fallback);
  } catch {
    return fallback;
  }
}

export function saveMeta(meta) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(metaKey, JSON.stringify(meta));
  } catch {
    /* ignore */
  }
}

export function clearAll() {
  if (typeof window === 'undefined') return;
  try {
    COLLECTIONS.forEach((c) => window.localStorage.removeItem(keyFor(c)));
    window.localStorage.removeItem(metaKey);
  } catch {
    /* ignore */
  }
}

export function exportSnapshot() {
  const snapshot = { exportedAt: new Date().toISOString(), version: 1, data: {} };
  COLLECTIONS.forEach((c) => {
    snapshot.data[c] = loadCollection(c, []);
  });
  snapshot.settings = loadMeta({});
  return snapshot;
}

export function importSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object' || !snapshot.data) {
    throw new Error('Invalid backup file');
  }
  const applied = [];
  COLLECTIONS.forEach((c) => {
    if (Array.isArray(snapshot.data[c])) {
      saveCollection(c, snapshot.data[c]);
      applied.push(c);
    }
  });
  if (snapshot.settings) {
    saveMeta(snapshot.settings);
    applied.push('settings');
  }
  return applied;
}

export function storageUsage() {
  if (typeof window === 'undefined') return { bytes: 0, kb: 0 };
  let bytes = 0;
  try {
    COLLECTIONS.forEach((c) => {
      const raw = window.localStorage.getItem(keyFor(c));
      bytes += raw ? raw.length : 0;
    });
    const meta = window.localStorage.getItem(metaKey);
    bytes += meta ? meta.length : 0;
  } catch {
    /* ignore */
  }
  return { bytes, kb: Math.round((bytes / 1024) * 10) / 10 };
}
