import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { pagesCopy } from '@/lib/config/pages-copy';
import { uiLocale } from '@/lib/i18n/ui-locale';
import { getSeries } from '@/lib/series/catalog';

import { EnglishOnly } from '../../_components/editorial/Editorial';
import styles from '../../blog/blog.module.css';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const series = await getSeries(slug);
  if (!series) return { title: 'Series not found', robots: { index: false } };
  return { title: series.title, description: series.items[0]?.summary ?? series.title };
}

/** Articles in one series, in reading order. */
export default async function SeriesPage({ params }: Props) {
  const { slug } = await params;
  const series = await getSeries(slug);
  if (!series) notFound();
  const locale = await uiLocale();
  const copy = pagesCopy(locale).journal;

  return (
    <main id="main-content" className={`editorial bb-frame ${styles.page}`}>
      <Link href="/blog" className={styles.back}>
        ← {copy.back}
      </Link>
      <EnglishOnly locale={locale} />
      <header className={styles.hero}>
        <p className={styles.eyebrow}>{copy.seriesEyebrow}</p>
        <h1>{series.title}</h1>
        <p className={styles.lead}>{copy.seriesDek}</p>
      </header>
      <ol className={styles.list}>
        {series.items.map((item, index) => (
          <li key={item.key}>
            <p className={styles.meta}>
              {copy.seriesPart(index + 1)}
              {item.date ? ` · ${item.date}` : ''}
            </p>
            <Link href={item.href}>
              <h2>{item.title}</h2>
            </Link>
            {item.summary ? <p>{item.summary}</p> : null}
          </li>
        ))}
      </ol>
    </main>
  );
}
