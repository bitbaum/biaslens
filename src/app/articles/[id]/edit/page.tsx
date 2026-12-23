import { uiLocale } from '@/lib/i18n/ui-locale';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { getSession } from '@/lib/auth';
import { featureEnabled } from '@/lib/config/features';
import { allAccountLabels } from '@/lib/config/first-person-copy';
import { readSavedAccount } from '@/lib/first-person/account';
import { PUBLIC_ID } from '@/lib/reports/store';
import { loadWrittenArticle } from '@/lib/writing/load';

import { Composer } from '@/app/write/Composer';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Edit your article' };

export default async function EditWrittenArticle({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!PUBLIC_ID.test(id)) notFound();
  const session = await getSession();
  if (!session) redirect('/sign-in?next=' + encodeURIComponent(`/articles/${id}/edit`));
  const article = await loadWrittenArticle(id);
  if (!article || article.authorId !== session.user.id) notFound();
  // A draft written as a first-person account reopens in its guided form, with its check.
  if (
    featureEnabled('firstPerson') &&
    article.status === 'draft' &&
    readSavedAccount(article.title, article.body, allAccountLabels())
  )
    redirect(`/write/what-happened?draft=${article.id}`);
  const parent = article.respondToId ? await loadWrittenArticle(article.respondToId) : null;
  const [sourceTitle, sourceName] = (article.sourceTitle ?? '').split(' — ');
  return (
    <main id="main-content" className="bb-frame">
      <Composer
        language={await uiLocale()}
        user={{ id: session.user.id, name: session.user.name }}
        wire={[]}
        topics={[]}
        initialTopic={null}
        initialSource={null}
        respondTo={null}
        articleActions={featureEnabled('articleActions')}
        initial={{
          id: article.id,
          title: article.title,
          body: article.body,
          status: article.status,
          savedAt: article.updatedAt.toISOString(),
          actions: article.actions ?? [],
          source: article.sourceUrl
            ? {
                url: article.sourceUrl,
                title: sourceTitle || article.sourceUrl,
                source: sourceName || '',
              }
            : null,
          respondTo: parent
            ? { id: parent.id, title: parent.title, authorName: parent.authorName }
            : null,
        }}
      />
    </main>
  );
}
