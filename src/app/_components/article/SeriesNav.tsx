import Link from 'next/link';

import type { SeriesNeighbourhood } from '@/lib/series/catalog';

/** Previous / next in a series, and a link to the series page. */
export function SeriesNav({
  series,
  labels,
}: {
  series: SeriesNeighbourhood;
  labels: { series: string; previous: string; next: string };
}) {
  return (
    <nav className="seriesNav" aria-label={labels.series}>
      <p className="seriesNavTitle">
        <Link href={`/series/${series.slug}`}>{series.title}</Link>
      </p>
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
