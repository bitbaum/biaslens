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
          <path
            className={styles.spiral}
            d="M16 16.2c.2-1.6 1.8-2.4 3.1-1.5 1.6 1.1 1.5 3.6-.3 4.7-2.3 1.4-5.2.2-6.1-2.2-.9-2.8 1.2-5.8 4.2-6.2"
          />
        </svg>
      )}
      <span className={styles.wordmark}>{BRAND.name}</span>
    </>
  );
}
