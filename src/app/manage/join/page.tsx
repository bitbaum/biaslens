import Link from 'next/link';
import { backOfficeLang } from '@bitbaum/adminkit';
import { invitationPage } from '@bitbaum/adminkit/react';

import { BRAND } from '@/lib/config/brand';
import { uiLocale } from '@/lib/i18n/ui-locale';
import { access, signedIn } from '@/lib/manage/access';
import { accept } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Invitation',
  robots: { index: false, follow: false },
  // The address holds the invitation: no other site is told it.
  referrer: 'no-referrer' as const,
};

/** Where an invitation to run BiasLens lands. Opening it changes nothing. */
export default async function Join({
  searchParams,
}: {
  searchParams: Promise<{ t?: string | string[] }>;
}) {
  const { t } = await searchParams;
  const token = typeof t === 'string' ? t : '';
  const page = await invitationPage({
    product: BRAND.name,
    lang: backOfficeLang(await uiLocale()),
    token,
    peek: (value) => access.peek(value).catch(() => null),
    user: await signedIn(),
    homeHref: '/',
    signInHref: `/sign-in?next=${encodeURIComponent(`/manage/join?t=${encodeURIComponent(token)}`)}`,
    accept: accept.bind(null, token),
    Link,
  });
  return (
    <main id="main-content" className="bb-frame">
      {page}
    </main>
  );
}
