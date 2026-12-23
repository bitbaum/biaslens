import Link from 'next/link';

import type { SeriesNeighbourhood } from '@/lib/series/catalog';

/** Series card: the series name, every published piece, and previous/next. */
export function SeriesNav({
  series,
  labels,
}: {
  series: SeriesNeighbourhood;
  labels: { partOf: string; previous: string; next: string };
}) {
  return (
    <nav className="seriesNav" aria-label={labels.partOf}>
      <p className="seriesNavTitle">
        {labels.partOf} <Link href={`/series/${series.slug}`}>{series.title}</Link>
      </p>
      <ol className="seriesNavList">
        {series.items.map((item) => (
          <li key={item.key}>
            {item.key === series.current ? (
              <span aria-current="page">{item.title}</span>
            ) : (
              <Link href={item.href}>{item.title}</Link>
            )}
          </li>
        ))}
      </ol>
      <div className="seriesNavRow">
        {series.previous ? (
          <Link href={series.previous.href}>
            <span>{labels.previous}</span>
            {series.previous.title}
          </Link>
        ) : (
          <span />
        )}
        {series.next ? (
          <Link href={series.next.href} className="seriesNavNext">
            <span>{labels.next}</span>
            {series.next.title}
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
