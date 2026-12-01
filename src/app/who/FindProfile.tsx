'use client';

import { DictationField } from '@bitbaum/chatkit/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { CommonsImage } from '@/app/_components/profile/CommonsImage';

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

const KIND_LABEL: Record<Found['kind'], string> = {
  person: 'Person',
  outlet: 'Outlet',
  organisation: 'Organisation',
  country: 'Country',
};

const PROBLEM: Record<string, string> = {
  unreadable: 'could not be opened',
  social: 'a social media profile does not count',
  does_not_name: 'does not name them in full',
};

/**
 * Find a person or outlet on the public record and open their page, or
 * start one for a public person who is not there. The reader always picks;
 * nothing is guessed.
 */
export function FindProfile({ signedIn, initial = '' }: { signedIn: boolean; initial?: string }) {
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
      const response = await fetch(`/api/profile/find?name=${encodeURIComponent(typed)}&lang=en`);
      const payload = await response.json();
      if (!payload.ok) setError(payload.error?.message ?? 'The search did not work.');
      else setResult({ found: payload.found, notOffered: payload.notOffered });
    } catch {
      setError('Could not reach the service. Check your connection and try again.');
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
      setError(payload.error?.message ?? 'The page could not be made.');
    } catch {
      setError('Could not reach the service. Check your connection and try again.');
    }
    setBusy(null);
  };

  const suggest = async (event: React.FormEvent) => {
    event.preventDefault();
    const bad = badLink(links);
    if (bad) {
      setError(
        `Link ${bad} is not a full web address. Start it with https:// or leave the field empty.`,
      );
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
      setError(payload.error?.message ?? 'The profile could not be started.');
    } catch {
      setError('Could not reach the service. Check your connection and try again.');
    }
    setBusy(null);
  };

  return (
    <section className={styles.section} aria-labelledby="find-title">
      <h2 id="find-title">Find or add a profile</h2>
      <form className={styles.find} onSubmit={search} role="search">
        <label htmlFor="find-name">
          Name of a person, a media outlet, a company or organisation, or a country
        </label>
        <div className={styles.findRow}>
          <input
            id="find-name"
            type="search"
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            maxLength={120}
            autoComplete="off"
            placeholder="e.g. Alex Karp, Republik, Palantir, Switzerland"
          />
          <button
            type="submit"
            className="bb-button bb-button--primary"
            disabled={!!busy || name.trim().length < 2}
          >
            {busy === 'search' ? 'Searching…' : 'Search'}
          </button>
        </div>
        <p className={styles.note}>
          Searches the public record (Wikidata). A profile is made only for someone with a Wikipedia
          article, so it is never about a private person or the wrong one.
        </p>
      </form>

      {result && (
        <div aria-live="polite">
          {result.found.length > 0 ? (
            <>
              {result.found.length > 1 && (
                <p className={styles.note}>
                  {result.found.length} matches. Pick the one you mean; the description tells them
                  apart.
                </p>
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
                        {item.description ?? KIND_LABEL[item.kind]}
                        {item.died ? ` · died ${item.died}` : ''} ·{' '}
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
                        {busy === item.qid
                          ? 'Opening…'
                          : item.exists
                            ? 'Open the profile'
                            : 'Make and open the profile'}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>Nothing with a Wikipedia article was found under that name.</p>
          )}
          {result.notOffered.length > 0 && (
            <details className={styles.note}>
              <summary>
                {result.notOffered.length} more on Wikidata that cannot have a profile
              </summary>
              <ul>
                {result.notOffered.map((item) => (
                  <li key={item.qid}>
                    {item.label}
                    {item.description ? `, ${item.description}` : ''}:{' '}
                    {item.reason === 'no_article'
                      ? 'no Wikipedia article'
                      : 'not a person, outlet, organisation or country'}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <p>
            Not the one you mean?{' '}
            <button type="button" className={styles.linkButton} onClick={() => setSuggesting(true)}>
              Add this person
            </button>
          </p>
        </div>
      )}

      {suggesting &&
        (signedIn ? (
          sent ? null : (
            <form className={styles.find} onSubmit={suggest} noValidate>
              <p className={styles.note}>
                For someone with a public role who is not on Wikipedia. Give links to public sources
                that name them in full: a news article, a publisher&apos;s or employer&apos;s page.
                Each link is opened and checked. The profile is made at once and says plainly that a
                reader started it, that it is not verified, and that it shows only what these
                sources say. The person can hold it or have it removed.
              </p>
              <DictationField
                label="Their public role, in one line"
                value={about}
                onValueChange={setAbout}
                maxLength={300}
                rows={2}
                placeholder="e.g. translator and union officer, quoted in the press on aid work"
                voice={{ transcribeUrl: '/api/transcribe', rememberKey: 'biaslens:dictation' }}
              />
              <fieldset className={styles.links}>
                <legend>1 to 3 links to public sources that name them</legend>
                {links.map((link, index) => (
                  <input
                    key={index}
                    type="url"
                    inputMode="url"
                    aria-label={`Link ${index + 1}`}
                    placeholder={index === 0 ? 'https://' : 'Another link (optional)'}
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
                {busy === 'suggest'
                  ? 'Checking the links…'
                  : `Start the profile of ${name.trim() || 'this person'}`}
              </button>
            </form>
          )
        ) : (
          <p>
            <Link href="/sign-in?next=%2Fwho">Sign in</Link> to add a person. Starting a profile
            needs an account, so the person can be asked about it and have it removed.
          </p>
        ))}

      {sources && sources.length > 0 && (
        <ul className={styles.list}>
          {sources.map((source) => (
            <li key={source.url} className={styles.meta}>
              <a href={source.url} target="_blank" rel="noopener noreferrer">
                {source.title || source.url}
              </a>
              : {source.problem ? PROBLEM[source.problem] : 'names them'}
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
