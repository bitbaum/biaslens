'use client';

import { useState } from 'react';

import type { OutputLanguage } from '@/lib/config/languages';
import type { Voice } from '@/lib/config/rewrite-modes';
import { rewriteCopy } from '@/lib/config/rewrite-copy';
import { stylePreset } from '@/lib/config/style-presets';
import type { RewriteResult, SuggestedVoice, VoiceNote } from '@/lib/rewrite/run';

import { ListenPlayer } from '../audio/ListenPlayer';
import { ModelCredit } from '../models/ModelCredit';
import { ShareBar } from '../share/ShareBar';
import { AnnotatedText } from './AnnotatedText';
import notesStyles from './annotated.module.css';

import styles from './rewrite.module.css';

export type StudioRewrite = RewriteResult & {
  id: string;
  profileQid?: string | null;
  revisesId?: string | null;
  voice?: Voice;
  /** Which kind of model wrote it: the reader's own, a paid one the server chose, or a free one. */
  tier?: 'own' | 'strong' | 'free' | 'supplied';
  /** The signed-in reader it is published under; null when they were not signed in. */
  authorName?: string | null;
};

/**
 * A rewrite with its label on top and, for a rewrite of the article, which
 * facts survived. Beside the original on a wide screen; one tap between them
 * on a phone.
 */
export function RewriteResultView({
  rewrite,
  original,
  language,
  onCorrect,
  articleTitle,
  onAsk,
  busy = false,
}: {
  rewrite: Pick<StudioRewrite, 'title' | 'text' | 'label' | 'simulated' | 'factDiff'> & {
    evidence?: StudioRewrite['evidence'];
    id?: string;
    profileQid?: string | null;
    revisesId?: string | null;
    voiceNotes?: StudioRewrite['voiceNotes'];
    voice?: StudioRewrite['voice'];
    tier?: StudioRewrite['tier'];
    authorName?: StudioRewrite['authorName'];
    modelId?: string | null;
  };
  original: string | null;
  language: OutputLanguage;
  /** Change an assumed position and write the text again. */
  onCorrect?: (note: VoiceNote, instead: string) => void;
  /** The examined article's title, for the share text. */
  articleTitle?: string;
  /** Ask for another voice's answer. */
  onAsk?: (other: SuggestedVoice) => void;
  busy?: boolean;
}) {
  const copy = rewriteCopy(language);
  const [view, setView] = useState<'result' | 'original'>('result');
  const [copied, setCopied] = useState(false);
  const diff = rewrite.factDiff;
  const evidence = rewrite.evidence ?? null;

  const body = (
    <div className={styles.result}>
      <p className={rewrite.simulated ? styles.simulationLabel : styles.label}>{rewrite.label}</p>
      {rewrite.title && <h4>{rewrite.title}</h4>}
      <ListenPlayer
        turns={[
          {
            id: rewrite.id ?? 'rewrite',
            speaker: rewrite.title || copy.result,
            title: rewrite.title,
            text: rewrite.text,
          },
        ]}
        language={language}
        label={copy.listen}
      />
      {rewrite.revisesId && <p className={styles.label}>{copy.notes.corrected}</p>}
      {rewrite.simulated && rewrite.authorName !== undefined && (
        <p className={styles.label}>
          {rewrite.authorName ? (
            copy.by.yours(rewrite.authorName)
          ) : (
            <>
              {copy.by.signIn} <a href="/sign-in">{copy.by.signInLink}</a>
            </>
          )}
        </p>
      )}
      {rewrite.tier === 'supplied' && <p className={styles.label}>{copy.ownApp.supplied}</p>}
      {rewrite.modelId && (
        <p className={styles.label}>
          {copy.model.writtenBy}: <ModelCredit modelId={rewrite.modelId} />.
          {rewrite.simulated && rewrite.tier === 'free' && (
            <>
              {' '}
              {copy.model.weak} <a href="/settings#own-model">{copy.model.add}</a>
            </>
          )}
        </p>
      )}
      {rewrite.voiceNotes ? (
        <AnnotatedText
          text={rewrite.text}
          notes={rewrite.voiceNotes.notes}
          language={language}
          speaker={rewrite.voice?.kind === 'person' ? rewrite.voice.name : undefined}
          onCorrect={onCorrect}
          busy={busy}
        />
      ) : (
        <>
          {rewrite.voice?.kind === 'person' && <p className={styles.label}>{copy.notes.missing}</p>}
          {rewrite.text.split(/\n{2,}/).map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </>
      )}
      <button
        type="button"
        className={styles.textButton}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(
              `${rewrite.label}\n\n${rewrite.title ? rewrite.title + '\n\n' : ''}${rewrite.text}`,
            );
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? copy.copied : copy.copy}
      </button>
      {onAsk && rewrite.voiceNotes && rewrite.voiceNotes.others.length > 0 && (
        <section className={notesStyles.others}>
          <h4>{copy.others.title}</h4>
          <p className={notesStyles.hint}>{copy.others.hint}</p>
          <ul className={notesStyles.otherList}>
            {rewrite.voiceNotes.others.map((other) => (
              <li key={other.name} className={notesStyles.other}>
                <strong>
                  {other.name} ·{' '}
                  {other.historic
                    ? copy.others.historic
                    : other.mentioned
                      ? copy.others.mentioned
                      : copy.others.outside}
                </strong>
                <p>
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
                <button
                  type="button"
                  className={notesStyles.link}
                  disabled={busy}
                  onClick={() => onAsk(other)}
                >
                  {copy.others.ask(other.name)}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {rewrite.profileQid &&
        rewrite.id &&
        (rewrite.voice?.kind === 'person' || rewrite.voice?.kind === 'outlet') &&
        (() => {
          const shareVoice =
            rewrite.voice.kind === 'person'
              ? rewrite.voice.name
              : ((rewrite.voice.outlet ? stylePreset(rewrite.voice.outlet)?.name : null) ??
                rewrite.voice.name ??
                '');
          return (
            <ShareBar
              path={`/who/${rewrite.profileQid}/as/${rewrite.id}`}
              imagePath={`/who/${rewrite.profileQid}/as/${rewrite.id}/opengraph-image`}
              title={rewrite.title || shareVoice}
              text={copy.shareText(rewrite.title || shareVoice, shareVoice, articleTitle ?? '')}
              language={language}
            />
          );
        })()}
      {rewrite.profileQid && rewrite.id && (
        <a className={styles.textButton} href={`/who/${rewrite.profileQid}`}>
          {copy.onProfile} →
        </a>
      )}
    </div>
  );

  return (
    <div className={styles.compare}>
      {original && (
        <div className={`${styles.segmented} ${styles.phoneOnly}`} role="group">
          <button type="button" aria-pressed={view === 'result'} onClick={() => setView('result')}>
            {copy.result}
          </button>
          <button
            type="button"
            aria-pressed={view === 'original'}
            onClick={() => setView('original')}
          >
            {copy.original}
          </button>
        </div>
      )}
      <div className={original ? styles.columns : undefined}>
        <div className={original && view === 'original' ? styles.hideOnPhone : undefined}>
          {body}
        </div>
        {original && (
          <div className={`${styles.original} ${view === 'result' ? styles.hideOnPhone : ''}`}>
            <p className={styles.label}>{copy.original}</p>
            <div className={styles.originalText}>{original}</div>
          </div>
        )}
      </div>
      {evidence && (evidence.cited.length > 0 || evidence.omitted.length > 0) && (
        <div className={styles.diff}>
          {evidence.cited.length > 0 && (
            <details>
              <summary>{copy.evidence(evidence.cited.length)}</summary>
              <ul>
                {evidence.cited.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </details>
          )}
          {evidence.omitted.length > 0 && (
            <>
              <p>
                <strong>{copy.omitted}</strong>
              </p>
              <ul>
                {evidence.omitted.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {diff && (
        <div className={styles.diff}>
          <p>
            <strong>{copy.facts(diff.kept, diff.total)}</strong>
          </p>
          {diff.changed.length > 0 && (
            <p>
              {copy.changed}: {diff.changed.join(' · ')}
            </p>
          )}
          {diff.dropped.length > 0 && (
            <p>
              {copy.dropped}: {diff.dropped.join(' · ')}
            </p>
          )}
          {diff.added.length > 0 ? (
            <div>
              <p>
                <strong>{copy.added}</strong>
              </p>
              <ul>
                {diff.added.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p>{copy.noAdded}</p>
          )}
        </div>
      )}
    </div>
  );
}
