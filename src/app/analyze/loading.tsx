import examine from '@/app/_components/examine/examine.module.css';

import styles from './analyze.module.css';

/**
 * Shown the moment "Examine" is pressed, while the examination page loads: a
 * sign that it is under way. Without it the home page sat still for a second
 * and a half and looked broken. It stays static (no request headers) so it is
 * prefetched with the link, which is why it carries no words of any language.
 */
export default function Loading() {
  return (
    <main id="main-content" className={`${styles.page} bb-frame`} aria-busy="true">
      <div className={styles.inputGrid}>
        <section className={styles.tool}>
          <p className={`${styles.progress} ${styles.opening}`} role="status">
            <span className={examine.spinner} aria-hidden="true" />…
          </p>
        </section>
      </div>
    </main>
  );
}
