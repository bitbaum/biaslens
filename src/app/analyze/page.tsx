import type { Metadata } from 'next';

import { incomingSource } from '@/lib/analysis/incoming';
import { getSession } from '@/lib/auth';
import { featureEnabled } from '@/lib/config/features';
import { isOutputLanguage } from '@/lib/config/languages';
import { db } from '@/lib/db/client';
import { readerInterests } from '@/lib/follows/store';
import { uiLocale } from '@/lib/i18n/ui-locale';
import { PUBLIC_ID } from '@/lib/reports/store';
import { loadWrittenArticle } from '@/lib/writing/load';

import { AnalyzeWorkspace } from './AnalyzeWorkspace';

export const metadata: Metadata = {
  title: 'Examine an article',
  description:
    'See who speaks, which claims rest on what, and which passages shape the conclusion of an article, a PDF or pasted text.',
};

// The link is read here, on the server, so the form is in the first HTML —
// a client-side useSearchParams would leave the page empty until it hydrates.
export default async function AnalyzePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, locale, session] = await Promise.all([
    searchParams,
    uiLocale(),
    process.env.DATABASE_URL ? getSession().catch(() => null) : Promise.resolve(null),
  ]);
  const interests =
    session?.user && process.env.DATABASE_URL
      ? await readerInterests(db, session.user.id).catch(() => null)
      : null;
  // /analyze?article=<id>: a piece written here, examined as pasted text.
  const articleId = Array.isArray(params.article) ? params.article[0] : params.article;
  const article =
    articleId && PUBLIC_ID.test(articleId) ? await loadWrittenArticle(articleId) : null;
  // ?lang=<code>: the report language chosen beside the home page's link box.
  const lang = Array.isArray(params.lang) ? params.lang[0] : params.lang;
  return (
    <AnalyzeWorkspace
      locale={locale}
      incomingLanguage={isOutputLanguage(lang) ? lang : null}
      incoming={article ? null : incomingSource(params)}
      incomingArticle={
        article ? { id: article.id, title: article.title, text: article.body } : null
      }
      defaultLens={interests?.lens ?? null}
      aiLenses={featureEnabled('aiLenses')}
    />
  );
}
