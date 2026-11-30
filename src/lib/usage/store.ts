/**
 * Usage counts: one number per day and event. Counting must never get in a
 * reader's way, so `count` swallows every failure; and it stores nothing
 * about the reader, so there is nothing to consent to (see /privacy).
 */
import { desc, gte, sql } from 'drizzle-orm';

import { usageDays } from '@/lib/db/schema';
import type { Db } from '@/lib/reports/store';
import { BRAND } from '@/lib/config/brand';

export const USAGE_EVENTS = {
  reading: 'An article examined',
  reading_again: 'A saved reading opened again from its link',
  rewrite: `A rewrite or ${BRAND.name} response written`,
  simulation: 'A labelled simulation of a person or outlet written',
  simulation_own_model: 'A simulation written on a reader’s own model',
  simulation_supplied: 'A simulation written elsewhere and pasted in',
  prompt_copied: 'A prompt taken to another AI app',
  correction: 'A simulation changed by a reader',
  reply: 'A reply made to send',
  article: 'An article published by a writer',
} as const;
export type UsageEvent = keyof typeof USAGE_EVENTS;

export const utcDay = (now = new Date()) => now.toISOString().slice(0, 10);

export async function count(db: Db, event: UsageEvent, now = new Date()): Promise<void> {
  try {
    await db
      .insert(usageDays)
      .values({ day: utcDay(now), event, count: 1 })
      .onConflictDoUpdate({
        target: [usageDays.day, usageDays.event],
        set: { count: sql`${usageDays.count} + 1` },
      });
  } catch {
    /* a count is never worth an error */
  }
}

export interface UsageSummary {
  since: string;
  /** Per event: the total over the period. */
  totals: Record<UsageEvent, number>;
  /** Per day, newest first: every event's count that day. */
  days: { day: string; counts: Partial<Record<UsageEvent, number>> }[];
}

export async function usageSummary(db: Db, days = 30, now = new Date()): Promise<UsageSummary> {
  const since = utcDay(new Date(now.getTime() - (days - 1) * 24 * 60 * 60_000));
  const rows = await db
    .select()
    .from(usageDays)
    .where(gte(usageDays.day, since))
    .orderBy(desc(usageDays.day));
  const totals = Object.fromEntries(Object.keys(USAGE_EVENTS).map((event) => [event, 0])) as Record<
    UsageEvent,
    number
  >;
  const byDay = new Map<string, Partial<Record<UsageEvent, number>>>();
  for (const row of rows) {
    if (!(row.event in USAGE_EVENTS)) continue;
    const event = row.event as UsageEvent;
    totals[event] += row.count;
    byDay.set(row.day, { ...byDay.get(row.day), [event]: row.count });
  }
  return { since, totals, days: [...byDay].map(([day, counts]) => ({ day, counts })) };
}
