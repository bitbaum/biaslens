import type { OutputLanguage } from '@/lib/config/languages';
import { siteCopy } from '@/lib/config/site-copy';

/** The examination page's heading, in the reader's language: the page and its loading state show the same one. */
export function analyzeHero(locale: OutputLanguage): {
  kind: 'hero';
  eyebrow: string;
  statement: string;
  lead: string[];
} {
  const copy = siteCopy(locale).examine;
  return { kind: 'hero', eyebrow: copy.eyebrow, statement: copy.statement, lead: [copy.lead] };
}
