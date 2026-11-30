'use client';

import Link from 'next/link';
import { useState } from 'react';

import { ROUTES } from '@/lib/config/routes';
import { voiceCopy } from '@/lib/config/voice-copy';
import { zurichTime } from '@/lib/format-time';

import styles from '../../who.module.css';

interface Item {
  id: string;
  text: string;
  passage: string | null;
  rewriteId: string | null;
  createdAt: string;
}

/** What the holder stated, each one they can take back. */
export function Positions({ qid, positions }: { qid: string; positions: Item[] }) {
  const copy = voiceCopy('en');
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!positions.length) return <p className={styles.meta}>{copy.page.noPositions}</p>;

  const withdraw = async (id: string) => {
    setBusy(id);
    setError(null);
    try {
      const response = await fetch('/api/profile/voice', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'withdraw-position', positionId: id }),
      });
      const payload = (await response.json()) as { ok?: boolean; error?: { message?: string } };
      if (payload.ok) setGone((current) => new Set(current).add(id));
      else setError(payload.error?.message ?? copy.failed);
    } catch {
      setError(copy.failed);
    }
    setBusy(null);
  };

  return (
    <>
      <ul className={styles.list}>
        {positions.map((position) => (
          <li key={position.id} className={styles.row}>
            <div>
              <p className={styles.position}>{position.text}</p>
              <p className={styles.meta}>
                {zurichTime(position.createdAt)}
                {position.passage && position.rewriteId && (
                  <>
                    {' · '}
                    {copy.page.fromText}{' '}
                    <Link href={`${ROUTES.who}/${qid}/as/${position.rewriteId}`}>
                      «{position.passage.slice(0, 80)}
                      {position.passage.length > 80 ? '…' : ''}»
                    </Link>
                  </>
                )}
              </p>
            </div>
            {gone.has(position.id) ? (
              <span className={styles.meta}>{copy.page.withdrawn}</span>
            ) : (
              <button
                type="button"
                className="bb-button bb-button--secondary"
                disabled={busy === position.id}
                onClick={() => void withdraw(position.id)}
              >
                {copy.page.withdraw}
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className={styles.meta}>
          {error}
        </p>
      )}
    </>
  );
}
