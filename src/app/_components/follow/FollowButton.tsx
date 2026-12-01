'use client';

import Link from 'next/link';
import { useState } from 'react';

/**
 * Follow a profile: what comes in about it appears on My desk. Signed out,
 * it says why to sign in instead of doing nothing.
 */
export function FollowButton({
  qid,
  name,
  signedIn,
  initial,
}: {
  qid: string;
  name: string;
  signedIn: boolean;
  initial: boolean;
}) {
  const [following, setFollowing] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!signedIn)
    return (
      <p>
        <Link href={`/sign-in?next=${encodeURIComponent(`/who/${qid}`)}`}>Sign in</Link> to follow{' '}
        {name}: new readings and texts about them then appear on your desk.
      </p>
    );

  const toggle = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/follow', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ qid, follow: !following }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        following?: boolean;
        error?: { message?: string };
      };
      if (payload.ok) setFollowing(!!payload.following);
      else setError(payload.error?.message ?? 'That did not work. Please try again.');
    } catch {
      setError('Could not reach the service. Check your connection and try again.');
    }
    setBusy(false);
  };

  return (
    <div>
      <button
        type="button"
        className={`bb-button ${following ? 'bb-button--secondary' : 'bb-button--primary'}`}
        aria-pressed={following}
        disabled={busy}
        onClick={() => void toggle()}
      >
        {following ? `Following ${name}` : `Follow ${name}`}
      </button>
      <p aria-live="polite">
        {following ? (
          <>
            New readings and texts about {name} appear on <Link href="/desk">My desk</Link>. Only
            you see whom you follow.
          </>
        ) : null}
        {error}
      </p>
    </div>
  );
}
