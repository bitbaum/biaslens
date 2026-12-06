import { headers } from 'next/headers';
import { pickLocale } from '@bitbaum/langkit';

import { LANGUAGES, type OutputLanguage } from '@/lib/config/languages';

/**
 * The language of the site around the content: the browser's, from the
 * request (no cookie: `/privacy` promises sign-in cookies only). A report
 * keeps the language chosen for it.
 */
export async function uiLocale(): Promise<OutputLanguage> {
  const acceptLanguage = (await headers()).get('accept-language');
  return pickLocale(LANGUAGES, { acceptLanguage }).locale;
}
