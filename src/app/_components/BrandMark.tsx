import Image from 'next/image';

import { BRAND } from '@/lib/config/brand';

import styles from './Chrome.module.css';

/**
 * The wordmark: the lens (two overlapping rings, drawn in the theme's ink and
 * accent, so it reads in light and in dark and is never a white fill on a
 * light page) and the product's name from BRAND. A deployment that sets its
 * own logo (`NEXT_PUBLIC_PRODUCT_LOGO`) shows that instead of the rings.
 */
export function BrandMark() {
  return (
    <>
      {BRAND.logoPath ? (
        <Image src={BRAND.logoPath} width={30} height={30} alt="" unoptimized />
      ) : (
        <svg className={styles.mark} viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="12" cy="16" r="8.5" />
          <circle cx="20" cy="16" r="8.5" />
        </svg>
      )}
      <span className={styles.wordmark}>{BRAND.name}</span>
    </>
  );
}
