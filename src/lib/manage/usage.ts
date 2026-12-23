/** Who has an account and what is done here, for the Numbers screen (@bitbaum/adminkit/numbers). */
import { gte } from 'drizzle-orm';
import { accountUsage } from '@bitbaum/accountkit/auth/usage';
import type { UsageFacts } from '@bitbaum/adminkit/numbers';

import { usageDays } from '@/lib/db/schema';
import type { Db } from '@/lib/reports/store';
import { USAGE_EVENTS, utcDay, type UsageEvent } from '@/lib/usage/store';

const DAY = 24 * 60 * 60_000;

/**
 * People come from the account tables. Acts come from the daily counts, which
 * by design hold nothing about who did them (the privacy page says so), so
 * they carry no person.
 */
export async function usageFacts(
  db: Db,
  run: Parameters<typeof accountUsage>[0],
  now = new Date(),
): Promise<UsageFacts> {
  const [accounts, rows] = await Promise.all([
    accountUsage(run),
    db
      .select()
      .from(usageDays)
      .where(gte(usageDays.day, utcDay(new Date(now.getTime() - 61 * DAY)))),
  ]);
  return {
    ...accounts,
    use: rows
      .filter((row) => row.event in USAGE_EVENTS)
      .map((row) => ({
        actor: null,
        day: row.day,
        what: USAGE_EVENTS[row.event as UsageEvent],
        times: row.count,
      })),
  };
}
