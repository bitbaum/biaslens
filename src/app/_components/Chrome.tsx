'use client';
import { usePathname } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { SiteMasthead, SiteTabBar, SiteIcon } from '@bitbaum/sitekit/react';
import { BRAND } from '@/lib/config/brand';
import type { OutputLanguage } from '@/lib/config/languages';
import { ROUTES } from '@/lib/config/routes';
import { siteCopy } from '@/lib/config/site-copy';
import { AccountControl } from './AccountControl';
import styles from './Chrome.module.css';

/**
 * The five places a reader goes, the same in the desktop nav and the phone
 * tab bar: read, examine, see who speaks, write, come back to their own work.
 * Everything else (method, journal, tools) is one step away in the footer.
 */
function navigation(locale: OutputLanguage) {
  const nav = siteCopy(locale).nav;
  return [
    { path: ROUTES.home.slice(1), label: nav.today, icon: <SiteIcon name="home" /> },
    { path: ROUTES.analyze.slice(1), label: nav.examine, icon: <SiteIcon name="search" /> },
    { path: ROUTES.who.slice(1), label: nav.voices, icon: <SiteIcon name="user" /> },
    { path: ROUTES.write.slice(1), label: nav.write, icon: <SiteIcon name="write" /> },
    { path: ROUTES.desk.slice(1), label: nav.desk, icon: <SiteIcon name="star" /> },
  ];
}

/**
 * Product configuration only; sitekit owns the shell. `tabBar` makes the
 * phone tab bar the navigation below 48rem (no second menu); from 48rem up the
 * same five places are a visible row in the header, never behind a button.
 */
export function SiteHeader({ locale }: { locale: OutputLanguage }) {
  const pathname = usePathname() || '/';
  const copy = siteCopy(locale);
  return (
    <SiteMasthead
      appearance="application"
      tabBar
      chrome={{ name: BRAND.name, tagline: copy.tagline, footerNote: copy.footer.note }}
      navItems={navigation(locale).map(({ path, label }) => ({ path, label }))}
      currentPath={pathname.replace(/^\//, '')}
      mainId="main-content"
      skipLabel={copy.nav.skip}
      navLabel={copy.nav.main}
      menuLabel={copy.nav.menu}
      Link={Link}
      brand={
        <>
          {BRAND.logoPath ? (
            <Image src={BRAND.logoPath} width={32} height={32} alt="" unoptimized />
          ) : (
            <svg className={styles.mark} viewBox="0 0 32 32" aria-hidden="true">
              <circle cx="12" cy="16" r="8.5" />
              <circle cx="20" cy="16" r="8.5" />
            </svg>
          )}
          <span>{BRAND.name}</span>
        </>
      }
      actions={<AccountControl locale={locale} />}
    />
  );
}

/**
 * The phone tab bar. It renders after the page and the footer, not with the
 * header: sitekit puts its `.sk-tabbar-spacer` next to the bar, so at the top
 * of the page it was a 56px blank under the header and left the end of the
 * page with no room. Here the spacer is the room at the very end of the page,
 * and globals.css gives the bar and the spacer one height (`--sk-tabbar-height`).
 */
export function SiteTabs({ locale }: { locale: OutputLanguage }) {
  const pathname = usePathname() || '/';
  return (
    <SiteTabBar items={navigation(locale)} currentPath={pathname.replace(/^\//, '')} Link={Link} />
  );
}
