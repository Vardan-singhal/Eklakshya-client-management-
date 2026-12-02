import { getDb } from '@/db';
import {
  clearFailures,
  clientIp,
  createSession,
  ensureSchema,
  isRateLimited,
  recordFailure,
  verifyPassword,
} from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    await ensureSchema();
    const key = `login:${clientIp(request)}`;
    if (isRateLimited(key)) {
      return Response.json(
        { error: 'Too many failed attempts. Please wait 10 minutes before trying again.' },
        { status: 429 },
      );
    }
    const body = await request.json().catch(() => ({}));
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!email || !password) {
      return Response.json({ error: 'Email and password are required.' }, { status: 400 });
    }

    const db = await getDb();
    const user = await db.collection('users').findOne({ email });
    if (!user || !verifyPassword(password, user.password_hash)) {
      recordFailure(key);
      return Response.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    clearFailures(key);
    await db.collection('users').updateOne({ _id: user.id }, { $set: { last_login_at: new Date() } });
    await createSession(user.id, request);
    return Response.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    console.error('login error', error);
    return Response.json({ error: 'Unable to sign in right now.' }, { status: 500 });
  }
}
