'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LanguageSwitcher } from '@bitbaum/langkit/react';
import { switchLocaleHref } from '@bitbaum/langkit';

import type { OutputLanguage } from '@/lib/config/languages';
import { SITE_LANGUAGES, siteLanguageOf } from '@/lib/i18n/languages';

/** This page in English, German or French (langkit's row of real links; the choice is remembered). */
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
      Link={Link}
      className={className}
    />
  );
}
