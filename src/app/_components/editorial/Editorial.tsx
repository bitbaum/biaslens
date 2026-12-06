import Link from 'next/link';
import type { ReactNode } from 'react';

import type { OutputLanguage } from '@/lib/config/languages';
import { siteCopy } from '@/lib/config/site-copy';
import { photo, type PhotoId } from '@/lib/content/photos';

import { Photo } from '../photo/Photo';
import styles from './editorial.module.css';

/**
 * The opening of every public page (editorial direction, design-contract.md):
 * a small eyebrow, the serif title, one sentence, at most one action, and,
 * when the page has one, its photograph with a quiet credit.
 */
export function EditorialHead({
  locale,
  eyebrow,
  title,
  dek,
  action,
  picture,
  children,
}: {
  locale: OutputLanguage;
  eyebrow: string;
  title: string;
  dek: string;
  action?: { href: string; label: string; primary?: boolean };
  picture?: PhotoId;
  children?: ReactNode;
}) {
  const site = siteCopy(locale);
  return (
    <header className={`${styles.head} ${picture ? styles.withPicture : ''}`}>
      <div className={styles.headText}>
        <p className={styles.eyebrow}>{eyebrow}</p>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.dek}>{dek}</p>
        {action && (
          <p className={styles.action}>
            <Link
              className={`bb-button ${action.primary ? 'bb-button--primary' : 'bb-button--secondary'}`}
              href={action.href}
            >
              {action.label}
            </Link>
          </p>
        )}
        {children}
      </div>
      {picture && <Figure locale={locale} id={picture} alt={site.photos[picture]} priority />}
    </header>
  );
}

/** A photograph with its credit underneath, from the registry. */
export function Figure({
  locale,
  id,
  alt,
  priority = false,
}: {
  locale: OutputLanguage;
  id: PhotoId;
  alt: string;
  priority?: boolean;
}) {
  const p = photo(id);
  return (
    <figure className={styles.figure}>
      <span className={styles.frame}>
        <Photo
          id={id}
          alt={alt}
          sizes="(max-width: 47.999rem) 100vw, 40vw"
          priority={priority}
          fill
        />
      </span>
      <figcaption className={styles.caption}>
        <a href={p.source}>{siteCopy(locale).credit(p.title, p.author, p.year, p.license)}</a>
      </figcaption>
    </figure>
  );
}

/** A numbered section: the number and title hang on a hairline, the body reads at a calm measure. */
export function Numbered({
  n,
  id,
  title,
  children,
}: {
  n: number;
  id?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.numbered} id={id} aria-labelledby={id ? `${id}-title` : undefined}>
      <p className={styles.number} aria-hidden="true">
        {String(n).padStart(2, '0')}
      </p>
      <div className={styles.body}>
        <h2 id={id ? `${id}-title` : undefined} className={styles.sectionTitle}>
          {title}
        </h2>
        {children}
      </div>
    </section>
  );
}

/** "This page is in English.", in the reader's language, above a page that is only in English. */
export function EnglishOnly({ locale }: { locale: OutputLanguage }) {
  if (locale === 'en') return null;
  return (
    <p className={styles.englishOnly} role="note">
      {siteCopy(locale).lang.englishOnly}
    </p>
  );
}

/** The one next step at the end of a page. */
export function NextStep({ href, label }: { href: string; label: string }) {
  return (
    <p className={styles.next}>
      <Link className="bb-button bb-button--primary" href={href}>
        {label}
      </Link>
    </p>
  );
}
