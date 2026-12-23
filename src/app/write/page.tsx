import { uiLocale } from '@/lib/i18n/ui-locale';
import type { Metadata } from 'next';

import { getSession } from '@/lib/auth';
import { featureEnabled } from '@/lib/config/features';
import { loadWire } from '@/lib/wire/load';
import { loadWrittenArticle } from '@/lib/writing/load';
import { trendingTopics } from '@/lib/writing/trending';
import { PUBLIC_ID } from '@/lib/reports/store';

import { fetchImportedCrosspost } from '@/lib/articlekit/crosspost-import';

import { Composer, type RespondTo, type Source } from './Composer';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Write',
  description:
    'Write your own article: from scratch, about a headline on the wires, or in answer to another article. Then let the evidence check it.',
};

type Params = Record<string, string | string[] | undefined>;
const one = (params: Params, key: string) => {
  const raw = params[key];
  return (Array.isArray(raw) ? raw[0] : raw) ?? null;
};

/** A headline handed over by Today (`?about=<link>&title=…&source=…`). */
function incomingSource(params: Params): Source | null {
  const url = one(params, 'about');
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return {
      url: parsed.toString(),
      title: one(params, 'title')?.slice(0, 300) || parsed.hostname,
      source: one(params, 'source')?.slice(0, 80) || parsed.hostname,
    };
  } catch {
    return null;
  }
}

export default async function WritePage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const [session, wire] = await Promise.all([getSession(), loadWire()]);
  const respondToId = one(params, 'respondTo');
  let respondTo: RespondTo | null = null;
  if (respondToId && PUBLIC_ID.test(respondToId)) {
    const parent = await loadWrittenArticle(respondToId);
    if (parent) respondTo = { id: parent.id, title: parent.title, authorName: parent.authorName };
  }
  const topic = one(params, 'topic');
  const importUrl = one(params, 'import');
  const imported = importUrl ? await fetchImportedCrosspost(importUrl) : null;
  return (
    <main id="main-content" className="bb-frame">
      <Composer
        language={await uiLocale()}
        user={session ? { id: session.user.id, name: session.user.name } : null}
        wire={wire.items}
        topics={trendingTopics(wire.items)}
        initialTopic={topic?.slice(0, 60) ?? null}
        initialSource={
          imported?.canonical
            ? {
                url: imported.canonical,
                title: imported.title,
                source: new URL(imported.canonical).hostname,
              }
            : incomingSource(params)
        }
        initial={
          imported
            ? {
                id: '',
                title: imported.title,
                body: imported.body,
                status: 'draft',
                source: imported.canonical
                  ? {
                      url: imported.canonical,
                      title: imported.title,
                      source: new URL(imported.canonical).hostname,
                    }
                  : null,
                respondTo: null,
              }
            : undefined
        }
        respondTo={respondTo}
        firstPerson={featureEnabled('firstPerson')}
        articleActions={featureEnabled('articleActions')}
      />
    </main>
  );
}
