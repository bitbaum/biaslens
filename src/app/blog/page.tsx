import type { Metadata } from 'next';
import Link from 'next/link';

import { pagesCopy } from '@/lib/config/pages-copy';
import { listPublishedPosts } from '@/lib/content/blog';
import { uiLocale } from '@/lib/i18n/ui-locale';

import { EditorialHead, EnglishOnly } from '../_components/editorial/Editorial';
import styles from './blog.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const copy = pagesCopy(await uiLocale()).journal;
  return { title: copy.title, description: copy.dek };
}

/** The journal: the newest article large, the rest as a list. The articles are written in English. */
export default async function JournalPage() {
  const locale = await uiLocale();
  const copy = pagesCopy(locale).journal;
  const posts = listPublishedPosts();
  const [latest, ...rest] = posts;
  const meta = (post: (typeof posts)[number]) =>
    [post.date, copy.minutes(post.readingMinutes), post.tags.join(' / ')]
      .filter(Boolean)
      .join(' · ');

  return (
    <main id="main-content" className={`editorial bb-frame ${styles.page}`}>
      <EditorialHead locale={locale} eyebrow={copy.eyebrow} title={copy.title} dek={copy.dek}>
        <EnglishOnly locale={locale} />
      </EditorialHead>
      {!latest ? (
        <p className={styles.empty}>{copy.empty}</p>
      ) : (
        <>
          <article className={styles.latest} lang="en">
            <p className={styles.eyebrow} lang={locale}>
              {copy.latest}
            </p>
            <Link href={`/blog/${latest.slug}`}>
              <h2>{latest.title}</h2>
              <p>{latest.summary}</p>
              <span className={styles.meta}>{meta(latest)}</span>
            </Link>
          </article>
          {rest.length > 0 && (
            <ol className={styles.list} lang="en">
              {rest.map((post) => (
                <li key={post.slug}>
                  <Link href={`/blog/${post.slug}`}>
                    <span className={styles.meta}>{meta(post)}</span>
                    <h2>{post.title}</h2>
                    <p>{post.summary}</p>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </main>
  );
}
