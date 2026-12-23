import type { Metadata } from 'next';
import Link from 'next/link';

import { voiceCopy } from '@/lib/config/voice-copy';
import { voiceLabel } from '@/lib/voices/label';
import { notFound } from 'next/navigation';

import { and, eq } from 'drizzle-orm';

import { AskVoice } from '@/app/_components/voices/AskVoice';
import { getSession } from '@/lib/auth';
import { db } from '@/lib/db/client';
import { profiles } from '@/lib/db/schema';
import { ReplyLauncher } from '@/app/_components/replies/ReplyLauncher';
import { ReportView } from '@/app/analyze/report/ReportView';
import { RewriteStudio } from '@/app/_components/rewrite/RewriteStudio';
import { ShareBar } from '@/app/_components/share/ShareBar';
import { featureEnabled } from '@/lib/config/features';
import { reportCopy } from '@/lib/config/report-copy';
import { siteCopy } from '@/lib/config/site-copy';
import { readerInterests } from '@/lib/follows/store';
import { uiLocale } from '@/lib/i18n/ui-locale';
import { madeReport, PUBLIC_ID } from '@/lib/reports/store';
import { loadReport } from '@/lib/reports/load';

import { DeleteReading } from './DeleteReading';

import styles from './saved.module.css';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ reply?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const saved = await loadReport(id);
  if (!saved) return { title: 'Reading not found' };
  const { report } = saved.result;
  return {
    title: report.title,
    description: report.insight.headline,
    openGraph: { title: report.title, description: report.insight.headline, type: 'article' },
    twitter: { card: 'summary_large_image' },
    robots: { index: false },
  };
}

export default async function SavedReportPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { reply } = await searchParams;
  const saved = await loadReport(id);
  if (!saved) notFound();
  const parent = reply && PUBLIC_ID.test(reply) ? reply : null;
  // A signed-in account with its own profile can let its AI voice answer.
  const user = (await getSession().catch(() => null))?.user ?? null;
  const [ownRows, interests] =
    user && process.env.DATABASE_URL
      ? await Promise.all([
          db
            .select({ qid: profiles.qid, label: profiles.label })
            .from(profiles)
            .where(and(eq(profiles.createdBy, user.id), eq(profiles.origin, 'self')))
            .limit(1)
            .catch(() => []),
          readerInterests(db, user.id).catch(() => null),
        ])
      : [[], null];
  const own = ownRows[0] ?? null;
  // Only the account whose examination made the reading may delete it (checked again on DELETE).
  const canDelete =
    !!user && !!process.env.DATABASE_URL
      ? await madeReport(db, saved.id, user.id).catch(() => false)
      : false;
  const copy = reportCopy(saved.result.language);
  const site = siteCopy(await uiLocale());
  return (
    <main id="main-content" className={`${styles.page} bb-frame`}>
      <ReportView
        result={saved.result}
        reportId={saved.id}
        actions={
          <>
            <ReplyLauncher
              reportId={saved.id}
              result={saved.result}
              parentReplyId={parent}
              initiallyOpen={!!parent}
            />
            <ShareBar
              path={`/r/${saved.id}`}
              title={saved.result.report.title}
              text={saved.result.report.insight.headline}
              imagePath={`/r/${saved.id}/opengraph-image`}
              language={saved.result.language}
              shareTone="secondary"
            />
          </>
        }
        panels={[
          {
            id: 'rewrite',
            title: copy.tabs.rewrite,
            hint: copy.tabs.rewriteHint,
            content: (
              <RewriteStudio
                reportId={saved.id}
                result={saved.result}
                defaultLens={interests?.lens ?? null}
                aiLenses={featureEnabled('aiLenses')}
              />
            ),
          },
        ]}
        after={
          <>
            {own && (
              <aside className={styles.funnel}>
                <p>{voiceCopy(saved.result.language).ownFunnel(own.label)}</p>
                <AskVoice
                  reportId={saved.id}
                  name={own.label}
                  qid={own.qid}
                  language={saved.result.language}
                  label={voiceCopy(saved.result.language).ownAnswer(
                    voiceLabel(own.label, saved.result.language),
                  )}
                />
              </aside>
            )}
            <p className={styles.another}>
              <Link className="bb-button bb-button--secondary" href="/analyze">
                {site.examine.another}
              </Link>
            </p>
            {canDelete && (
              <p className={styles.owner}>
                <DeleteReading id={saved.id} language={saved.result.language} />
              </p>
            )}
          </>
        }
      />
    </main>
  );
}
