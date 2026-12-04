import { randomUUID } from 'node:crypto';
import { getDb, withTransaction } from '@/db';
import { ensureSchema, getCurrentUser, hashPassword, isValidEmail, publicUser, verifyPassword } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  await ensureSchema();
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getDb();
  const users = await db.collection('users').find().sort({ created_at: 1 }).toArray();
  return Response.json({ users: users.map(publicUser) });
}

export async function PATCH(request) {
  await ensureSchema();
  const current = await getCurrentUser();
  if (!current) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const targetId = body.id == null ? current.id : String(body.id);
  const newPassword = String(body.newPassword || '');
  const currentPassword = String(body.currentPassword || '');

  if (newPassword.length < 8) {
    return Response.json({ error: 'New password must be at least 8 characters.' }, { status: 400 });
  }
  if (targetId !== current.id && current.role !== 'owner') {
    return Response.json({ error: 'Only the owner can change other passwords.' }, { status: 403 });
  }

  const db = await getDb();
  const target = await db.collection('users').findOne({ _id: targetId });
  if (!target) return Response.json({ error: 'User not found.' }, { status: 404 });

  if (targetId === current.id) {
    if (!verifyPassword(currentPassword, target.password_hash)) {
      return Response.json({ error: 'Current password is incorrect.' }, { status: 401 });
    }
  }

  await db.collection('users').updateOne({ _id: targetId }, { $set: { password_hash: hashPassword(newPassword) } });
  if (targetId !== current.id) {
    await db.collection('sessions').deleteMany({ user_id: targetId });
  }
  return Response.json({ ok: true });
}

export async function DELETE(request) {
  await ensureSchema();
  const current = await getCurrentUser();
  if (!current) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  if (current.role !== 'owner') return Response.json({ error: 'Owner access required.' }, { status: 403 });
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return Response.json({ error: 'User id is required.' }, { status: 400 });
  if (id === current.id) {
    return Response.json({ error: 'You cannot remove your own account.' }, { status: 400 });
  }
  await withTransaction(async (db, session) => {
    await db.collection('sessions').deleteMany({ user_id: id }, { session });
    await db.collection('records').deleteMany({ user_id: id }, { session });
    await db.collection('user_settings').deleteMany({ user_id: id }, { session });
    for (const collection of ['quotations', 'quotation_revisions', 'quotation_files', 'quotation_events', 'quotation_email_jobs']) {
      await db.collection(collection).deleteMany({ user_id: id }, { session });
    }
    await db.collection('users').deleteOne({ _id: id }, { session });
  });
  return Response.json({ ok: true });
}

export async function POST(request) {
  // Convenience alias so the settings screen can create users through one route.
  await ensureSchema();
  const current = await getCurrentUser();
  if (!current || current.role !== 'owner') {
    return Response.json({ error: 'Only the owner can create users.' }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const role = body.role === 'owner' ? 'owner' : 'member';
  if (!name || !isValidEmail(email) || password.length < 8) {
    return Response.json({ error: 'Provide a name, valid email and 8+ character password.' }, { status: 400 });
  }
  const db = await getDb();
  const id = randomUUID();
  const user = { id, name, email, role, created_at: new Date(), last_login_at: null };
  try {
    await db.collection('users').insertOne({ _id: id, ...user, password_hash: hashPassword(password) });
  } catch (error) {
    if (error.code === 11000) return Response.json({ error: 'Email already in use.' }, { status: 409 });
    throw error;
  }
  return Response.json({ user }, { status: 201 });
}
