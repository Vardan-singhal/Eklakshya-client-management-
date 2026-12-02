import { ensureSchema, getCurrentUser } from '@/lib/server/auth';
import { clearAll, replaceAll, seedDemo } from '@/lib/server/seed';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    await ensureSchema();
    const user = await getCurrentUser();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const action = body.action;

    if (action === 'reset-demo') {
      await seedDemo(user.id);
      return Response.json({ ok: true });
    }
    if (action === 'clear') {
      await clearAll(user.id);
      return Response.json({ ok: true });
    }
    if (action === 'import') {
      const snapshot = body.snapshot;
      if (!snapshot || typeof snapshot !== 'object' || !snapshot.data) {
        return Response.json({ error: 'Invalid backup file.' }, { status: 400 });
      }
      await replaceAll(user.id, snapshot.data, snapshot.settings || null);
      return Response.json({ ok: true });
    }
    return Response.json({ error: 'Unknown action.' }, { status: 400 });
  } catch (error) {
    console.error('data POST error', error);
    return Response.json({ error: 'Operation failed.' }, { status: 500 });
  }
}
