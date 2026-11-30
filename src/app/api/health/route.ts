import { authStatus } from '@/lib/auth';
import { freeCapacity } from '@/lib/ai/capacity';
import { assessBetaReadiness } from '@/lib/health/readiness';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET() {
  return Response.json(
    {
      ...assessBetaReadiness(process.env),
      accounts: authStatus(),
      // Which free providers have a key, and which models are at a rate limit until when.
      freeAi: freeCapacity(process.env),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    },
  );
}
