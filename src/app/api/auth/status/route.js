import { countUsers, getCurrentUser } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [user, total] = await Promise.all([getCurrentUser(), countUsers()]);
    return Response.json({
      authenticated: Boolean(user),
      setupRequired: total === 0,
      user: user ? { id: user.id, name: user.name, email: user.email, role: user.role } : null,
    });
  } catch {
    return Response.json({
      error: 'Unable to connect to your workspace. Please try again in a moment.',
    }, { status: 503 });
  }
}
