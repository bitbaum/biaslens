import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { getSession } from '@/lib/auth';
import { featureEnabled } from '@/lib/config/features';
import { allAccountLabels } from '@/lib/config/first-person-copy';
import { readSavedAccount } from '@/lib/first-person/account';
import { uiLocale } from '@/lib/i18n/ui-locale';
import { PUBLIC_ID } from '@/lib/reports/store';
import { loadWrittenArticle } from '@/lib/writing/load';

import { FirstPersonComposer, type SavedAccount } from './FirstPersonComposer';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'What happened to me',
  robots: { index: false },
};

type Params = Record<string, string | string[] | undefined>;

/**
 * The guided first-person account (B2), behind FEATURE_FIRST_PERSON: while
 * the flag is off this address does not exist. `?draft=<id>` reopens one of
 * the writer's own drafts in the four blocks.
 */
export default async function WhatHappenedPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  if (!featureEnabled('firstPerson')) notFound();
  const params = await searchParams;
  const session = await getSession();
  const raw = params.draft;
  const draftId = Array.isArray(raw) ? raw[0] : raw;
  let saved: SavedAccount | null = null;
  if (draftId) {
    if (!PUBLIC_ID.test(draftId)) notFound();
    if (!session)
      redirect('/sign-in?next=' + encodeURIComponent(`/write/what-happened?draft=${draftId}`));
    const article = await loadWrittenArticle(draftId);
    if (!article || article.authorId !== session.user.id) notFound();
    // A published piece, or one that is not an account, is edited in the ordinary editor.
    const account =
      article.status === 'draft'
        ? readSavedAccount(article.title, article.body, allAccountLabels())
        : null;
    if (!account) redirect(`/articles/${article.id}/edit`);
    saved = { id: article.id, account, savedAt: article.updatedAt.toISOString() };
  }
  return (
    <main id="main-content" className="bb-frame">
      <FirstPersonComposer
        language={await uiLocale()}
        user={session ? { id: session.user.id, name: session.user.name } : null}
        saved={saved}
      />
    </main>
  );
}
