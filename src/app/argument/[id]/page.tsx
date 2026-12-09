import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { ListenPlayer } from '@/app/_components/audio/ListenPlayer';
import { ShareBar } from '@/app/_components/share/ShareBar';
import { ContinueDebate } from './ContinueDebate';
import { BRAND } from '@/lib/config/brand';
import { isOutputLanguage, OUTPUT_LANGUAGES, writingLanguage } from '@/lib/config/languages';
import { modelProfile } from '@/lib/config/models';
import { rewriteCopy } from '@/lib/config/rewrite-copy';
import { ROUTES } from '@/lib/config/routes';
import { db } from '@/lib/db/client';
import { argumentOf } from '@/lib/entities/store';
import { zurichTime } from '@/lib/format-time';
import { PUBLIC_ID } from '@/lib/reports/store';
import { voiceName } from '@/lib/rewrite/run';
import { voiceLabel } from '@/lib/voices/label';
import { VoiceName } from '@/app/_components/voices/VoiceName';

import styles from '../../who/who.module.css';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

const load = cache(async (id: string) =>
  process.env.DATABASE_URL && PUBLIC_ID.test(id) ? argumentOf(db, id).catch(() => null) : null,
);

function languageOf(argument: NonNullable<Awaited<ReturnType<typeof load>>>) {
  return writingLanguage(
    isOutputLanguage(argument.report.language) ? argument.report.language : 'en',
    argument.report.url,
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const argument = await load((await params).id);
  if (!argument) return { title: 'Not found' };
  const language = languageOf(argument);
  const copy = rewriteCopy(language);
  const voices = [
    ...new Set(
      argument.items
        .map((item) => voiceName(item.voice))
        .filter((name): name is string => Boolean(name))
        .map((name) => voiceLabel(name, language)),
    ),
  ];
  return {
    title: copy.page.argumentTitle(argument.report.title),
    description: `${copy.page.argumentKicker}: ${voices.join(', ')}.`,
    robots: { index: false },
    openGraph: { title: copy.page.argumentTitle(argument.report.title), type: 'article' },
  };
}

/**
 * An argument between AI voices as one page: the article, the first answer,
 * and each answer under the text it answers. Every text keeps its label and
 * the model that wrote it; the facts come from the article only.
 */
export default async function ArgumentPage({ params }: Props) {
  const { id } = await params;
  const argument = await load(id);
  if (!argument) notFound();
  const language = languageOf(argument);
  const copy = rewriteCopy(language);
  const root = argument.items[0]!;
  // The thread is read from its first text; a link to any text in it lands here.
  const byId = new Map(argument.items.map((item) => [item.id, item]));
  const listenTurns = argument.items.map((item) => ({
    id: item.id,
    speaker: voiceName(item.voice) ?? BRAND.name,
    title: item.title,
    text: item.text,
  }));
  return (
    <main
      id="main-content"
      className={`bb-frame ${styles.page}`}
      lang={OUTPUT_LANGUAGES[language].html}
    >
      <p className={styles.kicker}>{copy.page.argumentKicker}</p>
      <h1>{copy.page.argumentTitle(argument.report.title)}</h1>
      <p className={styles.simulation}>{copy.page.argumentIntro}</p>
      <p className={styles.meta}>
        {argument.report.url && (
          <a href={argument.report.url} target="_blank" rel="noopener noreferrer">
            {copy.page.original}
          </a>
        )}
        {argument.report.url && argument.report.listed ? ' · ' : ''}
        {argument.report.listed && (
          <Link href={`/r/${argument.report.id}`}>{copy.page.reading}</Link>
        )}
      </p>
      <ShareBar
        path={`/argument/${root.id}`}
        title={copy.page.argumentTitle(argument.report.title)}
        text={`${copy.page.argumentTitle(argument.report.title)}. ${copy.page.argumentIntro}`}
        language={language}
      />
      <ListenPlayer turns={listenTurns} language={language} />
      <ol className={styles.thread}>
        {argument.items.map((item) => {
          // A named voice is simulated and says so; the product's own responses carry its name alone.
          const voice = voiceName(item.voice);
          const who = voice ? <VoiceName name={voice} language={language} /> : BRAND.name;
          const parent = item.inReplyToId ? byId.get(item.inReplyToId) : null;
          const parentVoice = parent ? voiceName(parent.voice) : null;
          const model = modelProfile(item.modelId);
          return (
            <li
              key={item.id}
              id={item.id}
              className={styles.turn}
              style={{ marginInlineStart: `${Math.min(item.depth, 4) * 16}px` }}
            >
              <p className={styles.kicker}>
                {item.profileQid ? (
                  <Link href={`${ROUTES.who}/${item.profileQid}`}>{who}</Link>
                ) : (
                  who
                )}{' '}
                ·{' '}
                {parent
                  ? copy.page.answersText(
                      parentVoice ? voiceLabel(parentVoice, language) : BRAND.name,
                    )
                  : copy.page.answersArticle}
              </p>
              <p className={styles.simulation}>{item.label}</p>
              <h2>{item.title}</h2>
              {item.text.split(/\n{2,}/).map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
              <p className={styles.meta}>
                {zurichTime(item.createdAt.toISOString())}
                {item.modelId && (
                  <>
                    {' · '}
                    {model ? (
                      <Link href={`/models/${model.slug}`}>{copy.page.writtenBy(model.name)}</Link>
                    ) : (
                      copy.page.writtenBy(item.modelId)
                    )}
                  </>
                )}
                {item.profileQid && (
                  <>
                    {' · '}
                    <Link href={`${ROUTES.who}/${item.profileQid}/as/${item.id}`}>
                      {copy.page.readText}
                    </Link>
                  </>
                )}
              </p>
            </li>
          );
        })}
      </ol>
      <ContinueDebate
        reportId={argument.report.id}
        turns={listenTurns.map((t) => ({
          id: t.id,
          speaker: t.speaker,
          title: t.title ?? '',
        }))}
        language={language}
      />
    </main>
  );
}
