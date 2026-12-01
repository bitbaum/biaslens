'use client';

import { DictationField } from '@bitbaum/chatkit/react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { AnnotatedText } from '@/app/_components/rewrite/AnnotatedText';
import type { OutputLanguage } from '@/lib/config/languages';
import { requestRewrite } from '@/lib/client/rewrite-request';
import { rewriteCopy } from '@/lib/config/rewrite-copy';
import { voiceCopy } from '@/lib/config/voice-copy';
import type { VoiceNote } from '@/lib/rewrite/run';

import whoStyles from '@/app/who/who.module.css';

import styles from './voices.module.css';

const DICTATION = { transcribeUrl: '/api/transcribe', rememberKey: 'biaslens:dictation' };

/**
 * What the verified holder of a profile sees on a simulation of themselves:
 * the text with every assumed passage open to change, and under it approve,
 * change what it says, or answer it themselves. Spoken or typed; the server
 * checks the claim on every action.
 */
export function HolderTools({
  qid,
  name,
  rewriteId,
  reportId,
  form,
  title,
  text,
  notes,
  approved,
  language,
}: {
  qid: string;
  name: string;
  rewriteId: string;
  reportId: string;
  form: 'rewrite' | 'response';
  title: string;
  text: string;
  notes: VoiceNote[] | null;
  approved: boolean;
  language: OutputLanguage;
}) {
  const copy = voiceCopy(language);
  const router = useRouter();
  const [mode, setMode] = useState<'idle' | 'change' | 'answer'>('idle');
  const [instead, setInstead] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState<string | null>(null);

  const call = async (url: string, body: object, what: string) => {
    setBusy(what);
    setError(null);
    try {
      // A rewrite is queued work; the helper waits for it and answers like the request would.
      const payload = (
        url === '/api/rewrite'
          ? (
              await requestRewrite(body, {
                onWait: (state) =>
                  setWaiting(
                    state.state === 'queued'
                      ? rewriteCopy(language).by.queued(state.ahead)
                      : rewriteCopy(language).by.running,
                  ),
              })
            ).payload
          : await (
              await fetch(url, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(body),
              })
            ).json()
      ) as {
        ok?: boolean;
        path?: string;
        rewrite?: { id: string; profileQid?: string | null };
        error?: { message?: string };
      };
      if (!payload.ok) {
        // A refusal with a reason has a sentence of its own; never show the code.
        const errors = rewriteCopy(language).personErrors;
        const reason = (payload.error as { reason?: string } | undefined)?.reason;
        setError(
          reason && reason in errors
            ? errors[reason as keyof typeof errors]
            : (payload.error?.message ?? copy.failed),
        );
        setBusy(null);
        return;
      }
      if (payload.path) router.push(payload.path);
      else if (payload.rewrite) router.push(`/who/${qid}/as/${payload.rewrite.id}`);
      else {
        router.refresh();
        setBusy(null);
      }
    } catch {
      setError(copy.failed);
      setBusy(null);
    }
  };

  // The holder's words become their stated position; the text is written again around them.
  const change = (quote: string, said: string) =>
    void call(
      '/api/rewrite',
      {
        reportId,
        form,
        voice: { kind: 'person', name, qid },
        length: 'full',
        correction: { rewriteId, quote, instead: said },
      },
      'change',
    );

  return (
    <>
      <article className={whoStyles.text}>
        {notes ? (
          <AnnotatedText
            text={text}
            notes={notes}
            language={language}
            speaker={name}
            busy={busy === 'change'}
            onCorrect={(note, said) => change(note.quote, said)}
          />
        ) : (
          text.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)
        )}
      </article>

      <section className={styles.holder} aria-labelledby="holder-title">
        <h2 id="holder-title">{copy.yours(name)}</h2>
        <p className={styles.hint}>{approved ? copy.approvedHint : copy.openHint}</p>
        <button
          type="button"
          className={`bb-button ${approved || mode !== 'idle' ? 'bb-button--secondary' : 'bb-button--primary'}`}
          disabled={!!busy}
          onClick={() =>
            void call(
              '/api/profile/voice',
              { action: approved ? 'unapprove' : 'approve', rewriteId },
              'approve',
            )
          }
        >
          {approved ? copy.unapprove : copy.approve}
        </button>
        <div className={styles.pair}>
          <button
            type="button"
            className="bb-button bb-button--secondary"
            aria-expanded={mode === 'change'}
            disabled={!!busy}
            onClick={() => setMode(mode === 'change' ? 'idle' : 'change')}
          >
            {copy.change}
          </button>
          <button
            type="button"
            className="bb-button bb-button--secondary"
            aria-expanded={mode === 'answer'}
            disabled={!!busy}
            onClick={() => setMode(mode === 'answer' ? 'idle' : 'answer')}
          >
            {copy.answer}
          </button>
        </div>

        {mode === 'change' && (
          <form
            className={styles.compose}
            onSubmit={(event) => {
              event.preventDefault();
              if (instead.trim().length >= 3) change('', instead.trim());
            }}
          >
            <DictationField
              label={copy.changeLabel}
              value={instead}
              onValueChange={setInstead}
              maxLength={600}
              rows={4}
              placeholder={copy.changePlaceholder}
              voice={DICTATION}
            />
            <p className={styles.hint}>{copy.changeHint(name)}</p>
            <button
              type="submit"
              className="bb-button bb-button--primary"
              disabled={!!busy || instead.trim().length < 3}
            >
              {busy === 'change' ? copy.changing : copy.changeSubmit}
            </button>
          </form>
        )}

        {mode === 'answer' && (
          <form
            className={styles.compose}
            onSubmit={(event) => {
              event.preventDefault();
              void call(
                '/api/profile/voice',
                {
                  action: 'answer',
                  qid,
                  reportId,
                  title: copy.answerTitle(name, title),
                  text: answer,
                },
                'answer',
              );
            }}
          >
            <DictationField
              label={copy.answerLabel}
              value={answer}
              onValueChange={setAnswer}
              maxLength={20_000}
              rows={10}
              placeholder={copy.answerPlaceholder}
              voice={DICTATION}
            />
            <p className={styles.hint}>{copy.answerHint(name)}</p>
            <button
              type="submit"
              className="bb-button bb-button--primary"
              disabled={!!busy || answer.trim().length < 40}
            >
              {busy === 'answer' ? copy.publishing : copy.answerSubmit}
            </button>
          </form>
        )}

        {busy === 'change' && (
          <p className={styles.hint} aria-live="polite">
            {waiting ?? copy.changingHint}
          </p>
        )}
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </section>
    </>
  );
}
