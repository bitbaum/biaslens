'use client';
import { usePathname } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { SiteMasthead, SiteTabBar, SiteIcon, type SiteNavGroup } from '@bitbaum/sitekit/react';
import { BRAND } from '@/lib/config/brand';
import { ROUTES } from '@/lib/config/routes';
import { AccountControl } from './AccountControl';
import styles from './Chrome.module.css';

const chrome = {
  name: BRAND.name,
  tagline: 'Evidence before conclusions',
  footerNote:
    'Explore questions, inspect evidence and challenge explanations. An open, revisable method.',
};
/**
 * The five places a reader goes, in the phone tab bar and the flat fallback:
 * read, examine, see who speaks, write, come back to their own work.
 */
const navigation = [
  { path: ROUTES.home.slice(1), label: 'Today', icon: <SiteIcon name="home" /> },
  { path: ROUTES.analyze.slice(1), label: 'Examine', icon: <SiteIcon name="search" /> },
  { path: ROUTES.who.slice(1), label: 'Voices', icon: <SiteIcon name="user" /> },
  { path: ROUTES.write.slice(1), label: 'Write', icon: <SiteIcon name="write" /> },
  { path: ROUTES.desk.slice(1), label: 'My desk', icon: <SiteIcon name="star" /> },
] as const;

/**
 * The menu names what a reader does here, not every tool that exists. The
 * specialist tools (investigations, the notebook, conversation analysis)
 * stay one step away in the footer under "More tools".
 */
const navigationGroups: SiteNavGroup[] = [
  {
    label: 'Read',
    items: [
      {
        path: ROUTES.home.slice(1),
        label: 'Today',
        description: 'Examine any article, and today’s headlines.',
      },
      {
        path: ROUTES.who.slice(1),
        label: 'Who is speaking',
        description: 'Authors, outlets and simulated voices, with their real work.',
      },
      {
        path: ROUTES.articles.slice(1),
        label: 'Articles',
        description: 'What readers wrote here, and the answers.',
      },
    ],
  },
  {
    label: 'Do',
    items: [
      {
        path: ROUTES.analyze.slice(1),
        label: 'Examine an article',
        description: 'A link, pasted text or a PDF.',
      },
      {
        path: ROUTES.write.slice(1),
        label: 'Write',
        description: 'Your own piece, or an answer to one.',
      },
      {
        path: ROUTES.desk.slice(1),
        label: 'My desk',
        description: 'Your articles and saved work.',
      },
    ],
  },
  {
    label: 'About',
    items: [
      {
        path: 'about',
        label: `What ${BRAND.name} is`,
        description: 'What it does, what it is not, what it costs.',
      },
      {
        path: ROUTES.methodology.slice(1),
        label: 'Our method',
        description: 'How a reading is made, and how to challenge it.',
      },
      {
        path: 'numbers',
        label: 'Numbers',
        description: `How much ${BRAND.name} is used, without tracking anyone.`,
      },
    ],
  },
];

/** Product configuration only; sitekit owns all shared shell markup and behavior. */
export function SiteHeader({ current }: { current?: keyof typeof ROUTES }) {
  const pathname = usePathname() || '/';
  const currentPath = (current ? ROUTES[current] : pathname).replace(/^\//, '');
  return (
    <>
      <SiteMasthead
        appearance="application"
        chrome={chrome}
        navItems={navigation.map(({ path, label }) => ({ path, label }))}
        navGroups={navigationGroups}
        currentPath={currentPath}
        mainId="main-content"
        Link={Link}
        brand={
          <>
            {BRAND.logoPath ? (
              <Image src={BRAND.logoPath} width={38} height={38} alt="" unoptimized />
            ) : (
              <span className={styles.mark} aria-hidden="true">
                {BRAND.mark}
              </span>
            )}
            <span>{BRAND.name}</span>
            <span className={styles.beta}>Beta</span>
          </>
        }
        actions={<AccountControl />}
      />
    </>
  );
}

/**
 * The phone tab bar. It renders after the page and the footer, not with the
 * header: sitekit puts its `.sk-tabbar-spacer` next to the bar, so at the top
 * of the page it was a 56px blank under the header and left the end of the
 * page with no room. Here the spacer is the room at the very end of the page,
 * and globals.css gives the bar and the spacer one height (`--sk-tabbar-height`).
 */
export function SiteTabs({ current }: { current?: keyof typeof ROUTES }) {
  const pathname = usePathname() || '/';
  const currentPath = (current ? ROUTES[current] : pathname).replace(/^\//, '');
  return <SiteTabBar items={[...navigation]} currentPath={currentPath} Link={Link} />;
}
