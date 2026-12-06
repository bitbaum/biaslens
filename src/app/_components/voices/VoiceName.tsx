import type { OutputLanguage } from '@/lib/config/languages';
import { simulatedTag } from '@/lib/voices/label';

import styles from './VoiceName.module.css';

/**
 * A simulated voice's name on a page: the name, then the tag as a small
 * caps label beside it. A screen reader hears the name, a comma and the tag
 * (the comma is in the markup, visually hidden), the same words as
 * `voiceLabel`.
 */
export function VoiceName({
  name,
  language,
  className,
}: {
  name: string;
  language: OutputLanguage;
  className?: string;
}) {
  return (
    <span className={[styles.voice, className].filter(Boolean).join(' ')}>
      <span className={styles.name}>{name}</span>
      <span className={styles.hidden}>, </span>
      <span className={styles.tag}>{simulatedTag(language)}</span>
    </span>
  );
}
