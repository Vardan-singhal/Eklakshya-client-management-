import { getCurrentUser } from '@/lib/server/auth';
import { QuotationError } from '@/lib/quotations/model.mjs';
import {
  listQuotations,
  quotationDetails,
  createQuotation,
  editQuotation,
  downloadQuotation,
  quotationAction,
  deleteQuotation,
  createQuotationClient,
} from '@/lib/server/quotations';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function handle(request, context) {
  try {
    const user = await getCurrentUser();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const { path = [] } = await context.params;
    const [id, action] = path;
    const method = request.method;
    const url = new URL(request.url);
    const key = request.headers.get('Idempotency-Key');
    if (path.length > 2) throw new QuotationError('Not found.', 404);
    let body = {};
    if (['POST', 'PUT', 'PATCH'].includes(method)) {
      const raw = await request.text();
      if (raw.length > 250000) throw new QuotationError('Quotation payload is too large.', 413);
      try {
        body = raw ? JSON.parse(raw) : {};
      } catch {
        throw new QuotationError('Invalid JSON.');
      }
      if (!body || typeof body !== 'object' || Array.isArray(body))
        throw new QuotationError('Provide a JSON object.');
    }
    let result;
    if (!id && method === 'GET') result = await listQuotations(user.id, url.searchParams);
    else if (!id && method === 'POST') result = { quotation: await createQuotation(user.id, body, key) };
    else if (id === 'clients' && !action && method === 'POST')
      result = await createQuotationClient(user.id, body);
    else if (id && !action && method === 'GET') result = await quotationDetails(user.id, id);
    else if (id && !action && method === 'PUT')
      result = { quotation: await editQuotation(user.id, id, body) };
    else if (id && !action && method === 'DELETE') {
      await deleteQuotation(user.id, id);
      result = { ok: true };
    } else if (id && action === 'download' && method === 'GET') {
      const inline = url.searchParams.get('inline') === '1';
      const file = await downloadQuotation(user.id, id, url.searchParams.get('revision'), inline);
      return new Response(new Uint8Array(file.pdf), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${file.filename}"`,
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "frame-ancestors 'self'",
          'X-Frame-Options': 'SAMEORIGIN',
        },
      });
    } else if (
      id &&
      ((method === 'POST' &&
        ['generate-pdf', 'share-email', 'share-whatsapp', 'duplicate'].includes(action)) ||
        (method === 'PATCH' && action === 'status'))
    )
      result = await quotationAction(user.id, id, action, body, key);
    else throw new QuotationError('Not found.', 404);
    return Response.json(result, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    if (!(e instanceof QuotationError))
      console.error('Quotation request failed', { name: e.name, code: e.code });
    return Response.json(
      {
        error:
          e instanceof QuotationError
            ? e.message
            : 'Unable to complete this quotation request. Please try again.',
      },
      { status: e instanceof QuotationError ? e.status : 500 },
    );
  }
}
export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
