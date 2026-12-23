'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

/** Paste or drop the shared markdown source file. FEATURE_ARTICLE_IMPORT. */
export function ImportForm({ labels }: { labels: { submit: string; source: string } }) {
  const router = useRouter();
  const [source, setSource] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setMessage(null);
        try {
          const response = await fetch('/api/articles/import', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ source }),
          });
          const body = (await response.json()) as {
            ok?: boolean;
            id?: string;
            error?: { message?: string; problems?: string[] };
          };
          if (!response.ok || !body.ok || !body.id) {
            setMessage(body.error?.problems?.join(' ') || body.error?.message || 'Import failed.');
            return;
          }
          router.push(`/articles/${body.id}`);
        } catch {
          setMessage('Import failed.');
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        {labels.source}
        <textarea
          value={source}
          onChange={(event) => setSource(event.target.value)}
          rows={18}
          required
          style={{ display: 'block', width: '100%', marginTop: 8, minHeight: 240 }}
        />
      </label>
      <p>
        <button className="bb-button bb-button--primary" type="submit" disabled={busy}>
          {labels.submit}
        </button>
      </p>
      {message ? <p role="alert">{message}</p> : null}
    </form>
  );
}
