import { originAllowed } from '@/lib/api/guard';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db/client';
import { deleteReport, PUBLIC_ID } from '@/lib/reports/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };
// `code` is what the page words in the reader's language; `message` is the English fallback.
const fail = (code: string, message: string, status: number) =>
  Response.json({ ok: false, error: { code, message } }, { status });

/** Delete a reading. Only the signed-in account whose examination made it may. */
export async function DELETE(request: Request, { params }: Context) {
  const { id } = await params;
  if (!originAllowed(request)) return fail('ORIGIN_DENIED', 'Request origin is not allowed.', 403);
  if (!PUBLIC_ID.test(id)) return fail('UNKNOWN_READING', 'Unknown reading.', 404);
  if (!process.env.DATABASE_URL)
    return fail('NOT_CONFIGURED', 'Saved readings are not available here.', 503);
  const auth = await requireUser(request);
  if (auth.response) return auth.response;
  const outcome = await deleteReport(db, id, auth.user.id);
  if (outcome.ok) return Response.json({ ok: true });
  return outcome.reason === 'not_found'
    ? fail('UNKNOWN_READING', 'Unknown reading.', 404)
    : fail('NOT_AUTHOR', 'Only the person who made this reading can delete it.', 403);
}
