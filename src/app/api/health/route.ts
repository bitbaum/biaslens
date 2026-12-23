import { liveHealth } from '@/lib/health/live';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET() {
  const health = liveHealth();
  return Response.json(
    {
      service: health.service,
      stage: health.stage,
      status: health.status,
      checks: health.checks,
      note: health.note,
      // The commit this build was made from (next.config.ts), so a live check can confirm the release.
      commit: health.commit,
      accounts: health.accounts,
      // Which free providers have a key, and which models are at a rate limit until when.
      freeAi: health.freeAi,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    },
  );
}
