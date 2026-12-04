import assert from 'node:assert/strict';
import { test, before, after } from 'node:test';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { MongoClient } from 'mongodb';
import { SMTPServer } from 'smtp-server';
import { simpleParser } from 'mailparser';
import { newQuotation } from '../src/lib/quotations/model.mjs';

const require = createRequire(import.meta.url);
let replica,
  client,
  server,
  smtp,
  db,
  base,
  logs = '',
  owner,
  member,
  clientId;
const emails = [];
async function port() {
  const socket = createServer();
  await new Promise((r) => socket.listen(0, '127.0.0.1', r));
  const p = socket.address().port;
  await new Promise((r) => socket.close(r));
  return p;
}
async function api(path, { method = 'GET', body, cookie = owner, key } = {}) {
  const response = await fetch(`${base}/api/${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (response.headers.get('content-type')?.includes('application/pdf'))
    return {
      status: response.status,
      pdf: Buffer.from(await response.arrayBuffer()),
      headers: response.headers,
    };
  return {
    status: response.status,
    body: await response.json(),
    cookie: response.headers.get('set-cookie')?.split(';')[0],
  };
}
before(
  async () => {
    replica = await MongoMemoryReplSet.create({
      replSet: { count: 1 },
      instanceOpts: [{ launchTimeout: 60000 }],
    });
    client = await MongoClient.connect(replica.getUri());
    db = client.db('quotation_tests');
    smtp = new SMTPServer({
      authOptional: true,
      disabledCommands: ['STARTTLS'],
      onData(stream, session, callback) {
        simpleParser(stream)
          .then((email) => {
            emails.push(email);
            callback();
          })
          .catch(callback);
      },
    });
    await new Promise((resolve) => smtp.listen(0, '127.0.0.1', resolve));
    const webPort = await port();
    base = `http://127.0.0.1:${webPort}`;
    server = spawn(
      process.execPath,
      [require.resolve('next/dist/bin/next'), 'start', '-p', String(webPort)],
      {
        env: {
          ...process.env,
          NODE_ENV: 'production',
          MONGODB_URI: replica.getUri(),
          MONGODB_DB_NAME: 'quotation_tests',
          MONGODB_DNS_SERVERS: '',
          SMTP_HOST: '127.0.0.1',
          SMTP_PORT: String(smtp.server.address().port),
          SMTP_USER: '',
          SMTP_PASS: '',
          SMTP_FROM_EMAIL: 'crm@example.test',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      },
    );
    server.stdout.on('data', (chunk) => {
      logs += chunk;
    });
    server.stderr.on('data', (chunk) => {
      logs += chunk;
    });
    let ready = false;
    for (let attempt = 0; attempt < 120; attempt++) {
      try {
        if ((await fetch(`${base}/api/health`)).ok) {
          ready = true;
          break;
        }
      } catch {
        /* startup */
      }
      if (server.exitCode !== null) throw new Error(logs);
      await new Promise((r) => setTimeout(r, 500));
    }
    assert.ok(ready, logs);
    const setup = await api('auth/register', {
      method: 'POST',
      cookie: '',
      body: { name: 'Test Owner', email: 'owner@example.test', password: 'Test-Password123' },
    });
    assert.equal(setup.status, 201, JSON.stringify(setup.body));
    owner = setup.cookie;
    const created = await api('auth/users', {
      method: 'POST',
      body: { name: 'Member', email: 'member@example.test', password: 'Test-Password123' },
    });
    assert.equal(created.status, 201);
    const login = await api('auth/login', {
      method: 'POST',
      cookie: '',
      body: { email: 'member@example.test', password: 'Test-Password123' },
    });
    member = login.cookie;
    const record = await api('quotations/clients', {
      method: 'POST',
      body: {
        name: 'Quotation Test Client',
        company: 'Test Company',
        email: 'client@example.test',
        phone: '+447700900123',
        address: 'Test Street',
        gstin: 'TESTGSTIN',
      },
    });
    assert.equal(record.status, 200, JSON.stringify(record.body));
    clientId = record.body.client.id;
  },
  { timeout: 180000 },
);
after(async () => {
  if (server && server.exitCode === null) {
    const exited = new Promise((r) => server.once('exit', r));
    server.kill();
    await exited;
  }
  await client?.close();
  await replica?.stop();
  if (smtp) await new Promise((r) => smtp.close(r));
});
function sample(type = 'catalogue') {
  const q = newQuotation(type);
  q.clientId = clientId;
  q.clientSnapshot = {
    name: 'Quotation Contact',
    company: 'Snapshot Company',
    email: 'client@example.test',
    whatsapp: '9876543210',
    address: 'Snapshot Street',
    gstin: '',
  };
  if (type === 'catalogue')
    Object.assign(q.pricingDetails, {
      pricePerPage: 200,
      estimatedPages: 35,
      discountValue: 25,
      actualPages: 32,
    });
  else {
    q.pricingDetails.services[0].amount = 14000;
    q.pricingDetails.seo.monthlyCharges = 5000;
  }
  return q;
}
test(
  'quotation lifecycle, security, immutable PDFs, concurrent numbering and local SMTP attachment',
  { timeout: 180000 },
  async () => {
    assert.equal((await api('quotations', { cookie: '' })).status, 401);
    const duplicateClient = await api('quotations/clients', {
      method: 'POST',
      body: { name: 'Other Name', email: 'client@example.test' },
    });
    assert.equal(duplicateClient.body.client.id, clientId);
    assert.equal(duplicateClient.body.existing, true);
    const payload = sample();
    payload.grandTotal = 1;
    const key = randomUUID();
    const created = await api('quotations', { method: 'POST', body: payload, key });
    assert.equal(created.status, 200, `${JSON.stringify(created.body)}\n${logs}`);
    const q = created.body.quotation;
    assert.equal(q.grandTotal, 5250);
    assert.equal(q.totals.finalBilling.grandTotal, 4800);
    assert.match(q.quotationNumber, /^EKS\/CAT\/\d{2}\/\d{3,}$/);
    const replay = await api('quotations', { method: 'POST', body: payload, key });
    assert.equal(replay.body.quotation.id, q.id);
    const originalClient = await db.collection('records').findOne({
      user_id: (await db.collection('users').findOne({ email: 'owner@example.test' })).id,
      collection: 'clients',
      record_id: clientId,
    });
    assert.equal(originalClient.data.name, 'Quotation Test Client');
    for (const action of [
      '',
      '/download',
      '/generate-pdf',
      '/share-whatsapp',
      '/share-email',
      '/duplicate',
      '/status',
    ]) {
      const response = await api(`quotations/${q.id}${action}`, {
        method: ['/generate-pdf', '/share-whatsapp', '/share-email', '/duplicate'].includes(action)
          ? 'POST'
          : action === '/status'
            ? 'PATCH'
            : 'GET',
        cookie: member,
        body: action && action !== '/download' ? {} : undefined,
        key: randomUUID(),
      });
      assert.equal(response.status, 404, action);
    }
    assert.equal((await api(`quotations/${q.id}`, { cookie: member, method: 'DELETE' })).status, 404);
    assert.equal(
      (await api('quotations', { cookie: member, method: 'POST', body: sample(), key: randomUUID() })).status,
      400,
    );
    const pdf1 = await api(`quotations/${q.id}/download`);
    assert.equal(pdf1.status, 200);
    assert.equal(pdf1.pdf.subarray(0, 4).toString(), '%PDF');
    const inline = await api(`quotations/${q.id}/download?inline=1`);
    assert.deepEqual(inline.pdf, pdf1.pdf);
    assert.match(inline.headers.get('cache-control'), /private/);
    const update = await api(`quotations/${q.id}`, {
      method: 'PUT',
      body: { ...payload, preparedBy: 'Updated Preparer', expectedRevision: 1 },
    });
    assert.equal(update.status, 200, JSON.stringify(update.body));
    assert.equal(update.body.quotation.revision, 2);
    assert.equal(
      (await api(`quotations/${q.id}`, { method: 'PUT', body: { ...payload, expectedRevision: 1 } })).status,
      409,
    );
    assert.deepEqual((await api(`quotations/${q.id}/download?revision=1`)).pdf, pdf1.pdf);
    const pdf2 = await api(`quotations/${q.id}/download`);
    assert.notDeepEqual(pdf2.pdf, pdf1.pdf);
    assert.equal((await api(`quotations/${q.id}/generate-pdf`, { method: 'POST', body: {} })).status, 200);
    const whatsapp = await api(`quotations/${q.id}/share-whatsapp`, { method: 'POST', body: {} });
    assert.match(whatsapp.body.url, /^https:\/\/wa.me\/919876543210\?text=/);
    assert.equal(whatsapp.body.outcome, 'initiated');
    assert.equal((await api(`quotations/${q.id}`)).body.quotation.status, 'Draft');
    const emailKey = randomUUID(),
      emailBody = {
        to: 'recipient@example.test',
        subject: 'Test quotation',
        body: 'Test email to a local SMTP sink only.',
        expectedRevision: 2,
      };
    const emailResult = await api(`quotations/${q.id}/share-email`, {
      method: 'POST',
      key: emailKey,
      body: emailBody,
    });
    assert.equal(emailResult.status, 200, JSON.stringify(emailResult.body));
    assert.equal(emailResult.body.outcome, 'smtp_accepted');
    assert.equal(emails.length, 1);
    assert.equal(emails[0].attachments.length, 1);
    assert.deepEqual(emails[0].attachments[0].content, pdf2.pdf);
    assert.equal(
      (await api(`quotations/${q.id}/share-email`, { method: 'POST', key: emailKey, body: emailBody }))
        .status,
      200,
    );
    assert.equal(emails.length, 1);
    const changed = await api(`quotations/${q.id}/status`, {
      method: 'PATCH',
      body: { status: 'Accepted', expectedRevision: 2 },
    });
    assert.equal(changed.body.quotation.status, 'Accepted');
    const bypass = await api('records', {
      method: 'PATCH',
      body: { collection: 'quotations', id: q.id, patch: { grandTotal: 1 } },
    });
    assert.equal(bypass.status, 409);
    const copy = await api(`quotations/${q.id}/duplicate`, { method: 'POST', key: randomUUID(), body: {} });
    assert.equal(copy.status, 200);
    assert.notEqual(copy.body.quotation.quotationNumber, q.quotationNumber);
    assert.equal(copy.body.quotation.status, 'Draft');
    const concurrent = await Promise.all(
      Array.from({ length: 4 }, () =>
        api('quotations', { method: 'POST', body: sample('website'), key: randomUUID() }),
      ),
    );
    concurrent.forEach((r) => assert.equal(r.status, 200, `${JSON.stringify(r.body)}\n${logs}`));
    const numbers = concurrent.map((r) => r.body.quotation.quotationNumber);
    assert.equal(new Set(numbers).size, 4);
    const sequence = numbers.map((n) => Number(n.split('/').at(-1))).sort((a, b) => a - b);
    assert.deepEqual(
      sequence,
      Array.from({ length: 4 }, (_, i) => sequence[0] + i),
    );
    assert.equal(concurrent[0].body.quotation.grandTotal, 14000);
    const history = (await api(`quotations/${q.id}`)).body.history.map((e) => e.type);
    for (const name of [
      'created',
      'edited',
      'pdf_generated',
      'downloaded',
      'whatsapp_share_initiated',
      'email_sent',
      'status_changed',
    ])
      assert.ok(history.includes(name), name);
    const filtered = await api(
      'quotations?type=website&sort=amount&direction=asc&pageSize=2&search=Snapshot%20Company',
    );
    assert.equal(filtered.body.quotations.length, 2);
    assert.equal(filtered.body.total, 4);
    const workspace = await api('records');
    assert.ok(workspace.body.collections.clients.length);
    assert.ok(workspace.body.collections.projects.length);
    assert.ok(workspace.body.collections.quotations.some((r) => r.id === q.id && r.managedQuotation));
    assert.equal((await api(`quotations/${copy.body.quotation.id}`, { method: 'DELETE' })).status, 200);
    assert.equal((await api(`quotations/${copy.body.quotation.id}`)).status, 404);
    const legacy = {
      id: 'LEGACY-TEST',
      quotationId: 'QT-LEGACY-TEST',
      clientId,
      issueDate: payload.quotationDate,
      validityDate: payload.validUntil,
      status: 'Draft',
      items: [{ description: 'Legacy service', qty: 1, unitPrice: 500, gst: 18, discount: 0 }],
    };
    assert.equal(
      (await api('records', { method: 'POST', body: { collection: 'quotations', record: legacy } })).status,
      200,
    );
    const legacyDetails = (await api('quotations/LEGACY-TEST')).body.quotation;
    assert.equal(legacyDetails.legacy, true);
    assert.equal(legacyDetails.grandTotal, 590);
    const legacyPdf = (await api('quotations/LEGACY-TEST/download')).pdf;
    assert.deepEqual((await api('quotations/LEGACY-TEST/download?inline=1')).pdf, legacyPdf);
    const upgraded = await api('quotations/LEGACY-TEST', {
      method: 'PUT',
      body: { ...legacyDetails, expectedRevision: 0 },
    });
    assert.equal(upgraded.status, 200, JSON.stringify(upgraded.body));
    assert.equal(upgraded.body.quotation.revision, 1);
    assert.deepEqual(
      (await api(`quotations/${upgraded.body.quotation.id}/download?revision=0`)).pdf,
      legacyPdf,
    );
    const sameKey = randomUUID();
    const idempotent = await Promise.all(
      [1, 2].map(() => api('quotations', { method: 'POST', body: sample(), key: sameKey })),
    );
    assert.equal(idempotent[0].status, 200);
    assert.equal(idempotent[1].status, 200);
    assert.equal(idempotent[0].body.quotation.id, idempotent[1].body.quotation.id);
    const memberClient = await api('quotations/clients', {
      cookie: member,
      method: 'POST',
      body: { name: 'Member Client', email: 'member-client@example.test' },
    });
    assert.equal(memberClient.status, 200);
    await api('records', {
      cookie: member,
      method: 'POST',
      body: { collection: 'quotations', record: { ...legacy, clientId: memberClient.body.client.id } },
    });
    const memberLegacy = (await api('quotations/LEGACY-TEST', { cookie: member })).body.quotation;
    assert.equal((await api('quotations/LEGACY-TEST/download', { cookie: member })).status, 200);
    const memberUpgrade = await api('quotations/LEGACY-TEST', {
      cookie: member,
      method: 'PUT',
      body: { ...memberLegacy, expectedRevision: 0 },
    });
    assert.equal(memberUpgrade.status, 200, JSON.stringify(memberUpgrade.body));
    assert.notEqual(memberUpgrade.body.quotation.id, upgraded.body.quotation.id);
    assert.equal((await api(`quotations/${memberUpgrade.body.quotation.id}/download`)).status, 404);
    const expiredInput = { ...sample(), quotationDate: '2020-01-01', validUntil: '2020-02-01' };
    const expired = (await api('quotations', { method: 'POST', body: expiredInput, key: randomUUID() })).body
      .quotation;
    assert.equal(expired.effectiveStatus, 'Expired');
    assert.equal(
      (
        await api(`quotations/${expired.id}/status`, {
          method: 'PATCH',
          body: { status: 'Accepted', expectedRevision: 1 },
        })
      ).status,
      400,
    );
    const serviceInput = newQuotation('service', 'Digital Marketing');
    serviceInput.clientId = clientId;
    serviceInput.clientSnapshot = sample().clientSnapshot;
    serviceInput.pricingDetails.services[0].amount = 3000;
    const serviceCreated = await api('quotations', { method: 'POST', body: serviceInput, key: randomUUID() });
    assert.equal(serviceCreated.status, 200, JSON.stringify(serviceCreated.body));
    const serviceQuote = serviceCreated.body.quotation;
    assert.equal(serviceQuote.serviceCategory, 'Digital Marketing');
    assert.match(serviceQuote.quotationNumber, /^EKS\/SRV\/\d{2}\/\d{3,}$/);
    assert.equal(serviceQuote.grandTotal, 3000);
    assert.equal((await api(`quotations/${serviceQuote.id}/download`)).status, 200);
    assert.equal((await api('quotations?service=Digital%20Marketing')).body.total, 1);
    const serviceCopy = await api(`quotations/${serviceQuote.id}/duplicate`, {
      method: 'POST',
      key: randomUUID(),
      body: {},
    });
    assert.equal(serviceCopy.body.quotation.serviceCategory, 'Digital Marketing');
    const memberAccount = await db.collection('users').findOne({ email: 'member@example.test' });
    assert.equal((await api(`auth/users?id=${memberAccount.id}`, { method: 'DELETE' })).status, 200);
    for (const collection of [
      'quotations',
      'quotation_files',
      'quotation_revisions',
      'quotation_events',
      'quotation_email_jobs',
    ])
      assert.equal(await db.collection(collection).countDocuments({ user_id: memberAccount.id }), 0);
  },
);
