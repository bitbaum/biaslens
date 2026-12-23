import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { getSession } from '@/lib/auth';
import { featureEnabled } from '@/lib/config/features';
import { pagesCopy } from '@/lib/config/pages-copy';
import { uiLocale } from '@/lib/i18n/ui-locale';

import { ImportForm } from './ImportForm';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Import an article', robots: { index: false } };

/** FEATURE_ARTICLE_IMPORT: 404 while the flag is off. */
export default async function ImportArticlePage() {
  if (!featureEnabled('articleImport')) notFound();
  const session = await getSession();
  const copy = pagesCopy(await uiLocale()).journal;
  return (
    <main id="main-content" className="bb-frame">
      <h1>{copy.importTitle}</h1>
      <p>{copy.importDek}</p>
      {session ? (
        <ImportForm labels={{ submit: copy.importSubmit, source: copy.importSource }} />
      ) : (
        <p>
          <a href="/sign-in?next=/write/import">{copy.importSignIn}</a>
        </p>
      )}
    </main>
  );
}
