import Link from 'next/link';
import { ArticleBody, ReadingProgress } from '@bitbaum/bip-kit/react';

import { PROJECT_LINKS, ROUTES } from '@/lib/config/routes';
import { getWhitepaper } from '@/lib/content/whitepaper';
import { uiLocale } from '@/lib/i18n/ui-locale';

import { EnglishOnly } from '../_components/editorial/Editorial';

import styles from '../blog/blog.module.css';

export const metadata = {
  title: 'Technical white paper',
  description:
    'The evidence model, review protocol, evaluation requirements and limits of open investigation.',
};

export default async function WhitepaperPage() {
  const locale = await uiLocale();
  const paper = getWhitepaper();
  if (!paper) throw new Error('The reviewed technical white paper is missing.');
  return (
    <>
      <ReadingProgress />

      <main id="main-content" className={`editorial ${styles.article} bb-frame`} lang="en">
        <div lang={locale}>
          <EnglishOnly locale={locale} />
        </div>
        <Link className={styles.back} href={ROUTES.methodology}>
          ← Explore the method
        </Link>
        <article>
          <header className={styles.articleHead}>
            <p className={styles.eyebrow}>Technical white paper / Working draft / {paper.date}</p>
            <h1>{paper.title}</h1>
            <p>{paper.summary}</p>
          </header>
          <div className={`${styles.articleBody} journalTheme`}>
            <ArticleBody blocks={paper.blocks} />
          </div>
        </article>
        <footer className={styles.articleFooter}>
          <a href={PROJECT_LINKS.challenge}>Challenge this specification →</a>
          <Link href={ROUTES.development}>Follow the development →</Link>
        </footer>
      </main>
    </>
  );
}
