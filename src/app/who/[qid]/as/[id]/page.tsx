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
import { isOutputLanguage, OUTPUT_LANGUAGES, writingLanguage } from '@/lib/config/languages';
import { inArray } from 'drizzle-orm';

import { modelProfile } from '@/lib/config/models';
import { profiles } from '@/lib/db/schema';
import { rewriteCopy } from '@/lib/config/rewrite-copy';
import { ROUTES } from '@/lib/config/routes';
import { db } from '@/lib/db/client';
import {
  argumentOf,
  getProfile,
  getSimulation,
  PROFILE_ID,
  type ArgumentItem,
} from '@/lib/entities/store';
import { PUBLIC_ID } from '@/lib/reports/store';
import { zurichTime } from '@/lib/format-time';
import { voiceName, type VoiceNotes } from '@/lib/rewrite/run';
import { voiceLabel } from '@/lib/voices/label';
import { VoiceName } from '@/app/_components/voices/VoiceName';

import styles from '../../../who.module.css';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ qid: string; id: string }> };

const load = cache(async (qid: string, id: string) => {
  if (!process.env.DATABASE_URL || !PROFILE_ID.test(qid) || !PUBLIC_ID.test(id)) return null;
  const [profile, simulation] = await Promise.all([
    getProfile(db, qid),
    getSimulation(db, qid, id),
  ]);
  return profile && simulation ? { profile, simulation } : null;
});

/**
 * The language the page is in: the simulation's. The text was written for the
 * source's readers (Swiss spelling for a .ch source), and so is everything
 * around it, so a German text never sits under English headings.
 */
function pageLanguage(simulation: { language: string; reportUrl: string | null }) {
  return writingLanguage(
    isOutputLanguage(simulation.language) ? simulation.language : 'en',
    simulation.reportUrl,
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { qid, id } = await params;
  const found = await load(qid, id);
  // No simulation, so no language to follow: the site's.
  if (!found) return { title: rewriteCopy('en').page.notFound };
  // A draft's title is not told to a link preview or a search engine.
  if (found.simulation.held)
    return { title: rewriteCopy('en').page.notFound, robots: { index: false } };
  const page = rewriteCopy(pageLanguage(found.simulation)).page;
  const title = `${found.simulation.simulated ? page.titlePrefix : ''}${found.simulation.title || found.profile.label}`;
  return {
    title,
    description: found.simulation.label,
    robots: { index: false },
    openGraph: {
      title,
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
  // The argument this text is part of: what it answers, and what answers it.
  const argument = await argumentOf(db, simulation.id).catch(() => null);
  const items = argument?.items ?? [];
  const self = items.find((item) => item.id === simulation.id);
  const parent = self?.inReplyToId ? items.find((item) => item.id === self.inReplyToId) : null;
  const answers = items.filter((item) => item.inReplyToId === simulation.id);
  const rootId = items[0]?.id ?? simulation.id;
  const itemHref = (item: ArgumentItem) =>
    item.profileQid
      ? `${ROUTES.who}/${item.profileQid}/as/${item.id}`
      : `/argument/${rootId}#${item.id}`;
  const language = pageLanguage(simulation);
  const copy = rewriteCopy(language);
  const voice = voiceCopy(language);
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
  // A draft of an own profile's AI voice: only its holder sees it, until they approve it.
  if (simulation.held && !holder) notFound();
  return (
    // The page speaks the simulation's language, not the site's.
    <main
      id="main-content"
      className={`bb-frame ${styles.page}`}
      lang={OUTPUT_LANGUAGES[language].html}
    >
      <p className={styles.kicker}>
        {own ? (
          <Link href={`${ROUTES.who}/${profile.qid}`}>{voice.ownKicker(profile.label)}</Link>
        ) : (
          <>
            <Link href={`${ROUTES.who}/${profile.qid}`}>
              <VoiceName name={profile.label} language={language} />
            </Link>{' '}
            · {copy.page.simulation}
          </>
        )}
      </p>
      {simulation.held && <p className={styles.claim}>{copy.page.draft}</p>}
      {notes?.from && notes.from.length > 0 && (
        <div className={styles.claim}>
          <p>{copy.page.draftFrom}</p>
          <ul>
            {notes.from.map((position) => (
              <li key={position}>{position}</li>
            ))}
          </ul>
        </div>
      )}
      <p className={styles.simulation}>{simulation.label}</p>
      <h1>{simulation.title}</h1>
      <p className={styles.meta}>
        {simulation.form === 'response' ? copy.page.responseTo : copy.page.retellingOf} «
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
      {parent && (
        <p className={styles.meta}>
          <Link href={itemHref(parent)}>
            {copy.page.inReplyTo(
              voiceName(parent.voice) ? voiceLabel(voiceName(parent.voice)!, language) : '',
              parent.title,
            )}
          </Link>
        </p>
      )}
      <p className={styles.meta}>
        {own
          ? voice.ownBy(profile.label)
          : profile.origin === 'self'
            ? copy.by.ownVoice(profile.label)
            : simulation.authorName?.trim()
              ? simulation.promptVersion.startsWith('supplied')
                ? copy.by.brought(simulation.authorName.trim(), profile.label)
                : copy.by.wrote(simulation.authorName.trim(), profile.label)
              : simulation.signedIn
                ? copy.by.unnamed(profile.label)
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
        <article className={`${styles.text} ${styles.quoteCard}`} lang={simulation.language}>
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
      {(answers.length > 0 || items.length > 1) && (
        <section className={styles.section}>
          {answers.length > 0 && (
            <>
              <h2>{copy.page.answers}</h2>
              <ul className={styles.list}>
                {answers.map((answer) => (
                  <li key={answer.id} className={styles.item}>
                    <Link href={itemHref(answer)}>{answer.title || copy.page.readText}</Link>
                    <p className={styles.meta}>{answer.label}</p>
                  </li>
                ))}
              </ul>
            </>
          )}
          {items.length > 1 && (
            <p>
              <Link className="bb-button bb-button--secondary" href={`/argument/${rootId}`}>
                {copy.page.wholeArgument}
              </Link>
            </p>
          )}
        </section>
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
                  {/* Saved before names were checked (1 Dec 2026): the model's guess at who they are is not shown. */}
                  {other.qid ? other.why : null}
                  {other.source && (
                    <>
                      {other.why ? ' · ' : ''}
                      <a href={other.source} rel="noopener noreferrer" target="_blank">
                        Wikidata
                      </a>
                    </>
                  )}
                </p>
                <AskVoice
                  reportId={simulation.reportId}
                  name={other.name}
                  language={language}
                  inReplyTo={own ? null : simulation.id}
                />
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
              {copy.page.reading}
            </Link>
          )}
          {simulation.reportUrl && (
            <a
              className="bb-button bb-button--secondary"
              href={simulation.reportUrl}
              target="_blank"
              rel="noreferrer"
            >
              {copy.page.original}
            </a>
          )}
          {!own && (
            <Link className="bb-button bb-button--secondary" href={`${ROUTES.who}/${profile.qid}`}>
              {copy.page.really(profile.label)}
            </Link>
          )}
        </div>
      </section>
    </main>
  );
}
