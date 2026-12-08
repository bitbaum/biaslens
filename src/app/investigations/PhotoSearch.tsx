'use client';

import { useState } from 'react';

import type { InvestigationImage } from '@/lib/domain/investigation';
import { writeCopy, type WriteCopy } from '@/lib/config/write-copy';

import styles from './investigation.module.css';

/**
 * Finds openly licensed Commons photos; credit and licence come from the file
 * page. Speaks the writer's language when the composer passes its words; the
 * investigation editor, English only, leaves them out.
 */
export function PhotoSearch({
  onPick,
  copy = writeCopy('en'),
}: {
  onPick: (image: InvestigationImage) => void;
  copy?: WriteCopy;
}) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [images, setImages] = useState<InvestigationImage[]>([]);
  async function search() {
    setStatus(copy.photoSearching);
    const response = await fetch('/api/images/search?q=' + encodeURIComponent(q));
    const body = await response.json();
    if (!body.ok) return setStatus(body.error?.message ?? copy.photoFailed);
    setImages(body.images);
    setStatus(body.images.length ? copy.photoFound(body.images.length) : copy.photoNone);
  }
  return (
    <div className={styles.photoSearch}>
      <h3>{copy.photoHeading}</h3>
      <p className={styles.meta}>{copy.photoIntro}</p>
      <form
        className={styles.actions}
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <input
          aria-label={copy.photoSearchLabel}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={copy.photoPlaceholder}
        />
        <button
          type="submit"
          className="bb-button bb-button--secondary"
          disabled={q.trim().length < 3}
        >
          {copy.photoSearch}
        </button>
      </form>
      <p role="status" className={styles.meta}>
        {status}
      </p>
      <div className={styles.photoGrid}>
        {images.map((image) => (
          <figure key={image.src} className={styles.photoPick}>
            {/* eslint-disable-next-line @next/next/no-img-element -- remote, credited source image */}
            <img src={image.src} alt={image.alt} loading="lazy" />
            <figcaption className={styles.meta}>
              {image.credit} · {image.license}
            </figcaption>
            <button
              type="button"
              className="bb-button bb-button--secondary"
              onClick={() => onPick(image)}
            >
              {copy.photoUse}
            </button>
          </figure>
        ))}
      </div>
    </div>
  );
}
