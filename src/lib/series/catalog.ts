/**
 * Series membership across journal posts (filesystem frontmatter) and written
 * articles (stored columns). Order is series_order, then date, then title.
 */
import { frontmatterFromMeta } from '@/lib/articlekit';
import { listPublishedPosts } from '@/lib/content/blog';
import { db } from '@/lib/db/client';
import { listPublishedSeriesArticles } from '@/lib/writing/store';

export interface SeriesItem {
  key: string;
  title: string;
  href: string;
  date: string | null;
  order: number | null;
  summary: string | null;
}

export interface SeriesRecord {
  slug: string;
  title: string;
  items: SeriesItem[];
}

export interface SeriesNeighbourhood {
  slug: string;
  title: string;
  items: SeriesItem[];
  current: string;
  previous: SeriesItem | null;
  next: SeriesItem | null;
}

function titleFromSlug(slug: string): string {
  return slug
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function compareItems(a: SeriesItem, b: SeriesItem): number {
  if (a.order !== null && b.order !== null && a.order !== b.order) return a.order - b.order;
  if (a.order !== null && b.order === null) return -1;
  if (a.order === null && b.order !== null) return 1;
  if (a.date && b.date && a.date !== b.date) return a.date.localeCompare(b.date);
  return a.title.localeCompare(b.title);
}

function journalItems(): { slug: string; title: string | null; item: SeriesItem }[] {
  return listPublishedPosts().flatMap((post) => {
    const { frontmatter } = frontmatterFromMeta(post.meta, post.title);
    if (!frontmatter.series) return [];
    return [
      {
        slug: frontmatter.series,
        title: frontmatter.seriesTitle,
        item: {
          key: `blog:${post.slug}`,
          title: post.title,
          href: `/blog/${post.slug}`,
          date: post.date || frontmatter.date,
          order: frontmatter.seriesOrder,
          summary: post.summary,
        },
      },
    ];
  });
}

async function writtenItems(): Promise<{ slug: string; title: string | null; item: SeriesItem }[]> {
  if (!process.env.DATABASE_URL) return [];
  const rows = await listPublishedSeriesArticles(db).catch(() => []);
  return rows.flatMap((row) => {
    if (!row.seriesSlug) return [];
    return [
      {
        slug: row.seriesSlug,
        title: row.seriesTitle,
        item: {
          key: `article:${row.id}`,
          title: row.title,
          href: `/articles/${row.id}`,
          date: row.publishedAt ? row.publishedAt.toISOString().slice(0, 10) : null,
          order: row.seriesOrder,
          summary: row.excerpt,
        },
      },
    ];
  });
}

async function allMemberships() {
  return [...journalItems(), ...(await writtenItems())];
}

export async function listSeries(): Promise<SeriesRecord[]> {
  const groups = new Map<string, SeriesRecord>();
  for (const row of await allMemberships()) {
    const current = groups.get(row.slug) ?? {
      slug: row.slug,
      title: row.title || titleFromSlug(row.slug),
      items: [],
    };
    if (row.title) current.title = row.title;
    current.items.push(row.item);
    groups.set(row.slug, current);
  }
  return [...groups.values()]
    .map((series) => ({ ...series, items: [...series.items].sort(compareItems) }))
    .sort((a, b) => a.title.localeCompare(b.title));
}

export async function getSeries(slug: string): Promise<SeriesRecord | null> {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  return (await listSeries()).find((series) => series.slug === slug) ?? null;
}

export async function neighbourhoodOf(
  seriesSlug: string | null,
  key: string,
): Promise<SeriesNeighbourhood | null> {
  if (!seriesSlug) return null;
  const series = await getSeries(seriesSlug);
  if (!series) return null;
  const index = series.items.findIndex((item) => item.key === key);
  if (index < 0) return null;
  return {
    slug: series.slug,
    title: series.title,
    items: series.items,
    current: key,
    previous: series.items[index - 1] ?? null,
    next: series.items[index + 1] ?? null,
  };
}
