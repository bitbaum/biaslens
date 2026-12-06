'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { authClient } from '@/lib/auth-client';

import { forgetEditLinks, myInvestigationIds, PREFS } from '@/lib/client/local';

import { applyPrefs, DEFAULT_PREFS, readPrefs, type Prefs } from '../_components/Preferences';
import type { OutputLanguage } from '@/lib/config/languages';
import { settingsCopy } from '@/lib/config/settings-copy';

import styles from './settings.module.css';

const SIZES = [
  ['normal', 'normal'],
  ['large', 'large'],
  ['x-large', 'xlarge'],
] as const;

export function SettingsForm({ language }: { language: OutputLanguage }) {
  const t = settingsCopy(language);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [links, setLinks] = useState(0);
  const [status, setStatus] = useState('');
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [leaving, setLeaving] = useState(false);
  const signOut = async () => {
    setLeaving(true);
    const result = await authClient.signOut();
    if (result.error) {
      setStatus(t.signOutFailed);
      setLeaving(false);
      return;
    }
    router.replace('/');
    router.refresh();
  };
  useEffect(() => {
    queueMicrotask(() => {
      setPrefs(readPrefs());
      setLinks(myInvestigationIds().length);
    });
  }, []);
  const save = (next: Prefs) => {
    setPrefs(next);
    try {
      localStorage.setItem(PREFS, JSON.stringify(next));
    } catch {
      /* storage blocked */
    }
    applyPrefs(next);
    setStatus(t.saved);
  };
  return (
    <div className={styles.groups}>
      {/* The account first: at 390px Sign out sat under the tab bar at the end of the page. */}
      {session && (
        <section className={styles.group} aria-labelledby="session-heading">
          <h2 id="session-heading">{t.account}</h2>
          <p className={styles.meta}>Signed in as {session.user.name || session.user.email}.</p>
          <button
            type="button"
            className="bb-button bb-button--secondary"
            disabled={leaving}
            onClick={() => void signOut()}
          >
            {leaving ? t.signingOut : t.signOut}
          </button>
        </section>
      )}
      <section className={styles.group} aria-labelledby="reading-heading">
        <h2 id="reading-heading">{t.reading}</h2>
        <fieldset className={styles.field}>
          <legend>{t.textSize}</legend>
          {SIZES.map(([size, label]) => (
            <label key={size} className={styles.choice}>
              <input
                type="radio"
                name="size"
                checked={prefs.textSize === size}
                onChange={() => save({ ...prefs, textSize: size })}
              />
              {t[label]}
            </label>
          ))}
        </fieldset>
        <fieldset className={styles.field}>
          <legend>{t.animation}</legend>
          <label className={styles.choice}>
            <input
              type="radio"
              name="motion"
              checked={prefs.motion === 'system'}
              onChange={() => save({ ...prefs, motion: 'system' })}
            />
            {t.followDevice}
          </label>
          <label className={styles.choice}>
            <input
              type="radio"
              name="motion"
              checked={prefs.motion === 'reduce'}
              onChange={() => save({ ...prefs, motion: 'reduce' })}
            />
            {t.reduceMotion}
          </label>
        </fieldset>
      </section>
      <section className={styles.group} aria-labelledby="data-heading">
        <h2 id="data-heading">{t.device}</h2>
        <p className={styles.meta}>{t.deviceNote(links)}</p>
        <button
          type="button"
          className="bb-button bb-button--secondary"
          disabled={links === 0}
          onClick={() => {
            if (!window.confirm(t.forgetConfirm)) return;
            forgetEditLinks();
            setLinks(0);
            setStatus(t.forgotten);
          }}
        >
          {t.forget}
        </button>
      </section>
      <p role="status" className={styles.meta}>
        {status}
      </p>
    </div>
  );
}
