'use client';

import { useState } from 'react';

/** The holder's switch: does their AI voice publish without asking first? Off by default. */
export function AutoPublish({ qid, initial }: { qid: string; initial: boolean }) {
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
      else setError(payload.error?.message ?? 'That did not work. Please try again.');
    } catch {
      setError('Could not reach the service. Check your connection and try again.');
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
        Publish my AI voice&apos;s answers without asking me first
      </label>
      <p aria-live="polite">
        {on
          ? 'New answers appear on your profile at once, labelled as AI. You can still take any back.'
          : 'New answers wait as drafts until you approve them.'}
        {error && <> {error}</>}
      </p>
    </div>
  );
}
