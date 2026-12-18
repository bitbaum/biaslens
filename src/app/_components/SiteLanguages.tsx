'use client';
import { usePathname } from 'next/navigation';
import type { SiteLocale } from '@bitbaum/sitekit/react';
import { LanguageSwitcher } from '@bitbaum/langkit/react';
import { switchLocaleHref } from '@bitbaum/langkit';

import type { OutputLanguage } from '@/lib/config/languages';
import { SITE_LANGUAGES, siteLanguageOf } from '@/lib/i18n/languages';

/**
 * This page in English, German or French (langkit's row of real links; the
 * choice is remembered). Plain anchors, never next/link: a Link is prefetched
 * in production, and prefetching `/api/locale?to=…` would run it and set the
 * language cookie without a click.
 */
export function SiteLanguages({
  locale,
  label,
  show = 'code',
  className,
}: {
  locale: OutputLanguage;
  label: string;
  show?: 'code' | 'name';
  className?: string;
}) {
  const pathname = usePathname() || '/';
  return (
    <LanguageSwitcher
      languages={SITE_LANGUAGES}
      current={siteLanguageOf(locale)}
      hrefFor={(to) => switchLocaleHref(to, pathname)}
      label={label}
      show={show}
      className={className}
    />
  );
}

/**
 * The same languages for sitekit's masthead (`locales`): a row of codes while
 * it fits, one "EN ▾" when it does not. The hrefs are the remembering route,
 * as above; sitekit renders them as plain anchors.
 */
export function siteLocales(locale: OutputLanguage, pathname: string): SiteLocale[] {
  const current = siteLanguageOf(locale);
  return SITE_LANGUAGES.locales.map((to) => ({
    href: switchLocaleHref(to, pathname),
    label: SITE_LANGUAGES.name(to),
    hreflang: SITE_LANGUAGES.html(to).lang,
    current: to === current,
  }));
}
