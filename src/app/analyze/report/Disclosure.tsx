'use client';

import { useId, type ReactNode } from 'react';

import styles from './report.module.css';

/**
 * One folded section under a reading's findings: a heading row that opens it,
 * a line saying what it holds. Its content mounts only once opened, so a
 * section nobody opens costs no request.
 */
export function Disclosure({
  id,
  title,
  hint,
  open,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const body = useId();
  return (
    <section id={id} className={styles.disclosure} data-open={open || undefined}>
      <h3>
        <button type="button" aria-expanded={open} aria-controls={body} onClick={onToggle}>
          <span className={styles.disclosureTitle}>{title}</span>
          {hint && <span className={styles.disclosureHint}>{hint}</span>}
          <span className={styles.disclosureIcon} aria-hidden="true" />
        </button>
      </h3>
      <div id={body} className={styles.disclosureBody} hidden={!open}>
        {open && children}
      </div>
    </section>
  );
}
