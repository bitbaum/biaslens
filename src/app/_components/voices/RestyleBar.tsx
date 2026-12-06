'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { requestRewrite, waitMessage } from '@/lib/client/rewrite-request';
import { readOwnModel } from '@/lib/client/local';
import { errorText } from '@/lib/client/api-error';
import type { OutputLanguage } from '@/lib/config/languages';
import { RESTYLES, type Restyle } from '@/lib/config/rewrite-modes';
import { rewriteCopy } from '@/lib/config/rewrite-copy';

import styles from './voices.module.css';

/**
 * Sharper, calmer, shorter, longer, another take: one tap writes the text
 * again with the same positions, and opens the new one. What the model is
 * told for each is BiasLens's own wording (`RESTYLE_INSTRUCTIONS`).
 */
export function RestyleBar({
  qid,
  rewriteId,
  reportId,
  language,
}: {
  qid: string;
  rewriteId: string;
  reportId: string;
  language: OutputLanguage;
}) {
  const copy = rewriteCopy(language);
  const router = useRouter();
  const [busy, setBusy] = useState<Restyle | null>(null);
  const [waiting, setWaiting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (how: Restyle) => {
    setBusy(how);
    setError(null);
    try {
      const { payload } = await requestRewrite(
        {
          reportId,
          // The server takes voice, form and length from the earlier text.
          form: 'response',
          voice: { kind: 'biaslens' },
          length: 'full',
          restyle: { rewriteId, how },
          ownModel: readOwnModel(),
        },
        {
          onWait: (state) => setWaiting(waitMessage(copy, state)),
        },
      );
      if (payload.ok && payload.rewrite) {
        router.push(`/who/${payload.rewrite.profileQid ?? qid}/as/${payload.rewrite.id}`);
        return;
      }
      // A refusal with a reason has a sentence of its own; never show the code.
      const reason = payload.error?.reason as keyof typeof copy.personErrors | undefined;
      setError(
        reason && reason in copy.personErrors
          ? copy.personErrors[reason]
          : errorText(payload.error, language, copy.requestFailed),
      );
    } catch {
      setError(copy.requestFailed);
    }
    setBusy(null);
    setWaiting(null);
  };

  return (
    <section className={styles.restyle} aria-labelledby="restyle-title">
      <h2 id="restyle-title">{copy.restyle.title}</h2>
      <div className={styles.restyleRow} role="group" aria-label={copy.restyle.title}>
        {RESTYLES.map((how) => (
          <button
            key={how}
            type="button"
            className="bb-button bb-button--secondary"
            aria-pressed={busy === how}
            disabled={!!busy}
            onClick={() => void run(how)}
          >
            {busy === how ? copy.by.asking : copy.restyle.options[how]}
          </button>
        ))}
      </div>
      <p className={styles.hint} aria-live="polite">
        {busy ? (waiting ?? copy.by.asking) : copy.restyle.hint}
      </p>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </section>
  );
}
