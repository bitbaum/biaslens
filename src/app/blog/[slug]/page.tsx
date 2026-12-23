import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { crossPostUrl } from '@bitbaum/bip-kit';
import { ReadingProgress } from '@bitbaum/bip-kit/react';

import { crosspostedOnOrangeCat, frontmatterFromMeta, orangeCatUrl } from '@/lib/articlekit';
import { BRAND } from '@/lib/config/brand';
import { publicOrigin } from '@/lib/config/origin';
import { pagesCopy } from '@/lib/config/pages-copy';
import { getPublishedPost, listPublishedPosts } from '@/lib/content/blog';
import { uiLocale } from '@/lib/i18n/ui-locale';
import { neighbourhoodOf } from '@/lib/series/catalog';

import { AlsoOnOrangeCat } from '../../_components/article/AlsoOnOrangeCat';
import { ArticleMarkdown } from '../../_components/article/ArticleMarkdown';
import { OriginallyOnOrangeCat } from '../../_components/article/OriginallyOnOrangeCat';
import { SeriesNav } from '../../_components/article/SeriesNav';
import { EnglishOnly } from '../../_components/editorial/Editorial';

import styles from '../blog.module.css';

/** OrangeCat's article composer; it imports a post from its cross-post JSON. */
const ORANGECAT_COMPOSER = 'https://orangecat.ch/articles/new';

export function generateStaticParams() {
  return listPublishedPosts().map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPublishedPost(slug);
  if (!post) return { title: 'Article not found', robots: { index: false, follow: false } };
  const { frontmatter } = frontmatterFromMeta(post.meta, post.title);
  return {
    title: post.title,
    description: post.summary,
    ...(frontmatter.canonicalUrl ? { alternates: { canonical: frontmatter.canonicalUrl } } : {}),
    openGraph: {
      title: post.title,
      description: post.summary,
      type: 'article',
      publishedTime: post.date ? `${post.date}T00:00:00Z` : undefined,
      siteName: BRAND.name,
    },
  };
}

export default async function JournalPost({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getPublishedPost(slug);
  if (!post) notFound();
  const origin = await publicOrigin();
  const locale = await uiLocale();
  const copy = pagesCopy(locale).journal;
  const { frontmatter } = frontmatterFromMeta(post.meta, post.title);
  const series = await neighbourhoodOf(frontmatter.series, `blog:${post.slug}`);
  const orangeCat = orangeCatUrl(frontmatter);

  return (
    <>
      <ReadingProgress />

      <main id="main-content" className={`editorial ${styles.article} bb-frame`}>
        <Link href="/blog" className={styles.back}>
          ← {copy.back}
        </Link>
        <EnglishOnly locale={locale} />
        <article lang="en">
          <header className={styles.articleHead}>
            <p className={styles.eyebrow}>
              {post.tags.join(' / ') || copy.eyebrow} · {post.date} ·{' '}
              {copy.minutes(post.readingMinutes)}
            </p>
            <h1>{post.title}</h1>
            <p>{post.summary}</p>
            <p className={styles.meta}>
              {post.author || copy.editorialDesk} · {BRAND.name}
            </p>
            {orangeCat && frontmatter.canonicalUrl === orangeCat ? (
              <OriginallyOnOrangeCat href={orangeCat} label={copy.originallyOnOrangeCat} />
            ) : crosspostedOnOrangeCat(frontmatter) ? (
              <AlsoOnOrangeCat href={orangeCat} label={copy.alsoOnOrangeCat} />
            ) : null}
          </header>
          <div className={`${styles.articleBody} journalTheme`}>
            <ArticleMarkdown markdown={post.body} charts="strict" />
          </div>
        </article>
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
        <footer className={styles.articleFooter}>
          <a href={crossPostUrl(ORANGECAT_COMPOSER, `${origin}/api/blog/${slug}`)} rel="noreferrer">
            {copy.crossPost} →
          </a>
          <Link href="/methodology">{copy.method} →</Link>
          <Link href="/blog">{copy.back} →</Link>
        </footer>
      </main>
    </>
  );
}
