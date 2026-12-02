import { randomUUID } from 'node:crypto';
import { getDb, withTransaction } from '@/db';
import {
  countUsers,
  createSession,
  ensureSchema,
  getCurrentUser,
  hashPassword,
  isValidEmail,
} from '@/lib/server/auth';
import { seedDemo } from '@/lib/server/seed';

export const dynamic = 'force-dynamic';

/**
 * First run: creates the owner account and seeds the sample workspace.
 * Afterwards only a signed-in owner may create additional accounts.
 */
export async function POST(request) {
  try {
    await ensureSchema();
    const body = await request.json().catch(() => ({}));
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const requestedRole = body.role === 'owner' ? 'owner' : 'member';

    if (!name) return Response.json({ error: 'Name is required.' }, { status: 400 });
    if (!isValidEmail(email)) return Response.json({ error: 'Enter a valid email address.' }, { status: 400 });
    if (password.length < 8) {
      return Response.json({ error: 'Password must be at least 8 characters.' }, { status: 400 });
    }

    const total = await countUsers();
    const isSetup = total === 0;
    if (!isSetup) {
      const current = await getCurrentUser();
      if (!current || current.role !== 'owner') {
        return Response.json({ error: 'Only the account owner can create users.' }, { status: 403 });
      }
    }

    const db = await getDb();
    if (await db.collection('users').findOne({ email })) {
      return Response.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }

    const role = isSetup ? 'owner' : requestedRole;
    const id = randomUUID();
    const user = { id, name, email, role };
    await withTransaction(async (database, session) => {
      await database.collection('users').insertOne({
        _id: id, ...user, password_hash: hashPassword(password),
        created_at: new Date(), last_login_at: new Date(),
        ...(isSetup ? { initial_owner: true } : {}),
      }, { session });
      if (isSetup) await seedDemo(id, session);
    });

    if (isSetup) {
      await createSession(user.id, request);
    }

    return Response.json({ user, setup: isSetup }, { status: 201 });
  } catch (error) {
    if (error.code === 11000) return Response.json({ error: 'Email already in use or workspace setup already completed.' }, { status: 409 });
    console.error('register error', error);
    return Response.json({ error: 'Unable to create the account.' }, { status: 500 });
  }
}
