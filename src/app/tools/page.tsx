import type { Metadata } from 'next';
import Link from 'next/link';

import { pagesCopy } from '@/lib/config/pages-copy';
import { uiLocale } from '@/lib/i18n/ui-locale';
import type { PhotoId } from '@/lib/content/photos';
import { siteCopy } from '@/lib/config/site-copy';

import { EditorialHead, NextStep } from '../_components/editorial/Editorial';
import { Photo } from '../_components/photo/Photo';
import styles from './tools.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const copy = pagesCopy(await uiLocale()).tools;
  return { title: copy.title, description: copy.dek };
}

/**
 * The tools for questions longer than one article. They stay where they are
 * (/explore, /investigations, /debates); this page replaces the old
 * /workspace hub, which listed the same tools, and the footer links here.
 */
export default async function Tools() {
  const locale = await uiLocale();
  const copy = pagesCopy(locale).tools;
  const site = siteCopy(locale);
  const tools: { href: string; title: string; text: string; photo: PhotoId }[] = [
    {
      href: '/investigations',
      title: copy.investigations,
      text: copy.investigationsText,
      photo: 'readingRoom',
    },
    { href: '/explore', title: copy.explore, text: copy.exploreText, photo: 'linotype' },
    { href: '/debates', title: copy.debates, text: copy.debatesText, photo: 'pressRoom' },
  ];
  return (
    <main id="main-content" className={`editorial bb-frame ${styles.page}`}>
      <EditorialHead locale={locale} eyebrow={copy.eyebrow} title={copy.title} dek={copy.dek} />
      <ul className={styles.list}>
        {tools.map((tool) => (
          <li key={tool.href}>
            <Link href={tool.href} className={styles.tool}>
              <span className={styles.media}>
                <Photo
                  id={tool.photo}
                  alt={site.photos[tool.photo]}
                  sizes="(max-width: 47.999rem) 100vw, 33vw"
                  fill
                />
              </span>
              <span className={styles.title}>{tool.title}</span>
              <span className={styles.text}>{tool.text}</span>
            </Link>
          </li>
        ))}
      </ul>
      <NextStep href="/" label={copy.next} />
    </main>
  );
}
