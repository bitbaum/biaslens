import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { AnnotatedText } from '@/app/_components/rewrite/AnnotatedText';
import { ShareBar } from '@/app/_components/share/ShareBar';
import { AskVoice } from '@/app/_components/voices/AskVoice';
import { HolderTools } from '@/app/_components/voices/HolderTools';
import { RestyleBar } from '@/app/_components/voices/RestyleBar';
import { getSession } from '@/lib/auth';
import { isVerifiedOwner } from '@/lib/claims/store';
import { voiceCopy } from '@/lib/config/voice-copy';
import { isOutputLanguage, writingLanguage } from '@/lib/config/languages';
import { inArray } from 'drizzle-orm';

import { modelProfile } from '@/lib/config/models';
import { profiles } from '@/lib/db/schema';
import { rewriteCopy } from '@/lib/config/rewrite-copy';
import { ROUTES } from '@/lib/config/routes';
import { db } from '@/lib/db/client';
import { getProfile, getSimulation, QID } from '@/lib/entities/store';
import { PUBLIC_ID } from '@/lib/reports/store';
import { zurichTime } from '@/lib/format-time';
import type { VoiceNotes } from '@/lib/rewrite/run';

import styles from '../../../who.module.css';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ qid: string; id: string }> };

const load = cache(async (qid: string, id: string) => {
  if (!process.env.DATABASE_URL || !QID.test(qid) || !PUBLIC_ID.test(id)) return null;
  const [profile, simulation] = await Promise.all([
    getProfile(db, qid),
    getSimulation(db, qid, id),
  ]);
  return profile && simulation ? { profile, simulation } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { qid, id } = await params;
  const found = await load(qid, id);
  if (!found) return { title: 'Simulation not found' };
  return {
    title: `${found.simulation.simulated ? 'AI simulation: ' : ''}${found.simulation.title || found.profile.label}`,
    description: found.simulation.label,
    robots: { index: false },
    openGraph: {
      title: `${found.simulation.simulated ? 'AI simulation: ' : ''}${found.simulation.title || found.profile.label}`,
      description: found.simulation.label,
      type: 'article',
    },
    twitter: { card: 'summary_large_image' },
  };
}

export default async function SimulationPage({ params }: Props) {
  const { qid, id } = await params;
  const found = await load(qid, id);
  if (!found) notFound();
  const { profile, simulation } = found;
  const listed = simulation.visibility === 'public';
  const notes = (simulation.voiceNotes ?? null) as VoiceNotes | null;
  // The text was written for the source's readers (Swiss spelling for a .ch source); so are its notes.
  const language = writingLanguage(
    isOutputLanguage(simulation.language) ? simulation.language : 'en',
    simulation.reportUrl,
  );
  const copy = rewriteCopy(language);
  const voice = voiceCopy('en');
  // An answer the profile's verified holder wrote: their words, not AI's.
  const own = !simulation.simulated;
  const model = modelProfile(simulation.modelId);
  // Suggested voices that already have a page here link to it; the rest to a search.
  const otherQids = (notes?.others ?? [])
    .map((other) => other.qid)
    .filter((qid): qid is string => !!qid);
  const withPage = new Set(
    otherQids.length
      ? (
          await db
            .select({ qid: profiles.qid })
            .from(profiles)
            .where(inArray(profiles.qid, otherQids))
            .catch(() => [])
        ).map((row) => row.qid)
      : [],
  );
  const user = (await getSession().catch(() => null))?.user ?? null;
  const holder = !own && !!user && (await isVerifiedOwner(db, profile.qid, user.id));
  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <p className={styles.kicker}>
        {own ? (
          <Link href={`${ROUTES.who}/${profile.qid}`}>{voice.ownKicker(profile.label)}</Link>
        ) : (
          <>
            <Link href={`${ROUTES.who}/${profile.qid}`}>{copy.by.aiName(profile.label)}</Link> · AI
            simulation
          </>
        )}
      </p>
      <p className={styles.simulation}>{simulation.label}</p>
      <h1>{simulation.title}</h1>
      <p className={styles.meta}>
        {simulation.form === 'response' ? 'A response to' : 'A retelling of'} «
        {simulation.reportUrl ? (
          <a href={simulation.reportUrl} target="_blank" rel="noopener noreferrer">
            {simulation.reportTitle}
          </a>
        ) : listed ? (
          <Link href={`/r/${simulation.reportId}`}>{simulation.reportTitle}</Link>
        ) : (
          simulation.reportTitle
        )}
        » · {zurichTime(simulation.createdAt.toISOString())}
      </p>
      <p className={styles.meta}>
        {own
          ? voice.ownBy(profile.label)
          : simulation.authorName?.trim()
            ? simulation.promptVersion.startsWith('supplied')
              ? copy.by.brought(simulation.authorName.trim(), profile.label)
              : copy.by.wrote(simulation.authorName.trim(), profile.label)
            : copy.by.anonymous}
      </p>
      {!own && simulation.modelId && (
        <p className={styles.meta}>
          {copy.model.writtenBy}{' '}
          {model ? <Link href={`/models/${model.slug}`}>{model.name}</Link> : simulation.modelId}
          {model ? ` (${model.developer}). ${copy.model.about} ` : '. '}
          <Link href="/models#stronger">{copy.model.stronger}</Link>
        </p>
      )}
      <ShareBar
        path={`${ROUTES.who}/${profile.qid}/as/${simulation.id}`}
        imagePath={`${ROUTES.who}/${profile.qid}/as/${simulation.id}/opengraph-image`}
        title={simulation.title || profile.label}
        text={rewriteCopy(language).shareText(
          simulation.title || profile.label,
          profile.label,
          simulation.reportTitle,
        )}
        language={language}
      />
      {holder ? (
        <HolderTools
          qid={profile.qid}
          name={profile.label}
          rewriteId={simulation.id}
          reportId={simulation.reportId}
          form={simulation.form === 'rewrite' ? 'rewrite' : 'response'}
          title={simulation.reportTitle}
          text={simulation.text}
          notes={notes?.notes ?? null}
          approved={!!simulation.approvedAt}
          language={language}
        />
      ) : (
        <article className={styles.text} lang={simulation.language}>
          {notes ? (
            <AnnotatedText
              text={simulation.text}
              notes={notes.notes}
              language={language}
              speaker={profile.label}
              articleUrl={simulation.reportUrl}
              readingPath={listed ? `/r/${simulation.reportId}` : null}
              askReportId={simulation.reportUrl ? simulation.reportId : null}
            />
          ) : (
            simulation.text
              .split(/\n{2,}/)
              .map((paragraph, index) => <p key={index}>{paragraph}</p>)
          )}
        </article>
      )}
      {!own && !notes && (simulation.voice as { kind?: string } | null)?.kind === 'person' && (
        <p className={styles.note}>{copy.notes.missing}</p>
      )}
      {!own && (
        <RestyleBar
          qid={profile.qid}
          rewriteId={simulation.id}
          reportId={simulation.reportId}
          language={language}
        />
      )}
      {simulation.revisesId && (
        <p className={styles.meta}>
          <Link href={`${ROUTES.who}/${profile.qid}/as/${simulation.revisesId}`}>
            {copy.restyle.from}
          </Link>
        </p>
      )}
      {notes && notes.others.length > 0 && (
        <section className={styles.section}>
          <h2>{rewriteCopy(language).others.title}</h2>
          <p className={styles.note}>{rewriteCopy(language).others.hint}</p>
          <ul className={styles.list}>
            {notes.others.map((other) => (
              <li key={other.name} className={styles.item}>
                <strong>
                  <Link
                    href={
                      other.qid && withPage.has(other.qid)
                        ? `${ROUTES.who}/${other.qid}`
                        : `${ROUTES.who}?find=${encodeURIComponent(other.name)}`
                    }
                  >
                    {other.name}
                  </Link>{' '}
                  ·{' '}
                  {other.historic
                    ? copy.others.historic
                    : other.mentioned
                      ? copy.others.mentioned
                      : copy.others.outside}
                </strong>
                <p className={styles.meta}>
                  {other.why}
                  {other.source && (
                    <>
                      {other.why ? ' · ' : ''}
                      <a href={other.source} rel="noopener noreferrer" target="_blank">
                        Wikidata
                      </a>
                    </>
                  )}
                </p>
                <AskVoice reportId={simulation.reportId} name={other.name} language={language} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className={styles.section}>
        <p className={styles.simulation}>{simulation.label}</p>
        <div className={styles.channels}>
          {listed && (
            <Link className="bb-button bb-button--primary" href={`/r/${simulation.reportId}`}>
              See the reading of the article
            </Link>
          )}
          {simulation.reportUrl && (
            <a
              className="bb-button bb-button--secondary"
              href={simulation.reportUrl}
              target="_blank"
              rel="noreferrer"
            >
              Read the original
            </a>
          )}
          {!own && (
            <Link className="bb-button bb-button--secondary" href={`${ROUTES.who}/${profile.qid}`}>
              What {profile.label} really wrote
            </Link>
          )}
        </div>
      </section>
    </main>
  );
}
