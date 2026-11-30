import type { Metadata } from 'next';

import { freeCapacity } from '@/lib/ai/capacity';
import { db } from '@/lib/db/client';
import { zurichTime } from '@/lib/format-time';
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
  const capacity = freeCapacity();
  const available = capacity.links - capacity.cooling.length;
  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <p className={styles.kicker}>Open</p>
      <h1>{BRAND.name} in numbers</h1>
      <p className={styles.dek}>
        What was done here in the last 30 days. One count per day and kind of action; nothing about
        who did it, from where, or on which article.
      </p>
      <section className={styles.section}>
        <h2>Free AI capacity, now</h2>
        <p className={styles.note}>
          Readings and simulations run on free AI models, which allow a number of words a day. This
          is what the server has seen since it last started; it is not a promise.
        </p>
        <p>
          {capacity.links === 0
            ? 'No free AI model is configured on this server.'
            : `${available} of ${capacity.links} free models available (${capacity.providers.join(', ')}).`}
        </p>
        {capacity.cooling.length > 0 && (
          <ul className={styles.list}>
            {capacity.cooling.map((item) => (
              <li key={item.link} className={styles.item}>
                <strong>{item.link}</strong>
                <p className={styles.meta}>At its limit until {zurichTime(item.until)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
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
