'use client';

import { useState } from 'react';

import styles from './delete-draft.module.css';

/**
 * Delete one of your own pieces, with a confirm. The server checks that you
 * are the author (DELETE /api/writing/<id>); this only asks first.
 */
export function DeleteDraft({
  id,
  label = 'Delete draft',
  onDeleted,
}: {
  id: string;
  label?: string;
  onDeleted: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setDeleting(true);
    setError(null);
    try {
      const response = await fetch(`/api/writing/${id}`, { method: 'DELETE' });
      const payload = (await response.json()) as { ok?: boolean; error?: { message?: string } };
      if (!payload.ok) {
        setError(payload.error?.message ?? 'The draft could not be deleted.');
        setDeleting(false);
        setConfirming(false);
        return;
      }
      onDeleted();
    } catch {
      setError('The draft could not be deleted. Check your connection and try again.');
      setDeleting(false);
    }
  };

  return (
    <span className={styles.root}>
      {confirming ? (
        <span className={styles.confirm} role="group" aria-label={label}>
          <span>Delete this draft? This cannot be undone.</span>
          <button
            type="button"
            className={`${styles.button} ${styles.danger}`}
            disabled={deleting}
            onClick={remove}
          >
            {deleting ? 'Deleting…' : 'Yes, delete'}
          </button>
          <button
            type="button"
            className={styles.button}
            disabled={deleting}
            onClick={() => setConfirming(false)}
          >
            Keep it
          </button>
        </span>
      ) : (
        <button type="button" className={styles.button} onClick={() => setConfirming(true)}>
          {label}
        </button>
      )}
      {error && (
        <span role="alert" className={styles.error}>
          {error}
        </span>
      )}
    </span>
  );
}
