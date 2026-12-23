/** What the back office reads and changes: suggestions, readings, accounts. */
import { and, count, desc, eq, gte, inArray, ne } from 'drizzle-orm';
import { user } from '@bitbaum/accountkit/auth/schema';

import { jobs, profileSuggestions } from '@/lib/db/schema';
import type { CheckedSource, SuggestionState } from '@/lib/entities/suggest';
import type { Db } from '@/lib/reports/store';

const DAY = 24 * 60 * 60_000;

/** Suggestions nobody published: the ones waiting first, each with its sources as they were read. */
export async function suggestions(db: Db, limit = 100) {
  const rows = await db
    .select()
    .from(profileSuggestions)
    .where(ne(profileSuggestions.state, 'published' satisfies SuggestionState))
    // 'received' sorts after 'declined', so descending puts what waits first.
    .orderBy(desc(profileSuggestions.state), desc(profileSuggestions.updatedAt))
    .limit(limit);
  return rows.map((row) => ({ ...row, sources: row.sources as CheckedSource[] }));
}

/** Decline a suggestion, or take that back. A published one is left alone. */
export async function decideSuggestion(db: Db, id: string, declined: boolean): Promise<boolean> {
  const from: SuggestionState = declined ? 'received' : 'declined';
  const to: SuggestionState = declined ? 'declined' : 'received';
  const changed = await db
    .update(profileSuggestions)
    .set({ state: to })
    .where(and(eq(profileSuggestions.id, id), eq(profileSuggestions.state, from)))
    .returning({ id: profileSuggestions.id });
  return changed.length > 0;
}

/** How the model work of the last day ended. */
export async function workLastDay(db: Db, now = new Date()) {
  const rows = await db
    .select({ state: jobs.state, n: count() })
    .from(jobs)
    .where(
      and(
        gte(jobs.createdAt, new Date(now.getTime() - DAY)),
        inArray(jobs.state, ['done', 'failed']),
      ),
    )
    .groupBy(jobs.state);
  const of = (state: string) => rows.find((row) => row.state === state)?.n ?? 0;
  return { done: of('done'), failed: of('failed') };
}

/** Accounts made in the last seven days, and in the seven before. */
export async function newAccounts(db: Db, now = new Date()) {
  const since = async (days: number) => {
    const [row] = await db
      .select({ n: count() })
      .from(user)
      .where(gte(user.createdAt, new Date(now.getTime() - days * DAY)));
    return row?.n ?? 0;
  };
  const [week, fortnight, [all]] = await Promise.all([
    since(7),
    since(14),
    db.select({ n: count() }).from(user),
  ]);
  return { now: week, before: fortnight - week, all: all?.n ?? 0 };
}

/** Articles examined in the last 7 days, today included, and in the days before. */
export function readingsPerWeek(
  days: { day: string; counts: { reading?: number } }[],
  now = new Date(),
) {
  const since = new Date(now.getTime() - 6 * DAY).toISOString().slice(0, 10);
  const sum = (recent: boolean) =>
    days
      .filter((row) => row.day >= since === recent)
      .reduce((total, row) => total + (row.counts.reading ?? 0), 0);
  return { current: sum(true), previous: sum(false) };
}
