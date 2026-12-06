'use client';

import Link from 'next/link';
import { useState } from 'react';

import type { OutputLanguage } from '@/lib/config/languages';
import { reportCopy } from '@/lib/config/report-copy';

import styles from './analyze.module.css';

/**
 * Every reading is kept at its own address. Say so, quietly, right where the
 * reading is, and put the link one tap away. In the report's language.
 */
export function SavedLink({
  id,
  cached,
  language,
}: {
  id: string;
  cached: boolean;
  language: OutputLanguage;
}) {
  const copy = reportCopy(language).saved;
  const [copied, setCopied] = useState(false);
  const path = `/r/${id}`;
  const copyLink = async () => {
    const link = new URL(path, window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(copy.prompt, link);
    }
  };
  return (
    <p className={styles.savedLink} role="status">
      <span>
        {cached ? copy.before : copy.fresh} {copy.own} <Link href={path}>{path}</Link>
      </span>
      <button type="button" className={styles.copyLink} onClick={copyLink}>
        {copied ? copy.copied : copy.copy}
      </button>
    </p>
  );
}
