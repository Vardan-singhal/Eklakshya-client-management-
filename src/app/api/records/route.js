import { getDb } from '@/db';
import { ensureSchema, getCurrentUser } from '@/lib/server/auth';
import { COLLECTIONS } from '@/services/storage';

export const dynamic = 'force-dynamic';

const ALLOWED = new Set(COLLECTIONS);

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) return null;
  return user;
}

export async function GET() {
  try {
    await ensureSchema();
    const user = await requireUser();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const db = await getDb();
    const rows = await db.collection('records').find({ user_id: user.id }).sort({ _id: 1 }).toArray();
    const collections = {};
    COLLECTIONS.forEach((c) => {
      collections[c] = [];
    });
    rows.forEach((row) => {
      if (!collections[row.collection]) collections[row.collection] = [];
      collections[row.collection].push(row.data);
    });

    const settings = await db.collection('user_settings').findOne({ user_id: user.id });
    return Response.json({
      collections,
      settings: settings?.data || null,
    });
  } catch (error) {
    console.error('records GET error', error);
    return Response.json({ error: 'Unable to load your data.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    await ensureSchema();
    const user = await requireUser();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const { collection, record } = body;
    if (!ALLOWED.has(collection) || !record || typeof record !== 'object' || Array.isArray(record) || !record.id) {
      return Response.json({ error: 'Invalid record payload.' }, { status: 400 });
    }
    const db = await getDb();
    if (collection === 'quotations' && (record.managedQuotation || await db.collection('quotations').findOne({ _id: String(record.id), user_id: user.id }))) {
      return Response.json({ error: 'Use the quotation module to change this quotation.' }, { status: 409 });
    }
    await db.collection('records').updateOne(
      { user_id: user.id, collection, record_id: String(record.id) },
      { $set: { data: record, updated_at: new Date() } }, { upsert: true },
    );
    return Response.json({ ok: true });
  } catch (error) {
    console.error('records POST error', error);
    return Response.json({ error: 'Unable to save the record.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    await ensureSchema();
    const user = await requireUser();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const { collection, id, patch } = body;
    if (!ALLOWED.has(collection) || !id || !patch || typeof patch !== 'object' || Array.isArray(patch)) {
      return Response.json({ error: 'Invalid update payload.' }, { status: 400 });
    }
    const db = await getDb();
    if (collection === 'quotations' && (patch.managedQuotation || await db.collection('quotations').findOne({ _id: String(id), user_id: user.id }))) {
      return Response.json({ error: 'Use the quotation module to change this quotation.' }, { status: 409 });
    }
    // Literal values prevent imported JSON from becoming MongoDB expressions.
    await db.collection('records').updateOne(
      { user_id: user.id, collection, record_id: String(id) },
      [{ $set: { data: { $mergeObjects: ['$data', { $literal: patch }] }, updated_at: '$$NOW' } }],
    );
    return Response.json({ ok: true });
  } catch (error) {
    console.error('records PATCH error', error);
    return Response.json({ error: 'Unable to update the record.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    await ensureSchema();
    const user = await requireUser();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const url = new URL(request.url);
    let collection = url.searchParams.get('collection');
    let ids = url.searchParams.get('id') ? [url.searchParams.get('id')] : [];
    if (!collection || !ids.length) {
      const body = await request.json().catch(() => ({}));
      collection = body.collection;
      ids = Array.isArray(body.ids) ? body.ids : [];
    }
    if (!ALLOWED.has(collection) || !ids.length) {
      return Response.json({ error: 'Nothing to delete.' }, { status: 400 });
    }
    const db = await getDb();
    if (collection === 'quotations' && await db.collection('quotations').findOne({ _id: { $in: ids.map(String) }, user_id: user.id })) {
      return Response.json({ error: 'Use the quotation module to delete this quotation.' }, { status: 409 });
    }
    await db.collection('records').deleteMany({ user_id: user.id, collection, record_id: { $in: ids.map(String) } });
    return Response.json({ ok: true });
  } catch (error) {
    console.error('records DELETE error', error);
    return Response.json({ error: 'Unable to delete the record.' }, { status: 500 });
  }
}
