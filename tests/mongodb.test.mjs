import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { MongoClient } from 'mongodb';

const require = createRequire(import.meta.url);
let replica, client, server, base, db;
let logs = '';

before(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  client = await MongoClient.connect(replica.getUri());
  db = client.db('integration');
  const socket = createServer();
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve));
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'start', '-p', String(port)], {
    env: { ...process.env, NODE_ENV: 'production', MONGODB_URI: replica.getUri(), MONGODB_DB_NAME: 'integration' },
    stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
  });
  server.stdout.on('data', (chunk) => { logs += chunk; });
  server.stderr.on('data', (chunk) => { logs += chunk; });
  for (let attempt = 0; attempt < 120; attempt++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* server starting */ }
    if (server.exitCode !== null) throw new Error(logs);
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Server did not become ready: ${logs}`);
}, { timeout: 240000 });

after(async () => {
  if (server && server.exitCode === null) {
    const exited = new Promise((resolve) => server.once('exit', resolve));
    server.kill();
    await exited;
  }
  await client?.close();
  await replica?.stop();
});

async function api(path, { method = 'GET', body, cookie } = {}) {
  const response = await fetch(`${base}/api/${path}`, {
    method, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
}

test('MongoDB authentication, isolation, CRUD, imports, rollback and account cleanup', { timeout: 120000 }, async () => {
  assert.equal((await api('auth/status')).body.setupRequired, true);
  assert.equal((await api('records')).status, 401);
  const setup = await api('auth/register', { method: 'POST', body: { name: 'Owner', email: 'owner@example.test', password: 'Owner-Password123' } });
  assert.equal(setup.status, 201, JSON.stringify(setup.body));
  assert.equal(typeof setup.body.user.id, 'string');
  const owner = setup.cookie;
  assert.ok(owner);
  assert.equal((await api('auth/status')).body.setupRequired, false);
  const seeded = await api('records', { cookie: owner });
  assert.ok(seeded.body.collections.clients.length > 0);
  assert.equal(seeded.body.settings.business.logo, '/full-logo.webp');
  const stored = await db.collection('users').findOne({ email: 'owner@example.test' });
  assert.ok(stored.password_hash.startsWith('scrypt$'));
  assert.equal((await db.collection('sessions').findOne())._id.length, 64);

  const member = await api('auth/users', { method: 'POST', cookie: owner, body: { name: 'Member', email: 'member@example.test', password: 'Member-Password123', role: 'member' } });
  assert.equal(member.status, 201);
  assert.equal((await api('auth/users', { cookie: owner })).body.users.some((u) => 'password_hash' in u), false);
  assert.equal((await api('auth/users', { method: 'POST', cookie: owner, body: { name: 'Duplicate', email: 'member@example.test', password: 'Password123' } })).status, 409);
  const login = await api('auth/login', { method: 'POST', body: { email: 'member@example.test', password: 'Member-Password123' } });
  assert.equal(login.status, 200);
  const memberCookie = login.cookie;
  assert.equal((await api('records', { cookie: memberCookie })).body.collections.clients.length, 0);
  assert.equal((await api('auth/users', { method: 'POST', cookie: memberCookie, body: { name: 'Intruder' } })).status, 403);

  const record = { id: 'TEST-1', name: 'First', nested: { a: 1 } };
  assert.equal((await api('records', { method: 'POST', cookie: owner, body: { collection: 'clients', record } })).status, 200);
  assert.equal((await api('records', { method: 'POST', cookie: owner, body: { collection: 'clients', record: { ...record, name: 'Upsert' } } })).status, 200);
  assert.equal(await db.collection('records').countDocuments({ user_id: setup.body.user.id, record_id: record.id }), 1);
  await api('records', { method: 'PATCH', cookie: owner, body: { collection: 'clients', id: record.id, patch: { name: '$literal-value', nested: { b: 2 } } } });
  const patched = (await api('records', { cookie: owner })).body.collections.clients.find((r) => r.id === record.id);
  assert.equal(patched.name, '$literal-value');
  assert.deepEqual(patched.nested, { b: 2 });
  await api('records', { method: 'DELETE', cookie: memberCookie, body: { collection: 'clients', ids: [record.id] } });
  assert.ok((await api('records', { cookie: owner })).body.collections.clients.find((r) => r.id === record.id));

  const settings = { business: { name: 'Imported business' } };
  assert.equal((await api('settings', { method: 'PUT', cookie: owner, body: { settings } })).status, 200);
  const backup = { data: { clients: [{ id: 'IMPORTED', name: 'Backup client' }], projects: [] }, settings };
  assert.equal((await api('data', { method: 'POST', cookie: owner, body: { action: 'import', snapshot: backup } })).status, 200);
  assert.deepEqual((await api('records', { cookie: owner })).body.collections.clients, backup.data.clients);
  assert.deepEqual((await api('records', { cookie: owner })).body.settings, settings);
  // This fails inside MongoDB after deleting records in the transaction.
  const oversized = { data: { clients: [{ id: 'TOO-LARGE', value: 'x'.repeat(17 * 1024 * 1024) }] } };
  assert.equal((await api('data', { method: 'POST', cookie: owner, body: { action: 'import', snapshot: oversized } })).status, 500);
  assert.deepEqual((await api('records', { cookie: owner })).body.collections.clients, backup.data.clients);
  await api('records?collection=clients&id=IMPORTED', { method: 'DELETE', cookie: owner });
  assert.equal((await api('records', { cookie: owner })).body.collections.clients.length, 0);
  assert.equal((await api('data', { method: 'POST', cookie: owner, body: { action: 'reset-demo' } })).status, 200);
  assert.equal((await api('data', { method: 'POST', cookie: owner, body: { action: 'clear' } })).status, 200);
  assert.equal((await api('records', { cookie: owner })).body.collections.clients.length, 0);

  assert.equal((await api('auth/users', { method: 'PATCH', cookie: owner, body: { id: member.body.user.id, newPassword: 'Changed-Password123' } })).status, 200);
  assert.equal((await api('auth/me', { cookie: memberCookie })).status, 401);
  const relogin = await api('auth/login', { method: 'POST', body: { email: 'member@example.test', password: 'Changed-Password123' } });
  assert.equal(relogin.status, 200);
  await api('records', { method: 'POST', cookie: relogin.cookie, body: { collection: 'clients', record } });
  await api('settings', { method: 'PUT', cookie: relogin.cookie, body: { settings } });
  assert.equal((await api(`auth/users?id=${member.body.user.id}`, { method: 'DELETE', cookie: owner })).status, 200);
  for (const collection of ['records', 'sessions', 'user_settings']) {
    assert.equal(await db.collection(collection).countDocuments({ user_id: member.body.user.id }), 0);
  }
  assert.equal((await api('auth/me', { cookie: relogin.cookie })).status, 401);
  // Authentication rejects expired sessions before the TTL sweeper deletes them.
  await db.collection('sessions').updateMany({ user_id: setup.body.user.id }, { $set: { expires_at: new Date(0) } });
  assert.equal((await api('auth/me', { cookie: owner })).status, 401);
  assert.equal((await api('auth/logout', { method: 'POST', cookie: owner })).status, 200);
  assert.equal((await api('auth/me', { cookie: owner })).status, 401);
  assert.equal((await fetch(`${base}/full-logo.webp`)).status, 200);
  // Outages must not masquerade as a valid sign-in/setup response.
  await replica.stop();
  replica = undefined;
  const unavailable = await api('auth/status');
  assert.equal(unavailable.status, 503);
  assert.match(unavailable.body.error, /Unable to connect/);
  assert.equal(unavailable.body.setupRequired, undefined);
});
