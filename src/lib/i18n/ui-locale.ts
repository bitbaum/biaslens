import { cookies, headers } from 'next/headers';
import { pickLocale } from '@bitbaum/langkit';

import { LANGUAGES, type OutputLanguage } from '@/lib/config/languages';

import { LANGUAGE_COOKIE } from './languages';

export { LANGUAGE_COOKIE, SITE_LANGUAGES, siteLanguageOf } from './languages';

/**
 * The language of the site around the content: the reader's choice (the
 * switch's cookie), else the browser's, from the request. A report keeps the
 * language chosen for it.
 */
export async function uiLocale(): Promise<OutputLanguage> {
  const [headerList, cookieStore] = await Promise.all([headers(), cookies()]);
  return pickLocale(LANGUAGES, {
    chosen: cookieStore.get(LANGUAGE_COOKIE)?.value ?? null,
    acceptLanguage: headerList.get('accept-language'),
  }).locale;
}
