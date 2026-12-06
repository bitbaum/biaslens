import type { Metadata } from 'next';

import { freeCapacity } from '@/lib/ai/capacity';
import { pagesCopy } from '@/lib/config/pages-copy';
import { db } from '@/lib/db/client';
import { zurichTime } from '@/lib/format-time';
import { uiLocale } from '@/lib/i18n/ui-locale';
import { USAGE_EVENTS, usageSummary, type UsageEvent, type UsageSummary } from '@/lib/usage/store';

import { EditorialHead, Numbered, NextStep } from '../_components/editorial/Editorial';
import table from '../_components/editorial/table.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const copy = pagesCopy(await uiLocale()).numbers;
  return { title: copy.title, description: copy.dek };
}

const EVENTS = Object.keys(USAGE_EVENTS) as UsageEvent[];

/** Daily counts of what was done, and nothing about who: a table per question. */
export default async function Numbers() {
  const locale = await uiLocale();
  const copy = pagesCopy(locale).numbers;
  const numberFormat = new Intl.NumberFormat(locale);
  let summary: UsageSummary | null = null;
  if (process.env.DATABASE_URL) summary = await usageSummary(db, 30).catch(() => null);
  const capacity = freeCapacity();
  const available = capacity.links - capacity.cooling.length;
  return (
    <main id="main-content" className="editorial bb-frame">
      <EditorialHead locale={locale} eyebrow={copy.eyebrow} title={copy.title} dek={copy.dek} />

      <Numbered n={1} id="capacity" title={copy.capacityTitle}>
        <p>{copy.capacityText}</p>
        <p>
          <strong>
            {capacity.links === 0
              ? copy.capacityNone
              : `${copy.capacityLine(available, capacity.links)} (${capacity.providers.join(', ')})`}
          </strong>
        </p>
        {capacity.cooling.length > 0 && (
          <table className={table.table}>
            <tbody>
              {capacity.cooling.map((item) => (
                <tr key={item.link}>
                  <th scope="row">{item.link}</th>
                  <td>{copy.cooling(zurichTime(item.until))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Numbered>

      {!summary ? (
        <Numbered n={2} id="totals" title={copy.totalsTitle}>
          <p>{copy.unavailable}</p>
        </Numbered>
      ) : (
        <>
          <Numbered n={2} id="totals" title={copy.totalsTitle}>
            <table className={table.table}>
              <caption>{copy.totalsNote}</caption>
              <tbody>
                {EVENTS.map((event) => (
                  <tr key={event}>
                    <th scope="row">{copy.events[event]}</th>
                    <td className={table.num}>{numberFormat.format(summary.totals[event])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Numbered>
          <Numbered n={3} id="days" title={copy.daysTitle}>
            {summary.days.length === 0 ? (
              <p>{copy.nothing}</p>
            ) : (
              <table className={table.table}>
                <tbody>
                  {summary.days.map(({ day, counts }) => (
                    <tr key={day}>
                      <th scope="row" className={table.num}>
                        {day}
                      </th>
                      <td>
                        {EVENTS.filter((event) => counts[event])
                          .map(
                            (event) =>
                              `${copy.events[event]}: ${numberFormat.format(counts[event] ?? 0)}`,
                          )
                          .join(' · ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Numbered>
        </>
      )}

      <NextStep href="/" label={copy.next} />
    </main>
  );
}
