import { MongoClient } from 'mongodb';
import { getServers, setServers } from 'node:dns';

type Connection = { uri: string; promise: Promise<MongoClient> };
const state = globalThis as typeof globalThis & { __eklakshyaMongo?: Connection };

// Lazy connection lets builds run before deployment credentials exist.
export async function getClient() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new Error('Set MONGODB_URI in .env to connect to MongoDB.');
  if (!state.__eklakshyaMongo || state.__eklakshyaMongo.uri !== uri) {
    const dnsServers = process.env.MONGODB_DNS_SERVERS?.split(',').map((server) => server.trim()).filter(Boolean);
    if (dnsServers?.length && dnsServers.join(',') !== getServers().join(',')) {
      // Applies to this Node process only; leaves the computer's DNS unchanged.
      setServers(dnsServers);
    }
    const previous = state.__eklakshyaMongo;
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
    const connection = { uri, promise: client.connect() };
    state.__eklakshyaMongo = connection;
    connection.promise.catch(() => {
      if (state.__eklakshyaMongo === connection) state.__eklakshyaMongo = undefined;
      void client.close();
    });
    if (previous) void previous.promise.then((old) => old.close()).catch(() => {});
  }
  return state.__eklakshyaMongo.promise;
}

let indexes: { db: string; promise: Promise<void> } | undefined;

export async function getDb() {
  const client = await getClient();
  const db = client.db(process.env.MONGODB_DB_NAME || 'eklakshya_clients');
  const key = `${process.env.MONGODB_URI}:${db.databaseName}`;
  if (!indexes || indexes.db !== key) {
    const current = {
      db: key,
      promise: (async () => {
        await Promise.all([
          db.collection('users').createIndex({ email: 1 }, { unique: true }),
          // Only one request may claim the first-owner account.
          db.collection('users').createIndex({ initial_owner: 1 }, {
            unique: true, partialFilterExpression: { initial_owner: true },
          }),
          db.collection('sessions').createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
          db.collection('sessions').createIndex({ user_id: 1 }),
          db.collection('records').createIndex({ user_id: 1, collection: 1, record_id: 1 }, { unique: true }),
          db.collection('user_settings').createIndex({ user_id: 1 }, { unique: true }),
        ]);
      })(),
    };
    indexes = current;
    current.promise.catch(() => { if (indexes === current) indexes = undefined; });
  }
  await indexes.promise;
  return db;
}

export async function withTransaction<T>(work: (db: Awaited<ReturnType<typeof getDb>>, session: import('mongodb').ClientSession) => Promise<T>) {
  const db = await getDb();
  const client = await getClient();
  return client.withSession((session) => session.withTransaction(() => work(db, session)));
}
