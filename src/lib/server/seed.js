/* Atomic workspace imports and demo resets on MongoDB. */
import { getDb, withTransaction } from '@/db';
import { buildDemoData } from '@/services/demoData';
import { COLLECTIONS } from '@/services/storage';
import { DEFAULT_SETTINGS } from '@/lib/constants';

export async function replaceAll(userId, collections, settings, existingSession) {
  if (!collections || typeof collections !== 'object' || Array.isArray(collections)) {
    throw new Error('Invalid backup collections.');
  }
  const documents = [];
  const seen = new Set();
  for (const [collection, rows] of Object.entries(collections)) {
    if (!COLLECTIONS.includes(collection) || !Array.isArray(rows)) throw new Error('Invalid backup collection.');
    for (const data of rows) {
      if (!data || typeof data !== 'object' || Array.isArray(data) || !data.id) throw new Error('Invalid backup record.');
      const recordId = String(data.id);
      const key = JSON.stringify([collection, recordId]);
      if (seen.has(key)) throw new Error('Duplicate backup record.');
      seen.add(key);
      documents.push({ user_id: userId, collection, record_id: recordId, data, updated_at: new Date() });
    }
  }
  if (settings && (typeof settings !== 'object' || Array.isArray(settings))) throw new Error('Invalid backup settings.');
  const replace = async (db, session) => {
    await db.collection('records').deleteMany({ user_id: userId }, { session });
    if (documents.length) await db.collection('records').insertMany(documents.map((doc) => ({ ...doc })), { session });
    if (settings) {
      await db.collection('user_settings').updateOne(
        { user_id: userId }, { $set: { data: settings, updated_at: new Date() } }, { upsert: true, session },
      );
    }
  };
  if (existingSession) return replace(await getDb(), existingSession);
  return withTransaction(replace);
}

export async function seedDemo(userId, session) {
  const demo = buildDemoData();
  delete demo.serviceCategories;
  await replaceAll(userId, demo, DEFAULT_SETTINGS, session);
}

export async function clearAll(userId) {
  const db = await getDb();
  await db.collection('records').deleteMany({ user_id: userId });
}
