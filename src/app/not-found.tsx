import Link from 'next/link';

import { pagesCopy } from '@/lib/config/pages-copy';
import { siteCopy } from '@/lib/config/site-copy';
import { photo } from '@/lib/content/photos';
import { uiLocale } from '@/lib/i18n/ui-locale';

import { Photo } from './_components/photo/Photo';
import styles from './not-found.module.css';

/** One sentence, one button, one picture. */
export default async function NotFound() {
  const locale = await uiLocale();
  const copy = pagesCopy(locale).notFound;
  const site = siteCopy(locale);
  const picture = photo('monkBySea');
  return (
    <main id="main-content" className={`editorial bb-frame ${styles.page}`}>
      <div className={styles.text}>
        <h1 className={styles.title}>{copy.title}</h1>
        <p className={styles.dek}>{copy.text}</p>
        <p>
          <Link className="bb-button bb-button--primary" href="/">
            {copy.home}
          </Link>
        </p>
      </div>
      <figure className={styles.figure}>
        <span className={styles.frame}>
          <Photo
            id="monkBySea"
            alt={site.photos.monkBySea}
            sizes="(max-width: 47.999rem) 100vw, 50vw"
            fill
          />
        </span>
        <figcaption className={styles.caption}>
          <a href={picture.source}>
            {site.credit(picture.title, picture.author, picture.year, picture.license)}
          </a>
        </figcaption>
      </figure>
    </main>
  );
}
