'use client';
import Link from 'next/link';
import { useState } from 'react';

import type { OutputLanguage } from '@/lib/config/languages';
import { localized, PERSPECTIVES, type PerspectiveId } from '@/lib/config/perspectives';
import { settingsCopy } from '@/lib/config/settings-copy';
import { siteCopy } from '@/lib/config/site-copy';
import type { ReaderInterests } from '@/lib/follows/store';
import { CORE_PLACES, placeLabel, type PlaceHit } from '@/lib/places/catalog';

import styles from './settings.module.css';

const FEED_LANGUAGE_OPTIONS: readonly { code: OutputLanguage; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'de', label: 'Deutsch' },
  { code: 'fr', label: 'Français' },
  { code: 'ru', label: 'Русский' },
];

export function FeedPreferences({
  language,
  signedIn,
  initial,
}: {
  language: OutputLanguage;
  signedIn: boolean;
  initial: ReaderInterests | null;
}) {
  const t = settingsCopy(language);
  const site = siteCopy(language);

  const [places, setPlaces] = useState<string[]>(initial?.places ?? []);
  const [languages, setLanguages] = useState<OutputLanguage[]>(initial?.languages ?? []);
  const [topics, setTopics] = useState<string[]>(initial?.topics ?? []);
  const [feedUrls, setFeedUrls] = useState<string[]>(initial?.feedUrls ?? []);
  const [lens, setLens] = useState<PerspectiveId | 'neutral' | ''>(initial?.lens ?? '');

  const [placeQuery, setPlaceQuery] = useState('');
  const [placeHits, setPlaceHits] = useState<PlaceHit[]>([]);
  const [placeLabels, setPlaceLabels] = useState<Record<string, string>>({});
  const [topicInput, setTopicInput] = useState('');
  const [feedInput, setFeedInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  if (!signedIn) {
    return (
      <section className={styles.group} aria-labelledby="feed-pref-title">
        <h2 id="feed-pref-title">{t.feedTitle}</h2>
        <p className={styles.meta}>{t.feedIntro}</p>
        <p className={styles.meta}>
          {t.feedSignIn} <Link href="/account">{site.nav.signIn}</Link>.
        </p>
      </section>
    );
  }

  const coreCodes = new Set(CORE_PLACES.map((p) => p.code));
  const extraPlaces = places.filter((code) => !coreCodes.has(code));

  const togglePlace = (code: string) => {
    setStatus(null);
    setPlaces((prev) => (prev.includes(code) ? prev.filter((p) => p !== code) : [...prev, code]));
  };

  const toggleLanguage = (code: OutputLanguage) => {
    setStatus(null);
    setLanguages((prev) =>
      prev.includes(code) ? prev.filter((l) => l !== code) : [...prev, code],
    );
  };

  const searchPlaces = async () => {
    const q = placeQuery.trim();
    if (!q) {
      setPlaceHits([]);
      return;
    }
    try {
      const response = await fetch(
        `/api/places/search?q=${encodeURIComponent(q)}&lang=${encodeURIComponent(language)}`,
      );
      if (!response.ok) return;
      const data = (await response.json()) as { places?: PlaceHit[] };
      setPlaceHits(data.places ?? []);
    } catch {
      setPlaceHits([]);
    }
  };

  const addPlaceHit = (hit: PlaceHit) => {
    setStatus(null);
    setPlaceLabels((prev) => ({ ...prev, [hit.code]: hit.path ?? hit.name }));
    setPlaces((prev) => (prev.includes(hit.code) ? prev : [...prev, hit.code]));
    setPlaceHits([]);
    setPlaceQuery('');
  };

  const addTopic = () => {
    const clean = topicInput.trim();
    if (clean.length < 2) return;
    setStatus(null);
    setTopics((prev) =>
      prev.some((tItem) => tItem.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean],
    );
    setTopicInput('');
  };

  const addFeedUrl = () => {
    const clean = feedInput.trim();
    if (!/^https?:\/\//i.test(clean)) return;
    setStatus(null);
    setFeedUrls((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setFeedInput('');
  };

  const save = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const response = await fetch('/api/profile/interests', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          places,
          languages,
          topics,
          feedUrls,
          lens: lens === '' ? null : lens,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        interests?: ReaderInterests;
        error?: { message?: string };
      } | null;
      if (!response.ok || !data?.ok || !data.interests) {
        setStatus(data?.error?.message ?? t.feedSaveFailed);
        return;
      }
      setPlaces(data.interests.places);
      setLanguages(data.interests.languages);
      setTopics(data.interests.topics);
      setFeedUrls(data.interests.feedUrls);
      setLens(data.interests.lens ?? '');
      setStatus(t.feedSaved);
    } catch {
      setStatus(t.feedSaveFailed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className={styles.group} aria-labelledby="feed-pref-title">
      <h2 id="feed-pref-title">{t.feedTitle}</h2>
      <p className={styles.meta}>{t.feedIntro}</p>

      <fieldset className={styles.field}>
        <legend>{t.placesLabel}</legend>
        <div>
          {CORE_PLACES.map((place) => (
            <label key={place.code} className={styles.choice}>
              <input
                type="checkbox"
                checked={places.includes(place.code)}
                onChange={() => togglePlace(place.code)}
              />
              <span>{placeLabel(place.code, language)}</span>
            </label>
          ))}
        </div>
        {extraPlaces.length > 0 && (
          <ul className={styles.chipList}>
            {extraPlaces.map((code) => (
              <li key={code} className={styles.chip}>
                <span>{placeLabels[code] ?? code}</span>
                <button
                  type="button"
                  aria-label={t.removeItem(placeLabels[code] ?? code)}
                  onClick={() => togglePlace(code)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className={styles.inlineRow}>
          <input
            type="search"
            className="bb-control"
            value={placeQuery}
            placeholder={t.placesSearchPlaceholder}
            onChange={(e) => setPlaceQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void searchPlaces();
              }
            }}
          />
          <button type="button" className="bb-button" onClick={() => void searchPlaces()}>
            {t.placesAdd}
          </button>
        </div>
        {placeHits.length > 0 && (
          <ul className={styles.chipList}>
            {placeHits.map((hit) => (
              <li key={hit.code}>
                <button type="button" className="bb-button" onClick={() => addPlaceHit(hit)}>
                  + {hit.path ?? hit.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </fieldset>

      <fieldset className={styles.field}>
        <legend>{t.feedLanguagesLabel}</legend>
        <div>
          {FEED_LANGUAGE_OPTIONS.map((opt) => (
            <label key={opt.code} className={styles.choice}>
              <input
                type="checkbox"
                checked={languages.includes(opt.code)}
                onChange={() => toggleLanguage(opt.code)}
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles.field}>
        <legend>{t.topicsLabel}</legend>
        {topics.length > 0 && (
          <ul className={styles.chipList}>
            {topics.map((topic) => (
              <li key={topic} className={styles.chip}>
                <span>{topic}</span>
                <button
                  type="button"
                  aria-label={t.removeItem(topic)}
                  onClick={() => {
                    setStatus(null);
                    setTopics((prev) => prev.filter((item) => item !== topic));
                  }}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className={styles.inlineRow}>
          <input
            type="text"
            className="bb-control"
            value={topicInput}
            placeholder={t.topicsPlaceholder}
            onChange={(e) => setTopicInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addTopic();
              }
            }}
          />
          <button type="button" className="bb-button" onClick={addTopic}>
            {t.topicsAdd}
          </button>
        </div>
      </fieldset>

      <fieldset className={styles.field}>
        <legend>{t.customFeedsLabel}</legend>
        {feedUrls.length > 0 && (
          <ul className={styles.chipList}>
            {feedUrls.map((url) => (
              <li key={url} className={styles.chip}>
                <span>{url}</span>
                <button
                  type="button"
                  aria-label={t.removeItem(url)}
                  onClick={() => {
                    setStatus(null);
                    setFeedUrls((prev) => prev.filter((item) => item !== url));
                  }}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className={styles.inlineRow}>
          <input
            type="url"
            className="bb-control"
            value={feedInput}
            placeholder={t.customFeedsPlaceholder}
            onChange={(e) => setFeedInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addFeedUrl();
              }
            }}
          />
          <button type="button" className="bb-button" onClick={addFeedUrl}>
            {t.customFeedsAdd}
          </button>
        </div>
      </fieldset>

      <label className={styles.stack}>
        <span>{t.lensLabel}</span>
        <select
          className="bb-control"
          value={lens}
          onChange={(e) => {
            setStatus(null);
            setLens(e.target.value as PerspectiveId | 'neutral' | '');
          }}
        >
          <option value="">{t.lensNone}</option>
          <option value="neutral">{t.lensNeutral}</option>
          {PERSPECTIVES.map((item) => (
            <option key={item.id} value={item.id}>
              {localized(item.label, language)}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        className="bb-button bb-button--primary"
        disabled={saving}
        onClick={() => void save()}
      >
        {saving ? t.feedSaving : t.feedSave}
      </button>
      {status && (
        <p className={styles.status} role="status">
          {status}
        </p>
      )}
    </section>
  );
}
