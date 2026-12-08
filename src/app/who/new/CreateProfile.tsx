'use client';

import { DictationField } from '@bitbaum/chatkit/react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import type { OutputLanguage } from '@/lib/config/languages';
import { whoCopy } from '@/lib/config/who-copy';

import styles from '../who.module.css';

/** The first link that is not a full web address, by its number, or null. */
export function badLink(links: string[]): number | null {
  const index = links.findIndex(
    (link) => link.trim() && !/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(link.trim()),
  );
  return index < 0 ? null : index + 1;
}

export function CreateProfile({
  defaultName,
  language,
}: {
  defaultName: string;
  language: OutputLanguage;
}) {
  const { find, new: copy } = whoCopy(language);
  const router = useRouter();
  const [name, setName] = useState(defaultName);
  const [about, setAbout] = useState('');
  const [links, setLinks] = useState(['', '']);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const bad = badLink(links);
    if (bad) {
      setError(find.badLink(bad));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/profile/own', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          about: about.trim(),
          links: links.map((link) => link.trim()).filter(Boolean),
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        path?: string;
        error?: { message?: string };
      };
      if (payload.ok && payload.path) return router.push(payload.path);
      setError(payload.error?.message ?? copy.failed);
    } catch {
      setError(find.unreachable);
    }
    setBusy(false);
  };

  return (
    // The page says what is wrong with a field, in its own words, not the browser's bubble.
    <form className={styles.find} onSubmit={submit} noValidate>
      <label htmlFor="own-name">{copy.name}</label>
      <input
        id="own-name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        minLength={2}
        maxLength={120}
        autoComplete="name"
        required
      />
      <DictationField
        label={copy.about}
        value={about}
        onValueChange={setAbout}
        maxLength={300}
        rows={2}
        placeholder={copy.aboutPlaceholder}
        voice={{ transcribeUrl: '/api/transcribe', rememberKey: 'biaslens:dictation' }}
      />
      <fieldset className={styles.links}>
        <legend>{copy.links}</legend>
        {links.map((link, index) => (
          <input
            key={index}
            type="url"
            inputMode="url"
            aria-label={find.link(index + 1)}
            placeholder="https://"
            value={link}
            onChange={(event) =>
              setLinks(links.map((old, at) => (at === index ? event.target.value : old)))
            }
          />
        ))}
      </fieldset>
      <p className={styles.note}>{copy.note}</p>
      <button
        type="submit"
        className="bb-button bb-button--primary"
        disabled={busy || name.trim().length < 2}
      >
        {busy ? copy.making : copy.submit}
      </button>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </form>
  );
}
