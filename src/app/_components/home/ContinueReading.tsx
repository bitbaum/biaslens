'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';

import { LAST_READING_KEY, parseLastReading } from '@/lib/client/last-reading';

import styles from '../../today.module.css';

const noSubscription = () => () => undefined;

function lastReadingJson(): string | null {
  try {
    return window.localStorage.getItem(LAST_READING_KEY);
  } catch {
    return null;
  }
}

/** Quiet return path: the last reading this browser opened. */
export function ContinueReading({ label }: { label: string }) {
  const raw = useSyncExternalStore(noSubscription, lastReadingJson, () => null);
  const reading = parseLastReading(raw);
  if (!reading) return null;
  return (
    <p className={styles.continue}>
      <Link href={`/r/${reading.id}`}>
        {label}
        {reading.title ? ` · ${reading.title}` : ''}
      </Link>
    </p>
  );
}
