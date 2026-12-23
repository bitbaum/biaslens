import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ReadingProgress } from '@bitbaum/bip-kit/react';

import { getSession } from '@/lib/auth';
import { orangeCatUrl, type ArticleFrontmatter } from '@/lib/articlekit';
import { authorBylines } from '@/lib/authors/load';
import { authorPath } from '@/lib/authors/profile';
import { BRAND } from '@/lib/config/brand';
import { featureEnabled } from '@/lib/config/features';
import { pagesCopy } from '@/lib/config/pages-copy';
import { zurichTime } from '@/lib/format-time';
import { PUBLIC_ID } from '@/lib/reports/store';
import { readingMinutes } from '@/lib/writing/input';
import { listComments } from '@/lib/writing/comments';
import { db } from '@/lib/db/client';
import { loadResponses, loadWrittenArticle } from '@/lib/writing/load';
import { neighbourhoodOf } from '@/lib/series/catalog';

import { uiLocale } from '@/lib/i18n/ui-locale';

import { AlsoOnOrangeCat } from '../../_components/article/AlsoOnOrangeCat';
import { ArticleMarkdown } from '../../_components/article/ArticleMarkdown';
import { OriginallyOnOrangeCat } from '../../_components/article/OriginallyOnOrangeCat';
import { SeriesNav } from '../../_components/article/SeriesNav';
import { AuthorName } from '../../_components/author/AuthorName';
import { ArticleActions } from './ArticleActions';
import { ArticleEnding } from './ArticleEnding';
import { Comments } from './Comments';
import styles from './article.module.css';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const article = PUBLIC_ID.test(id) ? await loadWrittenArticle(id) : null;
  if (!article) return { title: 'Article not found', robots: { index: false } };
  const published = article.status === 'published';
  const byline = (await authorBylines([article.authorId])).get(article.authorId);
  return {
    title: article.title,
    description: article.excerpt,
    robots: { index: published && !!BRAND.siteOrigin },
    alternates: {
      canonical:
        article.canonicalUrl ??
        (BRAND.siteOrigin ? `${BRAND.siteOrigin}/articles/${id}` : undefined),
    },
    openGraph: {
      title: article.title,
      description: article.excerpt,
      type: 'article',
      publishedTime: article.publishedAt?.toISOString(),
      authors: [byline?.displayName ?? article.authorName],
      siteName: BRAND.name,
    },
    twitter: { card: 'summary_large_image', title: article.title, description: article.excerpt },
  };
}

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

export default async function WrittenArticlePage({ params }: Props) {
  const { id } = await params;
  if (!PUBLIC_ID.test(id)) notFound();
  const [article, responses, session] = await Promise.all([
    loadWrittenArticle(id),
    loadResponses(id),
    getSession(),
  ]);
  if (!article) notFound();
  const [parent, comments] = await Promise.all([
    article.respondToId ? loadWrittenArticle(article.respondToId) : null,
    article.status === 'published' && process.env.DATABASE_URL ? listComments(db, article.id) : [],
  ]);
  // FEATURE_AUTHOR_PROFILE: empty while it is off, and every byline reads as before.
  const bylines = await authorBylines([
    article.authorId,
    ...(parent ? [parent.authorId] : []),
    ...responses.map((r) => r.authorId),
  ]);
  const owner = session?.user.id === article.authorId;
  const url = BRAND.siteOrigin ? `${BRAND.siteOrigin}/articles/${article.id}` : null;
  const locale = await uiLocale();
  const copy = pagesCopy(locale).journal;
  const series = await neighbourhoodOf(article.seriesSlug, `article:${article.id}`);
  const showOrangeCat = Boolean(article.crosspost?.some((target) => target.site === 'orangecat'));
  const orangeCat = showOrangeCat
    ? orangeCatUrl({
        title: article.title,
        date: null,
        summary: null,
        author: null,
        tags: [],
        series: article.seriesSlug,
        seriesTitle: article.seriesTitle,
        seriesOrder: article.seriesOrder,
        canonicalUrl: article.canonicalUrl,
        crosspost: article.crosspost ?? [],
        published: article.status === 'published',
        extra: {},
      } satisfies ArticleFrontmatter)
    : null;

  return (
    <>
      <ReadingProgress />
      <main id="main-content" className={`bb-frame ${styles.page}`}>
        <Link href="/articles" className={styles.back}>
          ← All articles
        </Link>
        <article>
          <header className={styles.head}>
            <p className={styles.kicker}>
              {article.status === 'draft'
                ? 'Draft · only you can see this'
                : parent
                  ? 'Response'
                  : article.sourceTitle
                    ? 'About a headline'
                    : 'Article'}
            </p>
            <h1>{article.title}</h1>
            <p className={styles.byline}>
              <strong>
                <AuthorName
                  authorId={article.authorId}
                  name={article.authorName}
                  bylines={bylines}
                />
              </strong>
              {article.publishedAt ? ` · ${zurichTime(article.publishedAt.toISOString())}` : ''}
              {` · ${readingMinutes(article.body)} min read`}
              {article.updatedAt.getTime() - (article.publishedAt?.getTime() ?? 0) > 60_000
                ? ` · edited ${zurichTime(article.updatedAt.toISOString())}`
                : ''}
            </p>
            {parent && (
              <p className={styles.context}>
                In response to <Link href={`/articles/${parent.id}`}>{parent.title}</Link> by{' '}
                <AuthorName authorId={parent.authorId} name={parent.authorName} bylines={bylines} />
              </p>
            )}
            {article.sourceUrl && (
              <p className={styles.context}>
                About:{' '}
                <a href={article.sourceUrl} rel="noreferrer">
                  {article.sourceTitle ?? article.sourceUrl}
                </a>{' '}
                <span className={styles.meta}>({hostOf(article.sourceUrl)})</span>
              </p>
            )}
          </header>
          <ArticleActions
            id={article.id}
            title={article.title}
            url={url}
            owner={owner}
            published={article.status === 'published'}
            reportId={article.reportId}
            language={locale}
          />
          {article.canonicalUrl &&
          orangeCatUrl({
            title: article.title,
            date: null,
            summary: null,
            author: null,
            tags: [],
            series: article.seriesSlug,
            seriesTitle: article.seriesTitle,
            seriesOrder: article.seriesOrder,
            canonicalUrl: article.canonicalUrl,
            crosspost: article.crosspost ?? [],
            published: article.status === 'published',
            extra: {},
          }) ? (
            <OriginallyOnOrangeCat href={article.canonicalUrl} label={copy.originallyOnOrangeCat} />
          ) : showOrangeCat ? (
            <AlsoOnOrangeCat href={orangeCat} label={copy.alsoOnOrangeCat} />
          ) : null}
          <div className={`${styles.body} journalTheme`}>
            <ArticleMarkdown markdown={article.body} charts="lenient" />
          </div>
          {series ? (
            <SeriesNav
              series={series}
              labels={{
                partOf: copy.seriesPartOf,
                previous: copy.seriesPrevious,
                next: copy.seriesNext,
              }}
            />
          ) : null}
          {featureEnabled('articleActions') && (
            <ArticleEnding
              stored={article.actions}
              language={locale}
              context={{
                articleId: article.id,
                sourceUrl: article.sourceUrl,
                sourceTitle: article.sourceTitle,
                published: article.status === 'published',
                authorPath: bylines.get(article.authorId)
                  ? authorPath(bylines.get(article.authorId)!.handle)
                  : null,
                today: new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Zurich' }),
              }}
            />
          )}
        </article>

        <section className={styles.responses} aria-labelledby="responses-heading">
          <h2 id="responses-heading">
            {responses.length === 0
              ? 'No responses yet'
              : `${responses.length} ${responses.length === 1 ? 'response' : 'responses'}`}
          </h2>
          {responses.length > 0 && (
            <ul className="bb-list">
              {responses.map((r) => (
                <li key={r.id} className={styles.response}>
                  <h3>
                    <Link href={`/articles/${r.id}`}>{r.title}</Link>
                  </h3>
                  {r.excerpt && <p>{r.excerpt}</p>}
                  <p className={styles.meta}>
                    <AuthorName authorId={r.authorId} name={r.authorName} bylines={bylines} />
                    {r.publishedAt ? ` · ${zurichTime(r.publishedAt.toISOString())}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {article.status === 'published' && (
            <div className={styles.actions}>
              <Link
                className="bb-button bb-button--primary"
                href={`/write?respondTo=${article.id}`}
              >
                Write a response
              </Link>
            </div>
          )}
        </section>
        {article.status === 'published' && (
          <Comments
            articleId={article.id}
            articleAuthorId={article.authorId}
            viewer={session ? { id: session.user.id, name: session.user.name } : null}
            initial={comments.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() }))}
          />
        )}
      </main>
    </>
  );
}
