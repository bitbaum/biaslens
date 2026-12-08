import { defineLanguages } from '@bitbaum/langkit';

import type { OutputLanguage } from '@/lib/config/languages';

/**
 * The cookie that remembers the reader's choice from the EN/DE/FR switch: a
 * first-party, functional display preference (SameSite=Lax, a year), set only
 * when the reader picks a language. `/privacy` names it.
 */
export const LANGUAGE_COOKIE = 'bl_lang';

/** The languages the site's own words are offered in; Swiss German readers get de-CH from the browser. */
export const SITE_LANGUAGES = defineLanguages({
  locales: ['en', 'de', 'fr', 'ru'],
  defaultLocale: 'en',
});
export type SiteLanguage = (typeof SITE_LANGUAGES.locales)[number];

/** The switcher's cell for a page language (de-CH is shown as DE). */
export function siteLanguageOf(locale: OutputLanguage): SiteLanguage {
  return locale === 'de-CH' ? 'de' : locale;
}
