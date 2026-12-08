'use client';

import { useState } from 'react';

import styles from './home.module.css';

/**
 * A headline's picture in a fixed 16:10 box. The typographic tile (the
 * outlet's initial on a toned surface) is always underneath; the publisher's
 * picture covers it once it has loaded and removes itself if it fails, so a
 * card never shows a broken image and nothing shifts.
 */
export function CardImage({ src, outlet }: { src: string; outlet: string }) {
  const [state, setState] = useState<'loading' | 'shown' | 'failed'>('loading');
  return (
    <span className={styles.cardMedia} data-state={state}>
      <span className={styles.tile} aria-hidden="true">
        <span className={styles.tileInitial}>{outlet.trim().charAt(0)}</span>
        <span className={styles.tileName}>{outlet}</span>
      </span>
      {state !== 'failed' && (
        // eslint-disable-next-line @next/next/no-img-element -- a passed-through link preview, never optimised or stored
        <img
          className={`photo-treated ${styles.cardPhoto}`}
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={() => setState('shown')}
          onError={() => setState('failed')}
        />
      )}
    </span>
  );
}
