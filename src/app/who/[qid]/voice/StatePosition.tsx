'use client';

import { DictationField } from '@bitbaum/chatkit/react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { voiceCopy } from '@/lib/config/voice-copy';

import styles from '../../who.module.css';

const DICTATION = { transcribeUrl: '/api/transcribe', rememberKey: 'biaslens:dictation' };

/** The holder states a position in their own words, written or dictated. */
export function StatePosition({ qid }: { qid: string }) {
  const copy = voiceCopy('en').page;
  const router = useRouter();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/profile/voice', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'state', qid, text }),
      });
      const payload = (await response.json()) as { ok?: boolean; error?: { message?: string } };
      if (payload.ok) {
        setText('');
        router.refresh();
      } else setError(payload.error?.message ?? copy.failed);
    } catch {
      setError(copy.offline);
    }
    setBusy(false);
  };

  return (
    <form
      className={styles.section}
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim().length >= 8) void save();
      }}
    >
      <DictationField
        label={copy.stateLabel}
        value={text}
        onValueChange={setText}
        maxLength={600}
        rows={3}
        placeholder={copy.statePlaceholder}
        voice={DICTATION}
      />
      <p className={styles.meta}>{copy.stateHint}</p>
      <button
        type="submit"
        className="bb-button bb-button--primary"
        disabled={busy || text.trim().length < 8}
      >
        {busy ? copy.stating : copy.stateSubmit}
      </button>
      {error && (
        <p role="alert" className={styles.meta}>
          {error}
        </p>
      )}
    </form>
  );
}
