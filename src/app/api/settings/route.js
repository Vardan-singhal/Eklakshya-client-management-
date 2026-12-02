import { getDb } from '@/db';
import { ensureSchema, getCurrentUser } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function PUT(request) {
  try {
    await ensureSchema();
    const user = await getCurrentUser();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json().catch(() => ({}));
    if (!body.settings || typeof body.settings !== 'object' || Array.isArray(body.settings)) {
      return Response.json({ error: 'Invalid settings payload.' }, { status: 400 });
    }
    const db = await getDb();
    await db.collection('user_settings').updateOne(
      { user_id: user.id }, { $set: { data: body.settings, updated_at: new Date() } }, { upsert: true },
    );
    return Response.json({ ok: true });
  } catch (error) {
    console.error('settings PUT error', error);
    return Response.json({ error: 'Unable to save settings.' }, { status: 500 });
  }
}
