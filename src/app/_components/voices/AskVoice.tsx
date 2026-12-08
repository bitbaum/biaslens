'use client';

import { simulatedTag } from '@/lib/voices/label';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { errorText } from '@/lib/client/api-error';
import type { OutputLanguage } from '@/lib/config/languages';
import { readOwnModel } from '@/lib/client/local';
import { requestRewrite, waitMessage } from '@/lib/client/rewrite-request';
import { rewriteCopy } from '@/lib/config/rewrite-copy';

import styles from './voices.module.css';

/**
 * "Write Alex Karp’s answer (simulated)": the next voice in the argument, one tap from
 * the one just read. With `inReplyTo` it answers that text, so the argument
 * becomes a thread (see `/argument/<id>`). The answer is made from the same reading, published on
 * that person's profile under its label, and opened.
 */
export function AskVoice({
  reportId,
  name,
  language,
  inReplyTo = null,
  qid = null,
  label,
}: {
  reportId: string;
  name: string;
  language: OutputLanguage;
  /** The simulation this answer replies to; without it the voice answers the article. */
  inReplyTo?: string | null;
  /** The profile's id, when it is known (an own profile has no Wikidata item to look up). */
  qid?: string | null;
  /** The button's words, when not the usual "Write …’s answer (tag)". */
  label?: string;
}) {
  const copy = rewriteCopy(language);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsPositions, setNeedsPositions] = useState(false);
  const [waiting, setWaiting] = useState<string | null>(null);

  const ask = async () => {
    setBusy(true);
    setError(null);
    try {
      const { payload } = await requestRewrite(
        {
          reportId,
          form: 'response',
          voice: { kind: 'person', name, qid },
          length: 'full',
          inReplyTo,
          ownModel: readOwnModel(),
        },
        {
          onWait: (state) => setWaiting(waitMessage(copy, state)),
        },
      );
      if (payload.ok && payload.rewrite?.profileQid) {
        router.push(`/who/${payload.rewrite.profileQid}/as/${payload.rewrite.id}`);
        return;
      }
      const reason = payload.error?.reason as keyof typeof copy.personErrors | undefined;
      setNeedsPositions(reason === 'no_positions');
      setError(
        reason && reason in copy.personErrors
          ? copy.personErrors[reason]
          : errorText(payload.error, language, copy.requestFailed),
      );
    } catch {
      setError(copy.requestFailed);
    }
    setBusy(false);
    setWaiting(null);
  };

  return (
    <div className={styles.ask}>
      <button
        type="button"
        className="bb-button bb-button--secondary"
        disabled={busy}
        onClick={() => void ask()}
      >
        {busy
          ? copy.by.asking
          : (label ??
            (inReplyTo
              ? copy.by.answerThis(name, simulatedTag(language))
              : copy.by.ask(name, simulatedTag(language))))}
      </button>
      {busy && waiting && (
        <p className={styles.error} aria-live="polite">
          {waiting}
        </p>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
          {needsPositions && qid && (
            <>
              {' '}
              <a href={`/who/${qid}/voice`}>{copy.by.statePositions}</a>
            </>
          )}
        </p>
      )}
    </div>
  );
}
