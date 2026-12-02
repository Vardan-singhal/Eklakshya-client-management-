'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { COLLECTIONS } from '../services/storage';
import { DEFAULT_SETTINGS } from '../lib/constants';

const StoreContext = createContext(null);

const PREFIX_KEYS = {
  clients: 'client',
  projects: 'project',
  projectTasks: 'task',
  payments: 'payment',
  domains: 'domain',
  hosting: 'hosting',
  quotations: 'quotation',
  invoices: 'invoice',
  maintenanceContracts: 'amc',
  supportTickets: 'ticket',
  expenses: 'expense',
  followups: 'followup',
  documents: 'document',
  referencePersons: 'reference',
};

const ACTIVITY_ON = {
  clients: 'client_created',
  projects: 'project_created',
  payments: 'payment_received',
  quotations: 'quotation_sent',
  invoices: 'invoice_generated',
  documents: 'document_uploaded',
  expenses: 'expense_recorded',
};

const emptyState = () =>
  COLLECTIONS.reduce((acc, collection) => {
    acc[collection] = [];
    return acc;
  }, {});

function mergeSettings(source = {}) {
  return {
    ...DEFAULT_SETTINGS,
    ...source,
    business: { ...DEFAULT_SETTINGS.business, ...(source.business || {}) },
    app: {
      ...DEFAULT_SETTINGS.app,
      ...(source.app || {}),
      prefixes: { ...DEFAULT_SETTINGS.app.prefixes, ...(source.app?.prefixes || {}) },
    },
    reminders: { ...DEFAULT_SETTINGS.reminders, ...(source.reminders || {}) },
    acquisition: { ...DEFAULT_SETTINGS.acquisition, ...(source.acquisition || {}) },
    serviceCategories: source.serviceCategories || DEFAULT_SETTINGS.serviceCategories,
  };
}

function applyPatch(prev, patch) {
  return mergeSettings({
    ...prev,
    ...patch,
    business: { ...prev.business, ...(patch.business || {}) },
    app: { ...prev.app, ...(patch.app || {}) },
    reminders: { ...prev.reminders, ...(patch.reminders || {}) },
    acquisition: { ...prev.acquisition, ...(patch.acquisition || {}) },
  });
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json().catch(() => ({}));
}

/**
 * Server-backed store. Every mutation is applied optimistically to the UI and
 * then persisted to MongoDB through /api/records, so no business data is
 * kept in browser storage.
 */
export function StoreProvider({ children }) {
  const [data, setData] = useState(emptyState);
  const [settings, setSettings] = useState(() => mergeSettings());
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);

  const dataRef = useRef(data);
  dataRef.current = data;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const reload = useCallback(() => setTick((value) => value + 1), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const payload = await api('/api/records');
        if (cancelled) return;
        const next = emptyState();
        COLLECTIONS.forEach((collection) => {
          next[collection] = Array.isArray(payload.collections?.[collection])
            ? payload.collections[collection]
            : [];
        });
        setData(next);
        setSettings(mergeSettings(payload.settings || {}));
        setError('');
      } catch (err) {
        if (!cancelled) setError(err.message || 'Unable to load your workspace.');
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tick]);

  const onFail = useCallback(
    (err) => {
      setError(err.message || 'Could not sync with the server.');
      reload();
    },
    [reload],
  );

  const nextId = useCallback((collection) => {
    const prefix = settingsRef.current?.app?.prefixes?.[PREFIX_KEYS[collection]] || 'REC';
    const rows = dataRef.current[collection] || [];
    const max = rows.reduce((acc, row) => {
      const match = String(row.id || '').match(/(\d+)$/);
      const num = match ? Number(match[1]) : 0;
      return Math.max(acc, num);
    }, 0);
    return `${prefix}-${String(max + 1).padStart(4, '0')}`;
  }, []);

  const create = useCallback(
    (collection, payload, meta = {}) => {
      const id = nextId(collection);
      const record = {
        ...payload,
        id,
        createdAt: payload.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      let activity = null;
      if (ACTIVITY_ON[collection] && meta.log !== false) {
        activity = {
          id: `ACT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          type: meta.activityType || ACTIVITY_ON[collection],
          title: meta.activityTitle || `New ${collection.replace(/s$/, '')} added`,
          description: meta.activityDescription || record.name || record.title || record.id,
          date: new Date().toISOString(),
          clientId: record.clientId || '',
          projectId: record.projectId || '',
          entityType: collection,
          entityId: record.id,
        };
      }

      setData((prev) => ({
        ...prev,
        [collection]: [record, ...(prev[collection] || [])],
        ...(activity ? { activities: [activity, ...(prev.activities || [])].slice(0, 200) } : {}),
      }));

      api('/api/records', { method: 'POST', body: JSON.stringify({ collection, record }) }).catch(onFail);
      if (activity) {
        api('/api/records', {
          method: 'POST',
          body: JSON.stringify({ collection: 'activities', record: activity }),
        }).catch(onFail);
      }
      return record;
    },
    [nextId, onFail],
  );

  const update = useCallback(
    (collection, id, patch) => {
      setData((prev) => ({
        ...prev,
        [collection]: (prev[collection] || []).map((row) =>
          row.id === id ? { ...row, ...patch, updatedAt: new Date().toISOString() } : row,
        ),
      }));
      api('/api/records', {
        method: 'PATCH',
        body: JSON.stringify({ collection, id, patch: { ...patch, updatedAt: new Date().toISOString() } }),
      }).catch(onFail);
    },
    [onFail],
  );

  const remove = useCallback(
    (collection, id) => {
      setData((prev) => ({
        ...prev,
        [collection]: (prev[collection] || []).filter((row) => row.id !== id),
      }));
      api(`/api/records?collection=${encodeURIComponent(collection)}&id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }).catch(onFail);
    },
    [onFail],
  );

  const bulkRemove = useCallback(
    (collection, ids) => {
      const set = new Set(ids);
      setData((prev) => ({
        ...prev,
        [collection]: (prev[collection] || []).filter((row) => !set.has(row.id)),
      }));
      api('/api/records', { method: 'DELETE', body: JSON.stringify({ collection, ids }) }).catch(onFail);
    },
    [onFail],
  );

  const saveSettings = useCallback(
    (patch) => {
      const next = applyPatch(settingsRef.current, patch);
      settingsRef.current = next;
      setSettings(next);
      api('/api/settings', { method: 'PUT', body: JSON.stringify({ settings: next }) }).catch(onFail);
    },
    [onFail],
  );

  const resetDemoData = useCallback(async () => {
    await api('/api/data', { method: 'POST', body: JSON.stringify({ action: 'reset-demo' }) });
    reload();
  }, [reload]);

  const clearAllData = useCallback(async () => {
    await api('/api/data', { method: 'POST', body: JSON.stringify({ action: 'clear' }) });
    reload();
  }, [reload]);

  const exportAll = useCallback(
    () => ({
      exportedAt: new Date().toISOString(),
      version: 2,
      data: { ...dataRef.current },
      settings: settingsRef.current,
    }),
    [],
  );

  const importAll = useCallback(
    async (snapshot) => {
      await api('/api/data', { method: 'POST', body: JSON.stringify({ action: 'import', snapshot }) });
      reload();
    },
    [reload],
  );

  const value = useMemo(
    () => ({
      data,
      settings,
      saveSettings,
      create,
      update,
      remove,
      bulkRemove,
      nextId,
      resetDemoData,
      clearAllData,
      exportAll,
      importAll,
      ready,
      error,
      reload,
    }),
    [
      data,
      settings,
      saveSettings,
      create,
      update,
      remove,
      bulkRemove,
      nextId,
      resetDemoData,
      clearAllData,
      exportAll,
      importAll,
      ready,
      error,
      reload,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
