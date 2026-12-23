import Link from 'next/link';
import { SiteFooter as SharedFooter } from '@bitbaum/sitekit/react';
import { BRAND } from '@/lib/config/brand';
import type { OutputLanguage } from '@/lib/config/languages';
import { ROUTES } from '@/lib/config/routes';
import { siteCopy } from '@/lib/config/site-copy';

import { SiteLanguages } from './SiteLanguages';
import styles from './Chrome.module.css';

/**
 * Three quiet columns: the product, how it works, the project. Then the legal
 * row, the language row and one line saying what every reading is. Project
 * pages (vision, status, open, roadmap, changelog) sit in the last column,
 * the same place the other fleet sites put them.
 */
export function SiteFooter({ locale }: { locale: OutputLanguage }) {
  const copy = siteCopy(locale);
  const f = copy.footer;
  return (
    <SharedFooter
      appearance="application"
      chrome={{ name: BRAND.name, tagline: copy.tagline, footerNote: f.note }}
      Link={Link}
      groups={[
        {
          label: f.product,
          links: [
            { href: ROUTES.analyze, label: f.examine },
            { href: ROUTES.who, label: f.voices },
            { href: ROUTES.write, label: f.write },
            { href: ROUTES.desk, label: f.desk },
          ],
        },
        {
          label: f.methodGroup,
          links: [
            { href: `${ROUTES.methodology}#in-60-seconds`, label: f.how },
            { href: ROUTES.methodology, label: f.methodology },
            { href: ROUTES.whitepaper, label: f.whitepaper },
            { href: '/numbers', label: f.numbers },
            { href: '/models', label: f.models },
          ],
        },
        {
          label: f.project,
          links: [
            { href: '/about', label: f.about },
            { href: ROUTES.vision, label: f.vision },
            { href: ROUTES.status, label: f.status },
            { href: ROUTES.open, label: f.open },
            { href: ROUTES.blog, label: f.journal },
            { href: ROUTES.roadmap, label: f.roadmap },
            { href: ROUTES.changelog, label: f.changelog },
            { href: '/tools', label: f.tools },
          ],
        },
      ]}
      extra={
        <span className={styles.closingRow}>
          <span>{f.betaLine}</span>
          <Link className={styles.legal} href="/privacy">
            {f.privacy}
          </Link>
          <Link className={styles.legal} href="/terms">
            {f.terms}
          </Link>
          <SiteLanguages locale={locale} label={copy.lang.label} show="name" />
        </span>
      }
    />
  );
}
