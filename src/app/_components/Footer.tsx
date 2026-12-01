import Link from 'next/link';
import { SiteFooter as SharedFooter } from '@bitbaum/sitekit/react';
import { BRAND } from '@/lib/config/brand';
import { ROUTES, PROJECT_LINKS } from '@/lib/config/routes';
const chrome = {
  name: BRAND.name,
  tagline: 'A clearer view.',
  footerNote: 'Tools for examining sources, testing explanations and understanding the world.',
};
export function SiteFooter() {
  return (
    <SharedFooter
      appearance="application"
      chrome={chrome}
      Link={Link}
      groups={[
        {
          label: `${BRAND.name}`,
          links: [
            { href: ROUTES.analyze, label: 'Examine an article' },
            { href: ROUTES.who, label: 'Who is speaking' },
            { href: ROUTES.write, label: 'Write an article' },
            { href: ROUTES.articles, label: 'Articles' },
          ],
        },
        {
          label: 'More tools',
          links: [
            { href: '/investigations', label: 'Investigations' },
            { href: ROUTES.explore, label: 'Research notebook' },
            { href: ROUTES.workspace, label: 'Workspace tools' },
            { href: ROUTES.arena, label: 'Conversations' },
          ],
        },
        {
          label: 'You',
          links: [
            { href: '/desk', label: 'My desk' },
            { href: '/settings', label: 'Settings' },
            { href: ROUTES.account, label: 'Profile & security' },
          ],
        },
        {
          label: 'About',
          links: [
            { href: '/about', label: `What ${BRAND.name} is` },
            { href: ROUTES.methodology, label: 'Our method' },
            { href: '/numbers', label: 'Numbers' },
            { href: '/models', label: 'AI models' },
            { href: ROUTES.whitepaper, label: 'White paper' },
            { href: ROUTES.blog, label: 'Journal' },
            { href: ROUTES.development, label: 'Development' },
          ],
        },
      ]}
      extra={
        <>
          <span>Beta research software</span>
          <a href={PROJECT_LINKS.repository}>Source code</a>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </>
      }
    />
  );
}
