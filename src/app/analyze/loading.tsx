import { HeroSection } from '@bitbaum/sitekit/react';

import examine from '@/app/_components/examine/examine.module.css';

import { ANALYZE_HERO } from './hero';
import styles from './analyze.module.css';

/**
 * Shown the moment "Examine" is pressed, while the examination page loads: the
 * same heading as the page, and a sign that it is under way. Without it the
 * home page sat still for a second and a half and looked broken.
 */
export default function Loading() {
  return (
    <main id="main-content" className={`${styles.page} bb-frame`} aria-busy="true">
      <HeroSection appearance="application" section={ANALYZE_HERO} />
      <div className={styles.inputGrid}>
        <section className={styles.tool} aria-label="Examine a source">
          <p className={`${styles.progress} ${styles.opening}`} role="status">
            <span className={examine.spinner} aria-hidden="true" />
            Opening…
          </p>
        </section>
      </div>
    </main>
  );
}
