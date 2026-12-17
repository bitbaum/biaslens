'use client';

import { DictationField } from '@bitbaum/chatkit/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { authorCopy, type AuthorCopy } from '@/lib/config/author-copy';
import type { OutputLanguage } from '@/lib/config/languages';
import {
  authorPath,
  BIO_MAX,
  HANDLE_MAX,
  initialOf,
  LINK_LABEL_MAX,
  LINKS_MAX,
  NAME_MAX,
  normaliseHandle,
  type AuthorLink,
  type ProfileProblem,
} from '@/lib/authors/profile';

import styles from './author-editor.module.css';

/** What the editor starts from: the saved profile, or nothing yet. */
export interface EditableProfile {
  handle: string;
  displayName: string;
  bio: string;
  portrait: string | null;
  links: AuthorLink[];
}

type Field = ProfileProblem['field'];

const VOICE = { transcribeUrl: '/api/transcribe', rememberKey: 'biaslens:dictation' };
const ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];

/** The words for one field's problem. */
function problemText(c: AuthorCopy, problem: ProfileProblem): string {
  switch (problem.field) {
    case 'handle':
      return {
        short: c.handleShort,
        long: c.handleLong,
        shape: c.handleShape,
        reserved: c.handleReserved,
        owner: c.handleOwner,
        taken: c.handleTaken,
      }[problem.problem];
    case 'displayName':
      return { missing: c.nameMissing, long: c.nameLong, owner: c.nameOwner }[problem.problem];
    case 'bio':
      return c.bioLong;
    case 'portrait':
      return c.portraitInvalid;
    case 'links':
      return problem.problem === 'many' ? c.linksMany : c.linksInvalid;
  }
}

/**
 * The writer's own author page, edited: address, name, one line, portrait
 * and links. Used in settings and on the page itself (`?edit=1`). Shows
 * nothing it was not given: never the account's email or name.
 */
export function AuthorProfileEditor({
  language,
  initial,
  signedIn,
  returnToPage = false,
}: {
  language: OutputLanguage;
  initial: EditableProfile | null;
  signedIn: boolean;
  /** On the profile page: go back to it after saving. */
  returnToPage?: boolean;
}) {
  const c = authorCopy(language);
  const router = useRouter();
  const [profile, setProfile] = useState<EditableProfile>(
    initial ?? { handle: '', displayName: '', bio: '', portrait: null, links: [] },
  );
  const [savedHandle, setSavedHandle] = useState(initial?.handle ?? null);
  const [problems, setProblems] = useState<Partial<Record<Field, string>>>({});
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed' | 'uploading'>('idle');

  if (!signedIn) {
    return (
      <section className={styles.editor} aria-labelledby="author-editor-title">
        <h2 id="author-editor-title">{c.editorTitle}</h2>
        <p className={styles.hint}>{c.signIn}</p>
        <p>
          <Link className="bb-button bb-button--secondary" href="/sign-in?next=/settings">
            {c.signInLink}
          </Link>
        </p>
      </section>
    );
  }

  const busy = state === 'saving' || state === 'uploading';
  const change = (next: Partial<EditableProfile>) => {
    setProfile((current) => ({ ...current, ...next }));
    setProblems((current) => {
      const rest = { ...current };
      for (const key of Object.keys(next) as Field[]) delete rest[key];
      return rest;
    });
    if (state === 'saved' || state === 'failed') setState('idle');
  };
  const setLink = (index: number, next: Partial<AuthorLink>) =>
    change({
      links: profile.links.map((link, i) => (i === index ? { ...link, ...next } : link)),
    });

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPT.includes(file.type)) {
      setProblems((current) => ({ ...current, portrait: c.uploadFailed }));
      return;
    }
    setState('uploading');
    const form = new FormData();
    form.set('file', file);
    form.set('alt', c.portraitAlt(profile.displayName || profile.handle));
    try {
      const response = await fetch('/api/images/upload', { method: 'POST', body: form });
      const body = (await response.json().catch(() => null)) as { ok?: boolean; url?: string };
      if (body?.ok && body.url) change({ portrait: body.url });
      else setProblems((current) => ({ ...current, portrait: c.uploadFailed }));
    } catch {
      setProblems((current) => ({ ...current, portrait: c.uploadFailed }));
    } finally {
      setState((current) => (current === 'uploading' ? 'idle' : current));
    }
  };

  const save = async () => {
    setState('saving');
    setProblems({});
    try {
      const response = await fetch('/api/author', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(profile),
      });
      const body = (await response.json().catch(() => null)) as {
        ok?: boolean;
        profile?: EditableProfile;
        error?: { code?: string; problems?: ProfileProblem[] };
      } | null;
      if (body?.ok && body.profile) {
        setProfile(body.profile);
        setSavedHandle(body.profile.handle);
        setState('saved');
        if (returnToPage) {
          router.push(authorPath(body.profile.handle));
          router.refresh();
        }
        return;
      }
      if (body?.error?.problems?.length) {
        setProblems(
          Object.fromEntries(
            body.error.problems.map((problem) => [problem.field, problemText(c, problem)]),
          ),
        );
        setState('idle');
        return;
      }
      setState('failed');
    } catch {
      setState('failed');
    }
  };

  const describe = (field: Field, hint?: string) =>
    [hint, problems[field] ? `author-${field}-problem` : null].filter(Boolean).join(' ') ||
    undefined;
  const problem = (field: Field) =>
    problems[field] ? (
      <p id={`author-${field}-problem`} className={styles.problem}>
        {problems[field]}
      </p>
    ) : null;
  const path = authorPath(normaliseHandle(profile.handle) || '…');

  return (
    <section className={styles.editor} aria-labelledby="author-editor-title">
      <h2 id="author-editor-title">{c.editorTitle}</h2>
      <p className={styles.hint}>{c.editorIntro}</p>
      <form
        className={styles.form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className={styles.field}>
          <label htmlFor="author-handle">{c.handleLabel}</label>
          <div className={styles.handleRow}>
            <span className={styles.prefix} aria-hidden="true">
              /author/
            </span>
            <input
              id="author-handle"
              className="bb-control"
              value={profile.handle}
              onChange={(event) => change({ handle: event.target.value })}
              maxLength={HANDLE_MAX + 1}
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
              inputMode="url"
              aria-invalid={!!problems.handle}
              aria-describedby={describe('handle', 'author-handle-hint')}
              disabled={busy}
            />
          </div>
          <p id="author-handle-hint" className={styles.hint}>
            {c.handleHint(path)}
          </p>
          {problem('handle')}
        </div>

        <div className={styles.field}>
          <label htmlFor="author-name">{c.nameLabel}</label>
          <DictationField
            id="author-name"
            ariaLabel={c.nameLabel}
            multiline={false}
            value={profile.displayName}
            onValueChange={(displayName) => change({ displayName })}
            maxLength={NAME_MAX}
            inputProps={{ autoComplete: 'off', 'aria-describedby': 'author-name-hint' }}
            error={problems.displayName}
            onSubmit={() => void save()}
            disabled={busy}
            voice={VOICE}
          />
          <p id="author-name-hint" className={styles.hint}>
            {c.nameHint}
          </p>
        </div>

        <div className={styles.field}>
          <label htmlFor="author-bio">{c.bioLabel}</label>
          <DictationField
            id="author-bio"
            ariaLabel={c.bioLabel}
            multiline={false}
            value={profile.bio}
            onValueChange={(bio) => change({ bio })}
            maxLength={BIO_MAX}
            inputProps={{ autoComplete: 'off', 'aria-describedby': 'author-bio-hint' }}
            error={problems.bio}
            onSubmit={() => void save()}
            disabled={busy}
            voice={VOICE}
          />
          <p id="author-bio-hint" className={styles.hint}>
            {c.bioHint} {profile.bio.length}/{BIO_MAX}
          </p>
        </div>

        <fieldset className={styles.field}>
          <legend>{c.portraitLabel}</legend>
          <div className={styles.portraitRow}>
            <span className={styles.mark} aria-hidden="true">
              {profile.portrait ? (
                // eslint-disable-next-line @next/next/no-img-element -- an uploaded picture of any size, shown small
                <img src={profile.portrait} alt="" />
              ) : (
                initialOf(profile.displayName || profile.handle || '?')
              )}
            </span>
            {profile.portrait ? (
              <button
                type="button"
                className="bb-button bb-button--secondary"
                onClick={() => change({ portrait: null })}
                disabled={busy}
              >
                {c.portraitRemove}
              </button>
            ) : (
              <label className={styles.pick}>
                <input
                  type="file"
                  accept={ACCEPT.join(',')}
                  onChange={(event) => void upload(event.target.files?.[0])}
                  disabled={busy}
                />
                <span className="bb-button bb-button--secondary">{c.portraitAdd}</span>
              </label>
            )}
          </div>
          <p className={styles.hint}>{c.portraitHint}</p>
          {problem('portrait')}
        </fieldset>

        <fieldset className={styles.field}>
          <legend>{c.linksLabel}</legend>
          <p id="author-links-hint" className={styles.hint}>
            {c.linksHint}
          </p>
          {profile.links.map((link, index) => (
            <div key={index} className={styles.linkRow}>
              <input
                className="bb-control"
                aria-label={`${c.linkLabel} ${index + 1}`}
                placeholder={c.linkLabel}
                value={link.label}
                maxLength={LINK_LABEL_MAX}
                onChange={(event) => setLink(index, { label: event.target.value })}
                disabled={busy}
              />
              <input
                className="bb-control"
                type="url"
                inputMode="url"
                aria-label={`${c.linkUrl} ${index + 1}`}
                placeholder="https://"
                value={link.url}
                maxLength={300}
                onChange={(event) => setLink(index, { url: event.target.value })}
                aria-invalid={!!problems.links}
                aria-describedby={describe('links', 'author-links-hint')}
                disabled={busy}
              />
              <button
                type="button"
                className="bb-button bb-button--secondary"
                aria-label={`${c.removeLink} ${index + 1}`}
                onClick={() => change({ links: profile.links.filter((_, i) => i !== index) })}
                disabled={busy}
              >
                ×
              </button>
            </div>
          ))}
          {profile.links.length < LINKS_MAX && (
            <p>
              <button
                type="button"
                className="bb-button bb-button--secondary"
                onClick={() => change({ links: [...profile.links, { label: '', url: '' }] })}
                disabled={busy}
              >
                {c.addLink}
              </button>
            </p>
          )}
          {problem('links')}
        </fieldset>

        <div className={styles.actions}>
          <button type="submit" className="bb-button bb-button--primary" disabled={busy}>
            {state === 'saving' ? c.saving : c.save}
          </button>
          {savedHandle && (
            <Link className={styles.textLink} href={authorPath(savedHandle)}>
              {c.viewProfile}
            </Link>
          )}
          <p className={styles.status} role="status" aria-live="polite">
            {state === 'saved' ? c.saved : state === 'failed' ? c.failed : ''}
          </p>
        </div>
      </form>
    </section>
  );
}
