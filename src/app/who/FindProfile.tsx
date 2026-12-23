'use client';

import { DictationField } from '@bitbaum/chatkit/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { CommonsImage } from '@/app/_components/profile/CommonsImage';
import type { OutputLanguage } from '@/lib/config/languages';
import { whoCopy } from '@/lib/config/who-copy';

import { badLink } from './new/CreateProfile';
import styles from './who.module.css';

type Found = {
  qid: string;
  label: string;
  description: string | null;
  kind: 'person' | 'outlet' | 'organisation' | 'country';
  exact: boolean;
  died: string | null;
  image: { src: string; page: string } | null;
  wikidataUrl: string;
  wikipediaUrl: string;
  exists: boolean;
};
type NotOffered = { qid: string; label: string; description: string | null; reason: string };
type Source = { url: string; title: string | null; problem: string | null };

/**
 * Find a person or outlet on the public record and open their page, or
 * start one for a public person who is not there. The reader always picks;
 * nothing is guessed. In the reader's language.
 */
export function FindProfile({
  signedIn,
  initial = '',
  language,
}: {
  signedIn: boolean;
  initial?: string;
  language: OutputLanguage;
}) {
  const all = whoCopy(language);
  const copy = all.find;
  const problem = (code: string): string =>
    code in copy.problems ? copy.problems[code as keyof typeof copy.problems] : code;
  const router = useRouter();
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ found: Found[]; notOffered: NotOffered[] } | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [about, setAbout] = useState('');
  const [links, setLinks] = useState(['', '', '']);
  const [sources, setSources] = useState<Source[] | null>(null);
  const [sent, setSent] = useState(false);

  const search = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const typed = name.trim();
    if (typed.length < 2) return;
    setBusy('search');
    setError(null);
    setResult(null);
    setSuggesting(false);
    setSent(false);
    try {
      const response = await fetch(
        `/api/profile/find?name=${encodeURIComponent(typed)}&lang=${language}`,
      );
      const payload = await response.json();
      if (!payload.ok) setError(payload.error?.message ?? copy.searchFailed);
      else setResult({ found: payload.found, notOffered: payload.notOffered });
    } catch {
      setError(copy.unreachable);
    }
    setBusy(null);
  };

  // Arriving from a name elsewhere (?find=…): search for it once, straight away.
  const started = useRef(false);
  useEffect(() => {
    if (initial && !started.current) {
      started.current = true;
      void search();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const open = async (item: Found) => {
    if (item.exists) return router.push(`/who/${item.qid}`);
    setBusy(item.qid);
    setError(null);
    try {
      const response = await fetch('/api/profile/find', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ qid: item.qid }),
      });
      const payload = await response.json();
      if (payload.ok) return router.push(payload.path);
      setError(payload.error?.message ?? copy.makeFailed);
    } catch {
      setError(copy.unreachable);
    }
    setBusy(null);
  };

  const suggest = async (event: React.FormEvent) => {
    event.preventDefault();
    const bad = badLink(links);
    if (bad) {
      setError(copy.badLink(bad));
      return;
    }
    setBusy('suggest');
    setError(null);
    setSources(null);
    try {
      const response = await fetch('/api/profile/start', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          about: about.trim(),
          urls: links.map((link) => link.trim()).filter(Boolean),
        }),
      });
      const payload = await response.json();
      setSources(payload.sources ?? payload.error?.sources ?? null);
      if (payload.ok && payload.path) return router.push(payload.path);
      setError(payload.error?.message ?? copy.startFailed);
    } catch {
      setError(copy.unreachable);
    }
    setBusy(null);
  };

  return (
    <section className={styles.section} aria-labelledby="find-title">
      <h2 id="find-title">{copy.title}</h2>
      <form className={styles.find} onSubmit={search} role="search">
        <label htmlFor="find-name">{copy.label}</label>
        <div className={styles.findRow}>
          <input
            id="find-name"
            type="search"
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            maxLength={120}
            autoComplete="off"
            placeholder={copy.placeholder}
          />
          <button
            type="submit"
            className="bb-button bb-button--secondary"
            disabled={!!busy || name.trim().length < 2}
          >
            {busy === 'search' ? copy.searching : copy.search}
          </button>
        </div>
        <p className={styles.note}>{copy.note}</p>
      </form>

      {result && (
        <div aria-live="polite">
          {result.found.length > 0 ? (
            <>
              {result.found.length > 1 && (
                <p className={styles.note}>{copy.matches(result.found.length)}</p>
              )}
              <ul className={styles.list}>
                {result.found.map((item) => (
                  <li key={item.qid} className={`${styles.item} ${styles.match}`}>
                    {item.image && (
                      <CommonsImage
                        src={item.image.src}
                        alt=""
                        width={56}
                        height={56}
                        className={styles.thumb}
                      />
                    )}
                    <div>
                      <strong>{item.label}</strong>
                      <p className={styles.meta}>
                        {item.description ?? all.kind[item.kind]}
                        {item.died ? ` · ${copy.died(item.died)}` : ''} ·{' '}
                        <a href={item.wikipediaUrl} target="_blank" rel="noopener noreferrer">
                          Wikipedia
                        </a>{' '}
                        ·{' '}
                        <a href={item.wikidataUrl} target="_blank" rel="noopener noreferrer">
                          Wikidata
                        </a>
                      </p>
                      <button
                        type="button"
                        className="bb-button bb-button--secondary"
                        disabled={!!busy}
                        onClick={() => void open(item)}
                      >
                        {busy === item.qid ? copy.opening : item.exists ? copy.open : copy.make}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>{copy.nothing}</p>
          )}
          {result.notOffered.length > 0 && (
            <details className={styles.note}>
              <summary>{copy.notOffered(result.notOffered.length)}</summary>
              <ul>
                {result.notOffered.map((item) => (
                  <li key={item.qid}>
                    {item.label}
                    {item.description ? `, ${item.description}` : ''}:{' '}
                    {item.reason === 'no_article' ? copy.noArticle : copy.notKind}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <p>
            {copy.notThisOne}{' '}
            <button type="button" className={styles.linkButton} onClick={() => setSuggesting(true)}>
              {copy.addPerson}
            </button>
          </p>
        </div>
      )}

      {suggesting &&
        (signedIn ? (
          sent ? null : (
            <form className={styles.find} onSubmit={suggest} noValidate>
              <p className={styles.note}>{copy.suggestNote}</p>
              <DictationField
                label={copy.role}
                value={about}
                onValueChange={setAbout}
                maxLength={300}
                rows={2}
                placeholder={copy.rolePlaceholder}
                voice={{ transcribeUrl: '/api/transcribe', rememberKey: 'biaslens:dictation' }}
              />
              <fieldset className={styles.links}>
                <legend>{copy.linksLegend}</legend>
                {links.map((link, index) => (
                  <input
                    key={index}
                    type="url"
                    inputMode="url"
                    aria-label={copy.link(index + 1)}
                    placeholder={index === 0 ? 'https://' : copy.anotherLink}
                    value={link}
                    onChange={(event) =>
                      setLinks(links.map((old, at) => (at === index ? event.target.value : old)))
                    }
                  />
                ))}
              </fieldset>
              <button
                type="submit"
                className="bb-button bb-button--primary"
                disabled={!!busy || about.trim().length < 10 || !links.some((link) => link.trim())}
              >
                {busy === 'suggest' ? copy.checking : copy.start(name.trim() || copy.thisPerson)}
              </button>
            </form>
          )
        ) : (
          <>
            <p>
              <Link href="/sign-in?next=%2Fwho">{copy.signIn}</Link>
            </p>
            <p className={styles.note}>{copy.signInToAdd}</p>
          </>
        ))}

      {sources && sources.length > 0 && (
        <ul className={styles.list}>
          {sources.map((source) => (
            <li key={source.url} className={styles.meta}>
              <a href={source.url} target="_blank" rel="noopener noreferrer">
                {source.title || source.url}
              </a>
              : {source.problem ? problem(source.problem) : copy.namesThem}
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </section>
  );
}
