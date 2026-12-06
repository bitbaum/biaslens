'use client';

import { useState } from 'react';

import { errorText, type ApiError } from '@/lib/client/api-error';
import type { OutputLanguage } from '@/lib/config/languages';
import { rewriteCopy } from '@/lib/config/rewrite-copy';

import styles from './annotated.module.css';

/**
 * Ask the article about one passage, without leaving the page. The question
 * is written out and can be changed before anything is sent; the answer uses
 * only the article's own text, which the server reads again and checks.
 */
export function AskPassage({
  reportId,
  quote,
  language,
}: {
  reportId: string;
  quote: string;
  language: OutputLanguage;
}) {
  const copy = rewriteCopy(language).notes;
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState(() => copy.askQuestion(quote.slice(0, 300)));
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<{ text: string; quote: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open)
    return (
      <button type="button" className={styles.link} onClick={() => setOpen(true)}>
        {copy.askAi}
      </button>
    );

  const ask = async () => {
    setBusy(true);
    setError(null);
    setAnswer(null);
    try {
      const response = await fetch('/api/article-chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reportId, question: question.trim(), outputLanguage: language }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        answer?: string;
        sourceQuote?: string | null;
        error?: ApiError;
      };
      if (payload.ok && payload.answer)
        setAnswer({ text: payload.answer, quote: payload.sourceQuote ?? null });
      else
        setError(
          errorText(
            payload.error,
            language,
            errorText({ code: 'MODEL_UNAVAILABLE' }, language),
            response.status,
          ),
        );
    } catch {
      setError(errorText({ code: 'NETWORK' }, language));
    }
    setBusy(false);
  };

  return (
    <div className={styles.ask}>
      <label className={styles.askLabel}>
        <span className={styles.visuallyHidden}>{copy.askAi}</span>
        <input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          maxLength={1_000}
        />
      </label>
      <button
        type="button"
        className="bb-button bb-button--secondary"
        disabled={busy || question.trim().length < 5}
        onClick={() => void ask()}
      >
        {busy ? copy.asking : copy.askSend}
      </button>
      <div aria-live="polite">
        {answer && (
          <>
            <p className={styles.why}>{answer.text}</p>
            {answer.quote && (
              <blockquote className={styles.askQuote}>
                <p>{answer.quote}</p>
                <cite>{copy.askFrom}</cite>
              </blockquote>
            )}
            <p className={styles.explain}>{copy.askNote}</p>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );
}
