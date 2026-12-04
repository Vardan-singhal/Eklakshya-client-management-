import assert from 'node:assert/strict';
import dns from 'node:dns';
import { test } from 'node:test';
import { MongoClient } from 'mongodb';
import { connectMongo } from '../src/db/connect.mjs';

const uri = 'mongodb+srv://example.test/test';
const dnsFailure = () => Object.assign(new Error('DNS refused'), { code: 'ECONNREFUSED', syscall: 'querySrv' });

function setup(t, failures, { mode = 'development', servers = '' } = {}) {
  const previousMode = process.env.NODE_ENV;
  const previousServers = process.env.MONGODB_DNS_SERVERS;
  process.env.NODE_ENV = mode;
  process.env.MONGODB_DNS_SERVERS = servers;
  t.after(() => {
    if (previousMode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousMode;
    if (previousServers === undefined) delete process.env.MONGODB_DNS_SERVERS;
    else process.env.MONGODB_DNS_SERVERS = previousServers;
  });
  let activeServers = ['127.0.0.1'];
  const attemptedServers = [];
  const clients = [];
  const closed = [];
  t.mock.method(dns, 'getServers', () => activeServers);
  t.mock.method(dns, 'setServers', (value) => { activeServers = value; });
  t.mock.method(console, 'warn', () => {});
  t.mock.method(MongoClient.prototype, 'connect', async function () {
    attemptedServers.push([...activeServers]);
    clients.push(this);
    const error = failures.shift();
    if (error) throw error;
    return this;
  });
  t.mock.method(MongoClient.prototype, 'close', async function () { closed.push(this); });
  return { attemptedServers, clients, closed };
}

test('local DNS failure retries on a fresh client and closes the failed client', async (t) => {
  const state = setup(t, [dnsFailure()]);
  const connected = await connectMongo(uri);
  assert.deepEqual(state.attemptedServers, [['127.0.0.1'], ['1.1.1.1']]);
  assert.deepEqual(state.closed, [state.clients[0]]);
  assert.equal(connected, state.clients[1]);
  assert.equal(connected.options.tls, true);
});

test('tries explicit DNS first, then both fallbacks if needed', async (t) => {
  const state = setup(t, [dnsFailure(), dnsFailure()], { servers: '9.9.9.9' });
  await connectMongo(uri);
  assert.deepEqual(state.attemptedServers, [['9.9.9.9'], ['1.1.1.1'], ['8.8.8.8']]);
  assert.equal(state.closed.length, 2);
});

test('exhausted fallbacks surface the error and allow a later connection attempt', async (t) => {
  const error = dnsFailure();
  const state = setup(t, [dnsFailure(), dnsFailure(), error]);
  await assert.rejects(connectMongo(uri), (actual) => actual === error);
  assert.equal(state.closed.length, 3);
  assert.ok(await connectMongo(uri));
});

test('successful connections do not use fallback DNS', async (t) => {
  const state = setup(t, []);
  await connectMongo(uri);
  assert.deepEqual(state.attemptedServers, [['127.0.0.1']]);
});

test('production does not automatically switch to public DNS', async (t) => {
  const error = dnsFailure();
  const state = setup(t, [error], { mode: 'production' });
  await assert.rejects(connectMongo(uri), (actual) => actual === error);
  assert.equal(state.attemptedServers.length, 1);
});

test('authentication failures are surfaced without DNS retries', async (t) => {
  const error = Object.assign(new Error('Authentication failed'), { code: 18 });
  const state = setup(t, [error]);
  await assert.rejects(connectMongo(uri), (actual) => actual === error);
  assert.equal(state.attemptedServers.length, 1);
});

test('standard MongoDB connections do not use SRV fallback', async (t) => {
  const error = dnsFailure();
  const state = setup(t, [error]);
  await assert.rejects(connectMongo('mongodb://127.0.0.1:27017/test'), (actual) => actual === error);
  assert.equal(state.attemptedServers.length, 1);
});
