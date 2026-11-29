'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import type { OutputLanguage } from '@/lib/config/languages';
import { readOwnModel } from '@/lib/client/local';
import { rewriteCopy } from '@/lib/config/rewrite-copy';

import styles from './voices.module.css';

/**
 * "Write AI Alex Karp's answer": the next voice in the argument, one tap from
 * the one just read. The answer is made from the same reading, published on
 * that person's profile under its label, and opened.
 */
export function AskVoice({
  reportId,
  name,
  language,
}: {
  reportId: string;
  name: string;
  language: OutputLanguage;
}) {
  const copy = rewriteCopy(language);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ask = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/rewrite', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          reportId,
          form: 'response',
          voice: { kind: 'person', name, qid: null },
          length: 'full',
          ownModel: readOwnModel(),
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        rewrite?: { id: string; profileQid?: string | null };
        error?: { message?: string; reason?: keyof typeof copy.personErrors };
      };
      if (payload.ok && payload.rewrite?.profileQid) {
        router.push(`/who/${payload.rewrite.profileQid}/as/${payload.rewrite.id}`);
        return;
      }
      const reason = payload.error?.reason;
      setError(
        reason && reason in copy.personErrors
          ? copy.personErrors[reason]
          : (payload.error?.message ?? copy.requestFailed),
      );
    } catch {
      setError(copy.requestFailed);
    }
    setBusy(false);
  };

  return (
    <div className={styles.ask}>
      <button
        type="button"
        className="bb-button bb-button--secondary"
        disabled={busy}
        onClick={() => void ask()}
      >
        {busy ? copy.by.asking : copy.by.ask(name)}
      </button>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
