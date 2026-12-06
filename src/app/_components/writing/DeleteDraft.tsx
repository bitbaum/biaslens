'use client';

import { useState } from 'react';

import { errorText, type ApiError } from '@/lib/client/api-error';
import type { OutputLanguage } from '@/lib/config/languages';

import styles from './delete-draft.module.css';

export interface DeleteLabels {
  confirm: string;
  yes: string;
  keep: string;
  deleting: string;
  failed: string;
}

const DRAFT_LABELS: DeleteLabels = {
  confirm: 'Delete this draft? This cannot be undone.',
  yes: 'Yes, delete',
  keep: 'Keep it',
  deleting: 'Deleting…',
  failed: 'The draft could not be deleted.',
};

/**
 * Delete one of your own things, with a confirm: a piece (DELETE
 * /api/writing/<id>) or a reading (`endpoint` /api/reports/<id>). The server
 * checks that it is yours; this only asks first.
 */
export function DeleteDraft({
  id,
  label = 'Delete draft',
  endpoint = `/api/writing/${id}`,
  labels = DRAFT_LABELS,
  language = 'en',
  onDeleted,
}: {
  id: string;
  label?: string;
  endpoint?: string;
  labels?: DeleteLabels;
  /** The language `labels` are in: a refusal is worded in it too. */
  language?: OutputLanguage;
  onDeleted: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setDeleting(true);
    setError(null);
    try {
      const response = await fetch(endpoint, { method: 'DELETE' });
      const payload = (await response.json()) as { ok?: boolean; error?: ApiError };
      if (!payload.ok) {
        setError(errorText(payload.error, language, labels.failed, response.status));
        setDeleting(false);
        setConfirming(false);
        return;
      }
      onDeleted();
    } catch {
      setError(labels.failed);
      setDeleting(false);
    }
  };

  return (
    <span className={styles.root}>
      {confirming ? (
        <span className={styles.confirm} role="group" aria-label={label}>
          <span>{labels.confirm}</span>
          <button
            type="button"
            className={`${styles.button} ${styles.danger}`}
            disabled={deleting}
            onClick={remove}
          >
            {deleting ? labels.deleting : labels.yes}
          </button>
          <button
            type="button"
            className={styles.button}
            disabled={deleting}
            onClick={() => setConfirming(false)}
          >
            {labels.keep}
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
