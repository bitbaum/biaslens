'use client';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { SiteMasthead, SiteTabBar, SiteIcon } from '@bitbaum/sitekit/react';
import { BRAND } from '@/lib/config/brand';
import type { OutputLanguage } from '@/lib/config/languages';
import { ROUTES } from '@/lib/config/routes';
import { siteCopy } from '@/lib/config/site-copy';
import { AccountControl } from './AccountControl';
import { BrandMark } from './BrandMark';
import { siteLocales } from './SiteLanguages';

/**
 * The places a reader goes from any page. Desktop: what the product does and
 * how (examine, voices, write, method, journal); the wordmark is home, and a
 * signed-in reader's desk sits by their account. Phone tab bar: home, the
 * three tools and the desk, one tap each. Everything else is in the footer.
 */
function headerItems(locale: OutputLanguage) {
  const nav = siteCopy(locale).nav;
  return [
    { path: ROUTES.analyze.slice(1), label: nav.examine },
    { path: ROUTES.who.slice(1), label: nav.voices },
    { path: ROUTES.write.slice(1), label: nav.write },
    { path: ROUTES.methodology.slice(1), label: nav.method },
    { path: ROUTES.blog.slice(1), label: nav.journal },
  ];
}

function tabItems(locale: OutputLanguage) {
  const nav = siteCopy(locale).nav;
  return [
    { path: ROUTES.home.slice(1), label: nav.home, icon: <SiteIcon name="home" /> },
    { path: ROUTES.analyze.slice(1), label: nav.examine, icon: <SiteIcon name="search" /> },
    { path: ROUTES.who.slice(1), label: nav.voices, icon: <SiteIcon name="user" /> },
    { path: ROUTES.write.slice(1), label: nav.write, icon: <SiteIcon name="write" /> },
    { path: ROUTES.desk.slice(1), label: nav.desk, icon: <SiteIcon name="star" /> },
  ];
}

/**
 * Product configuration only; sitekit owns the shell and folds the language
 * row into one "EN ▾" first when the bar runs short (0.13); langkit owns the
 * languages. `tabBar` makes the phone tab bar the navigation below 48rem (no second
 * menu); from 48rem up the places are a visible row, never behind a button.
 */
export function SiteHeader({ locale }: { locale: OutputLanguage }) {
  const pathname = usePathname() || '/';
  const copy = siteCopy(locale);
  return (
    <SiteMasthead
      appearance="application"
      tabBar
      chrome={{ name: BRAND.name, tagline: copy.tagline, footerNote: copy.footer.note }}
      navItems={headerItems(locale)}
      currentPath={pathname.replace(/^\//, '')}
      mainId="main-content"
      skipLabel={copy.nav.skip}
      navLabel={copy.nav.main}
      menuLabel={copy.nav.menu}
      Link={Link}
      brand={<BrandMark />}
      locales={siteLocales(locale, pathname)}
      localesLabel={copy.lang.label}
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
    <SiteTabBar items={tabItems(locale)} currentPath={pathname.replace(/^\//, '')} Link={Link} />
  );
}
