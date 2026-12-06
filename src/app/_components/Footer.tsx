import Link from 'next/link';
import { SiteFooter as SharedFooter } from '@bitbaum/sitekit/react';
import { BRAND } from '@/lib/config/brand';
import type { OutputLanguage } from '@/lib/config/languages';
import { ROUTES, PROJECT_LINKS } from '@/lib/config/routes';
import { siteCopy } from '@/lib/config/site-copy';

/**
 * A few essentials, not a site map: the five places are in the header (and
 * the phone tab bar); the tools and records stay reachable from the method
 * and the journal pages.
 */
export function SiteFooter({ locale }: { locale: OutputLanguage }) {
  const copy = siteCopy(locale);
  return (
    <SharedFooter
      appearance="application"
      chrome={{ name: BRAND.name, tagline: copy.tagline, footerNote: copy.footer.note }}
      Link={Link}
      groups={[
        {
          label: copy.footer.group,
          links: [
            { href: ROUTES.analyze, label: copy.footer.examine },
            { href: ROUTES.methodology, label: copy.footer.method },
            { href: '/about', label: copy.footer.about },
            { href: ROUTES.blog, label: copy.footer.journal },
          ],
        },
      ]}
      extra={
        <>
          <span>{copy.footer.beta}</span>
          <a href={PROJECT_LINKS.repository}>{copy.footer.source}</a>
          <Link href="/privacy">{copy.footer.privacy}</Link>
          <Link href="/terms">{copy.footer.terms}</Link>
        </>
      }
    />
  );
}
