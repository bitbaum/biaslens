'use client';

import Link, { useLinkStatus } from 'next/link';

import styles from './examine.module.css';

function Hint() {
  const { pending } = useLinkStatus();
  return (
    <span
      className={`${styles.spinner} ${styles.hint} ${pending ? styles.hintPending : ''}`}
      aria-hidden="true"
    />
  );
}

/** "Examine" beside a headline: opens the examination of that link, and shows it is on its way. */
export function ExamineLink({ url, label = 'Examine' }: { url: string; label?: string }) {
  return (
    <Link className={styles.link} href={`/analyze?u=${encodeURIComponent(url)}`}>
      {label}
      <Hint />
    </Link>
  );
}
