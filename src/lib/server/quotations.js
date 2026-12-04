import { randomUUID } from 'node:crypto';
import { Binary } from 'mongodb';
import { getDb, withTransaction } from '@/db';
import {
  validateQuotation,
  newQuotation,
  clientSnapshot,
  calculateQuotation,
  effectiveStatus,
  normalizeWhatsApp,
  shareMessage,
  emailDraft,
  QuotationError,
  today,
  validEmail,
  quotationLabel,
} from '@/lib/quotations/model.mjs';
import { renderQuotationPdf } from './quotation-pdf.mjs';
import { sendQuotationEmail, smtpConfigured } from './quotation-email.mjs';

const error = (message, status = 400) => {
  throw new QuotationError(message, status);
};
const filter = (userId, id) => ({ _id: id, user_id: userId });
const filename = (q, revision = q.revision) =>
  `${q.quotationNumber.replace(/[^a-zA-Z0-9_-]/g, '-')}-r${revision}.pdf`;
const publicQuote = (q) => {
  const { _id, user_id, requestKey, ...result } = q;
  return { ...result, id: _id || q.id, effectiveStatus: effectiveStatus(q) };
};
const event = (q, type, details = {}) => ({
  _id: randomUUID(),
  user_id: q.user_id,
  quotationId: q._id,
  revision: q.revision,
  type,
  details,
  createdAt: new Date().toISOString(),
});

function legacyQuote(record, clients) {
  const old = record.data;
  if (
    ['catalogue', 'website', 'service'].includes(old.quotationType) &&
    old.pricingDetails &&
    old.clientSnapshot
  ) {
    try {
      const validated = validateQuotation(old);
      return {
        ...validated,
        _id: old.id,
        user_id: record.user_id,
        quotationNumber: old.quotationNumber || old.quotationId || old.id,
        legacy: true,
        revision: 0,
        createdAt: old.createdAt || validated.quotationDate,
        updatedAt: old.updatedAt || validated.quotationDate,
      };
    } catch {
      /* Older or incomplete imports can still use the legacy item conversion below. */
    }
  }
  const client = clients.find((c) => c.id === old.clientId);
  const q = newQuotation('website');
  q.clientId = old.clientId || '';
  q.clientSnapshot = clientSnapshot(client);
  q.quotationDate = old.issueDate || today();
  q.validUntil = old.validityDate || q.validUntil;
  q.status = ['Draft', 'Sent', 'Accepted', 'Rejected', 'Expired'].includes(old.status) ? old.status : 'Draft';
  q.sections.paymentTerms = old.paymentTerms || q.sections.paymentTerms;
  q.sections.acceptance = old.termsAndConditions || q.sections.acceptance;
  q.pricingDetails.services = (old.items || []).map((item) => ({
    description: item.description || item.name || 'Service',
    amount:
      Math.max(0, (Number(item.qty) || 0) * (Number(item.unitPrice) || 0) - (Number(item.discount) || 0)) *
      (1 + (Number(item.gst) || 0) / 100),
    mode: 'Paid',
  }));
  if (!q.pricingDetails.services.length)
    q.pricingDetails.services = newQuotation('website').pricingDetails.services;
  const totals = calculateQuotation(q);
  return {
    ...q,
    ...totals,
    totals,
    _id: old.id,
    user_id: record.user_id,
    quotationNumber: old.quotationId || old.id,
    legacy: true,
    revision: 0,
    createdAt: old.createdAt || q.quotationDate,
    updatedAt: old.updatedAt || q.quotationDate,
  };
}
async function findQuote(db, userId, id) {
  const found = await db.collection('quotations').findOne(filter(userId, id));
  if (found) return found;
  const legacy = await db
    .collection('records')
    .findOne({ user_id: userId, collection: 'quotations', record_id: id });
  if (!legacy) error('Quotation not found.', 404);
  const client = await db
    .collection('records')
    .findOne({ user_id: userId, collection: 'clients', record_id: legacy.data.clientId });
  return legacyQuote(legacy, client ? [client.data] : []);
}
async function clientExists(db, userId, id) {
  if (!(await db.collection('records').findOne({ user_id: userId, collection: 'clients', record_id: id })))
    error('Select an existing client from your workspace.');
}
async function nextNumber(db, type, quotationDate) {
  const prefix = `EKS/${type === 'catalogue' ? 'CAT' : type === 'website' ? 'WEB' : 'SRV'}/${quotationDate.slice(5, 7)}`;
  // No year in the requested display format: retain each month's counter across years.
  const counter = await db
    .collection('quotation_counters')
    .findOneAndUpdate({ _id: prefix }, { $inc: { sequence: 1 } }, { upsert: true, returnDocument: 'after' });
  return `${prefix}/${String(counter.sequence).padStart(3, '0')}`;
}
function mirror(q) {
  return {
    ...publicQuote(q),
    quotationId: q.quotationNumber,
    issueDate: q.quotationDate,
    validityDate: q.validUntil,
    revision: q.revision,
    managedQuotation: true,
    items: [
      {
        description: quotationLabel(q),
        qty: 1,
        unitPrice: q.grandTotal,
        discount: 0,
        gst: 0,
      },
    ],
  };
}
async function persistRevision(db, session, q, pdf, action) {
  const options = { session };
  const key = `${q.user_id}:${q._id}:${q.revision}`;
  await db.collection('quotation_revisions').insertOne(
    {
      _id: key,
      user_id: q.user_id,
      quotationId: q._id,
      revision: q.revision,
      createdAt: q.updatedAt,
      snapshot: q,
    },
    options,
  );
  await db.collection('quotation_files').insertOne(
    {
      _id: key,
      user_id: q.user_id,
      quotationId: q._id,
      revision: q.revision,
      filename: filename(q),
      pdf: new Binary(pdf),
      createdAt: q.updatedAt,
    },
    options,
  );
  await db.collection('quotation_events').insertMany([event(q, action), event(q, 'pdf_generated')], options);
  await db
    .collection('records')
    .updateOne(
      { user_id: q.user_id, collection: 'quotations', record_id: q._id },
      { $set: { data: mirror(q), updated_at: new Date() } },
      { ...options, upsert: true },
    );
}
export async function listQuotations(userId, params) {
  const db = await getDb();
  const [current, oldRows, clientRows] = await Promise.all([
    db
      .collection('quotations')
      .find(
        { user_id: userId },
        {
          projection: {
            quotationNumber: 1,
            quotationType: 1,
            serviceCategory: 1,
            clientSnapshot: 1,
            clientId: 1,
            quotationDate: 1,
            validUntil: 1,
            status: 1,
            revision: 1,
            createdAt: 1,
            updatedAt: 1,
            grandTotal: 1,
          },
        },
      )
      .sort({ createdAt: -1 })
      .toArray(),
    db
      .collection('records')
      .find({ user_id: userId, collection: 'quotations', 'data.managedQuotation': { $ne: true } })
      .toArray(),
    db.collection('records').find({ user_id: userId, collection: 'clients' }).toArray(),
  ]);
  const ids = new Set(current.map((q) => q._id));
  const all = [
    ...current,
    ...oldRows
      .filter((q) => !ids.has(q.record_id))
      .map((q) =>
        legacyQuote(
          q,
          clientRows.map((c) => c.data),
        ),
      ),
  ].map(publicQuote);
  const counts = { Total: all.length, Draft: 0, Sent: 0, Accepted: 0, Rejected: 0, Expired: 0 };
  all.forEach((q) => {
    counts[q.effectiveStatus] = (counts[q.effectiveStatus] || 0) + 1;
  });
  const search = (params.get('search') || '').toLowerCase().slice(0, 200);
  const type = params.get('type'),
    status = params.get('status'),
    from = params.get('from'),
    to = params.get('to');
  let rows = all.filter(
    (q) =>
      (!type || q.quotationType === type) &&
      (!params.get('service') ||
        (q.serviceCategory || newQuotation(q.quotationType).serviceCategory) === params.get('service')) &&
      (!status || q.effectiveStatus === status) &&
      (!from || q.quotationDate >= from) &&
      (!to || q.quotationDate <= to) &&
      (!search ||
        `${q.quotationNumber} ${q.serviceCategory || ''} ${q.clientSnapshot.name} ${q.clientSnapshot.company}`
          .toLowerCase()
          .includes(search)),
  );
  const sort = params.get('sort') === 'amount' ? 'grandTotal' : 'quotationDate';
  const direction = params.get('direction') === 'asc' ? 1 : -1;
  rows.sort(
    (a, b) => direction * (sort === 'grandTotal' ? a[sort] - b[sort] : a[sort].localeCompare(b[sort])),
  );
  const pageSize = Math.min(100, Math.max(1, Number(params.get('pageSize')) || 10));
  const page = Math.max(1, Math.min(Math.ceil(rows.length / pageSize) || 1, Number(params.get('page')) || 1));
  return {
    quotations: rows.slice((page - 1) * pageSize, page * pageSize),
    total: rows.length,
    page,
    pageSize,
    counts,
    smtpConfigured: smtpConfigured(),
  };
}
export async function quotationDetails(userId, id) {
  const db = await getDb(),
    q = await findQuote(db, userId, id);
  const [revisions, history] = await Promise.all([
    db
      .collection('quotation_revisions')
      .find({ user_id: userId, quotationId: id }, { projection: { snapshot: 0 } })
      .sort({ revision: -1 })
      .toArray(),
    db
      .collection('quotation_events')
      .find({ user_id: userId, quotationId: id })
      .sort({ createdAt: -1 })
      .limit(300)
      .toArray(),
  ]);
  return {
    quotation: publicQuote(q),
    revisions,
    history,
    emailDraft: emailDraft(q),
    smtpConfigured: smtpConfigured(),
  };
}
export async function createQuotation(userId, input, requestKey) {
  const q = validateQuotation(input),
    db = await getDb();
  if (!/^[\w-]{16,100}$/.test(requestKey || '')) error('A valid submission key is required.');
  const existing = await db.collection('quotations').findOne({ user_id: userId, requestKey });
  if (existing) return publicQuote(existing);
  await clientExists(db, userId, q.clientId);
  const settings = await db.collection('user_settings').findOne({ user_id: userId });
  const business = settings?.data?.business || {};
  const branding = {
    tagline: 'Website Development & Digital Solutions',
    ...Object.fromEntries(
      ['email', 'phone', 'address', 'website', 'gstin']
        .filter((key) => typeof business[key] === 'string')
        .map((key) => [key, business[key].slice(0, 500)]),
    ),
  };
  const now = new Date().toISOString();
  const quotation = {
    ...q,
    _id: randomUUID(),
    user_id: userId,
    requestKey,
    quotationNumber: await nextNumber(db, q.quotationType, q.quotationDate),
    revision: 1,
    createdAt: now,
    updatedAt: now,
    branding,
  };
  const pdf = await renderQuotationPdf(quotation);
  try {
    await withTransaction(async (db, session) => {
      await db.collection('quotations').insertOne(quotation, { session });
      await persistRevision(db, session, quotation, pdf, 'created');
    });
  } catch (e) {
    if (e.code === 11000) {
      const saved = await db.collection('quotations').findOne({ user_id: userId, requestKey });
      if (saved) return publicQuote(saved);
    }
    throw e;
  }
  return publicQuote(quotation);
}
export async function editQuotation(userId, id, input) {
  const validated = validateQuotation(input),
    db = await getDb(),
    previous = await findQuote(db, userId, id);
  if (input.expectedRevision !== previous.revision)
    error('This quotation changed. Reload it before saving.', 409);
  await clientExists(db, userId, validated.clientId);
  if (!previous.legacy && previous.quotationType !== validated.quotationType)
    error('Create a new quotation to change its type.');
  const updated = {
    ...previous,
    ...validated,
    _id: previous.legacy ? randomUUID() : previous._id,
    legacy: false,
    quotationNumber: previous.legacy
      ? await nextNumber(db, validated.quotationType, validated.quotationDate)
      : previous.quotationNumber,
    revision: previous.revision + 1,
    updatedAt: new Date().toISOString(),
  };
  const pdf = await renderQuotationPdf(updated);
  const archived = previous.legacy
    ? await db.collection('quotation_revisions').findOne({ user_id: userId, quotationId: id, revision: 0 })
    : null;
  const originalPdf = previous.legacy && !archived ? await renderQuotationPdf(previous) : null;
  await withTransaction(async (db, session) => {
    if (previous.legacy) {
      const legacy = await db
        .collection('records')
        .findOne({ user_id: userId, collection: 'quotations', record_id: id }, { session });
      if (!legacy || legacy.data.managedQuotation)
        error('This quotation changed. Reload it before saving.', 409);
      await db.collection('quotations').insertOne(updated, { session });
      if (!archived) await persistRevision(db, session, previous, originalPdf, 'legacy_archived');
    } else {
      const result = await db
        .collection('quotations')
        .replaceOne({ ...filter(userId, id), revision: input.expectedRevision }, updated, { session });
      if (!result.matchedCount) error('This quotation changed. Reload it before saving.', 409);
    }
    await persistRevision(db, session, updated, pdf, 'edited');
    if (previous.legacy) {
      for (const collection of ['quotation_revisions', 'quotation_files', 'quotation_events'])
        await db
          .collection(collection)
          .updateMany(
            { user_id: userId, quotationId: id },
            { $set: { quotationId: updated._id } },
            { session },
          );
      await db
        .collection('records')
        .deleteOne({ user_id: userId, collection: 'quotations', record_id: id }, { session });
    }
  });
  return publicQuote(updated);
}
export async function downloadQuotation(userId, id, revision, inline = false) {
  const db = await getDb(),
    q = await findQuote(db, userId, id);
  if (q.legacy) {
    const legacyFilter = { user_id: userId, quotationId: id, revision: 0 };
    if (!(await db.collection('quotation_files').findOne(legacyFilter))) {
      const pdf = await renderQuotationPdf(q),
        key = `${userId}:${id}:0`;
      await withTransaction(async (db, session) => {
        const saved = await db.collection('quotation_files').updateOne(
          { _id: key, user_id: userId },
          {
            $setOnInsert: {
              quotationId: id,
              revision: 0,
              filename: filename(q, 0),
              pdf: new Binary(pdf),
              createdAt: new Date().toISOString(),
            },
          },
          { upsert: true, session },
        );
        await db.collection('quotation_revisions').updateOne(
          { _id: key, user_id: userId },
          {
            $setOnInsert: {
              quotationId: id,
              revision: 0,
              snapshot: q,
              createdAt: new Date().toISOString(),
            },
          },
          { upsert: true, session },
        );
        if (saved.upsertedCount)
          await db.collection('quotation_events').insertOne(event(q, 'pdf_generated'), { session });
      });
    }
  }
  const version = revision == null ? q.revision : Number(revision);
  if (!Number.isInteger(version) || version < 0) error('Invalid PDF revision.');
  const file = await db
    .collection('quotation_files')
    .findOne({ user_id: userId, quotationId: id, revision: version });
  if (!file) error('PDF revision not found.', 404);
  if (!inline)
    await db.collection('quotation_events').insertOne(event({ ...q, revision: version }, 'downloaded'));
  return { pdf: Buffer.from(file.pdf.buffer), filename: file.filename };
}
export async function quotationAction(userId, id, action, input, requestKey) {
  const db = await getDb(),
    q = await findQuote(db, userId, id);
  if (action === 'duplicate')
    return {
      quotation: await createQuotation(
        userId,
        {
          ...q,
          status: 'Draft',
          quotationDate: today(),
          validUntil: newQuotation(q.quotationType).validUntil,
          internalNotes: `Duplicated from ${q.quotationNumber}\n${q.internalNotes || ''}`,
        },
        requestKey,
      ),
    };
  if (action === 'status') {
    if (!['Draft', 'Sent', 'Accepted', 'Rejected', 'Expired'].includes(input.status))
      error('Invalid quotation status.');
    if (input.expectedRevision !== q.revision)
      error('This quotation changed. Reload before changing status.', 409);
    if (input.status === 'Accepted' && effectiveStatus(q) === 'Expired')
      error('Extend the validity before accepting an expired quotation.');
    const updated = await editQuotation(userId, id, {
      ...q,
      status: input.status,
      expectedRevision: q.revision,
    });
    await db.collection('quotation_events').insertOne(
      event({ ...q, _id: updated.id, revision: updated.revision }, 'status_changed', {
        from: q.status,
        to: input.status,
      }),
    );
    return { quotation: updated };
  }
  if (action === 'generate-pdf') {
    const file = await downloadQuotation(userId, id, undefined, true);
    return {
      revision: q.revision,
      filename: file.filename,
      url: `/api/quotations/${encodeURIComponent(id)}/download?inline=1&revision=${q.revision}`,
    };
  }
  if (action === 'share-whatsapp') {
    const number = normalizeWhatsApp(q.clientSnapshot.whatsapp);
    await db.collection('quotation_events').insertOne(
      event(q, 'whatsapp_share_initiated', {
        channel: 'whatsapp',
        number,
        outcome: 'initiated',
        deliveryConfirmed: false,
      }),
    );
    return {
      url: `https://wa.me/${number}?text=${encodeURIComponent(shareMessage(q))}`,
      outcome: 'initiated',
      message: 'Chat prepared. Attach the downloaded PDF and send it manually.',
    };
  }
  if (action === 'share-email') {
    if (q.legacy) error('Save this legacy quotation before emailing it.');
    if (input.expectedRevision !== q.revision)
      error('The quotation changed. Review the latest revision before sending.', 409);
    if (!/^[\w-]{16,100}$/.test(requestKey || '')) error('A valid email submission key is required.');
    if (typeof input.to !== 'string' || typeof input.subject !== 'string' || typeof input.body !== 'string')
      error('Provide a recipient, subject and message.');
    const sendId = `${userId}:${id}:${requestKey}`;
    const prior = await db.collection('quotation_email_jobs').findOne({ _id: sendId });
    if (prior?.outcome === 'smtp_accepted')
      return {
        outcome: prior.outcome,
        message: 'Email already accepted by SMTP. Delivery is not confirmed.',
      };
    if (prior)
      error('This email attempt has already started. Review quotation history before retrying.', 409);
    const recent = await db
      .collection('quotation_email_jobs')
      .countDocuments({ user_id: userId, createdAt: { $gte: new Date(Date.now() - 60000).toISOString() } });
    if (recent >= 5) error('Please wait a minute before sending more emails.', 429);
    if (!smtpConfigured()) error('Email is not configured. Ask the administrator to configure SMTP.', 503);
    const file = await downloadQuotation(userId, id, q.revision, true);
    try {
      await db.collection('quotation_email_jobs').insertOne({
        _id: sendId,
        user_id: userId,
        quotationId: id,
        revision: q.revision,
        outcome: 'started',
        createdAt: new Date().toISOString(),
      });
    } catch (e) {
      if (e.code === 11000) error('This email attempt has already started.', 409);
      throw e;
    }
    let result;
    try {
      result = await sendQuotationEmail({ ...input, pdf: file.pdf, filename: file.filename });
    } catch (e) {
      await db
        .collection('quotation_email_jobs')
        .updateOne({ _id: sendId }, { $set: { outcome: 'failed_or_unconfirmed' } });
      await db.collection('quotation_events').insertOne(
        event(q, 'email_failed_or_unconfirmed', {
          channel: 'email',
          to: input.to,
          outcome: 'failed_or_unconfirmed',
          deliveryConfirmed: false,
        }),
      );
      throw e;
    }
    await db.collection('quotation_email_jobs').updateOne({ _id: sendId }, { $set: result });
    await db
      .collection('quotation_events')
      .insertOne(
        event(q, 'email_sent', { channel: 'email', to: input.to, ...result, deliveryConfirmed: false }),
      );
    return { ...result, message: 'Email accepted by SMTP. Recipient delivery is not confirmed.' };
  }
  error('Action not found.', 404);
}
export async function deleteQuotation(userId, id) {
  const db = await getDb();
  await findQuote(db, userId, id);
  await withTransaction(async (db, session) => {
    await db.collection('quotations').deleteOne(filter(userId, id), { session });
    for (const collection of [
      'quotation_revisions',
      'quotation_files',
      'quotation_events',
      'quotation_email_jobs',
    ])
      await db.collection(collection).deleteMany({ user_id: userId, quotationId: id }, { session });
    await db
      .collection('records')
      .deleteOne({ user_id: userId, collection: 'quotations', record_id: id }, { session });
  });
}
export async function createQuotationClient(userId, input) {
  if (!input || typeof input.name !== 'string' || !input.name.trim()) error('Client name is required.');
  const allowed = [
    'name',
    'company',
    'contactPerson',
    'phone',
    'altPhone',
    'email',
    'website',
    'gstin',
    'address',
    'city',
    'state',
    'pincode',
    'businessIndustry',
    'businessDescription',
    'requirements',
    'notes',
    'importantNotes',
    'acquisitionSource',
    'registrationDate',
    'communicationPreference',
  ];
  const data = Object.fromEntries(
    allowed.map((key) => [key, typeof input[key] === 'string' ? input[key].trim().slice(0, 8000) : '']),
  );
  if (data.email && !validEmail(data.email)) error('Provide a valid client email.');
  const phone = data.phone ? normalizeWhatsApp(data.phone) : '';
  return withTransaction(async (db, session) => {
    // Serialize quotation-driven client creation so concurrent submissions deduplicate.
    await db
      .collection('quotation_counters')
      .updateOne({ _id: `client-lock:${userId}` }, { $inc: { sequence: 1 } }, { upsert: true, session });
    const rows = await db
      .collection('records')
      .find({ user_id: userId, collection: 'clients' }, { session })
      .toArray();
    const existing = rows.find(
      ({ data: c }) =>
        (data.email && c.email?.toLowerCase() === data.email.toLowerCase()) ||
        (phone &&
          (() => {
            try {
              return normalizeWhatsApp(c.phone) === phone;
            } catch {
              return false;
            }
          })()) ||
        (c.name?.trim().toLowerCase() === data.name.toLowerCase() &&
          (c.company || '').trim().toLowerCase() === data.company.toLowerCase()),
    );
    if (existing) return { client: existing.data, existing: true };
    const client = {
      ...data,
      id: `CL-${randomUUID()}`,
      status: 'Active',
      tags: Array.isArray(input.tags) ? input.tags.filter((t) => typeof t === 'string').slice(0, 30) : [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await db.collection('records').insertOne(
      {
        user_id: userId,
        collection: 'clients',
        record_id: client.id,
        data: client,
        updated_at: new Date(),
      },
      { session },
    );
    return { client, existing: false };
  });
}
