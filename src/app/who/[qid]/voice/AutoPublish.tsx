'use client';

import { useState } from 'react';

import { voiceCopy } from '@/lib/config/voice-copy';

/** The holder's switch: does their AI voice publish without asking first? Off by default. */
export function AutoPublish({ qid, initial }: { qid: string; initial: boolean }) {
  const copy = voiceCopy('en').page;
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = async (next: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/profile/voice', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'autopublish', qid, on: next }),
      });
      const payload = (await response.json()) as { ok?: boolean; error?: { message?: string } };
      if (payload.ok) setOn(next);
      else setError(payload.error?.message ?? copy.failed);
    } catch {
      setError(copy.offline);
    }
    setBusy(false);
  };

  return (
    <div>
      <label>
        <input
          type="checkbox"
          checked={on}
          disabled={busy}
          onChange={(event) => void toggle(event.target.checked)}
        />{' '}
        {copy.autoPublish}
      </label>
      <p aria-live="polite">
        {on ? copy.autoOn : copy.autoOff}
        {error && <> {error}</>}
      </p>
    </div>
  );
}
