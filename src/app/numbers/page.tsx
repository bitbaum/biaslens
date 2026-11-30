import type { Metadata } from 'next';

import { db } from '@/lib/db/client';
import { USAGE_EVENTS, usageSummary, type UsageEvent, type UsageSummary } from '@/lib/usage/store';

import styles from '../who/who.module.css';
import { BRAND } from '@/lib/config/brand';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: `${BRAND.name} in numbers`,
  description: `How much ${BRAND.name} is used: daily counts of what was done, and nothing about who.`,
};

const EVENTS = Object.keys(USAGE_EVENTS) as UsageEvent[];

export default async function Numbers() {
  let summary: UsageSummary | null = null;
  if (process.env.DATABASE_URL) summary = await usageSummary(db, 30).catch(() => null);
  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <p className={styles.kicker}>Open</p>
      <h1>{BRAND.name} in numbers</h1>
      <p className={styles.dek}>
        What was done here in the last 30 days. One count per day and kind of action; nothing about
        who did it, from where, or on which article.
      </p>
      {!summary ? (
        <p className={styles.note}>The numbers cannot be read right now.</p>
      ) : (
        <>
          <section className={styles.section}>
            <h2>Last 30 days</h2>
            <p className={styles.note}>
              Counting started on 29 November 2026; earlier use is not in these numbers. Days are
              UTC.
            </p>
            <dl className={styles.facts}>
              {EVENTS.map((event) => (
                <div key={event}>
                  <dt>{USAGE_EVENTS[event]}</dt>
                  <dd>{summary.totals[event].toLocaleString('en-GB')}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className={styles.section}>
            <h2>By day</h2>
            {summary.days.length === 0 ? (
              <p className={styles.meta}>Nothing counted yet.</p>
            ) : (
              <ul className={styles.list}>
                {summary.days.map(({ day, counts }) => (
                  <li key={day} className={styles.item}>
                    <strong>{day}</strong>
                    <p className={styles.meta}>
                      {EVENTS.filter((event) => counts[event])
                        .map((event) => `${USAGE_EVENTS[event]}: ${counts[event]}`)
                        .join(' · ')}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}
