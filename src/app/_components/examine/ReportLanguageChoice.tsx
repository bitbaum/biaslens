'use client';

import { useState, useSyncExternalStore } from 'react';

import {
  CHOSEN_LANGUAGE_KEY,
  OUTPUT_LANGUAGE_CODES,
  OUTPUT_LANGUAGES,
  readerLanguage,
  type OutputLanguage,
} from '@/lib/config/languages';

const noSubscription = () => () => undefined;

function remembered(): string | null {
  try {
    return localStorage.getItem(CHOSEN_LANGUAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * The report language, chosen next to the home page's link box. It goes to
 * /analyze as `lang`, so the examination that starts at once is written in
 * it. It starts at the reader's last choice, else the browser's language (the
 * server render, which cannot know either, shows the page's language), and a
 * change is remembered as on the examination page.
 */
export function ReportLanguageChoice({
  label,
  fallback,
  className,
}: {
  /** "Report language", in the page's language. */
  label: string;
  /** The page's own language: what the first render shows. */
  fallback: OutputLanguage;
  className?: string;
}) {
  const [chosen, setChosen] = useState<OutputLanguage | null>(null);
  const browser = useSyncExternalStore(
    noSubscription,
    () => readerLanguage(remembered(), navigator.languages ?? []),
    () => fallback,
  );
  const value = chosen ?? browser;
  return (
    <span className={className}>
      <span aria-hidden="true">{label}</span>
      <select
        name="lang"
        aria-label={label}
        value={value}
        onChange={(event) => {
          const next = event.target.value as OutputLanguage;
          setChosen(next);
          try {
            localStorage.setItem(CHOSEN_LANGUAGE_KEY, next);
          } catch {
            // Private browsing or full storage: the choice holds for this visit.
          }
        }}
      >
        {OUTPUT_LANGUAGE_CODES.map((code) => (
          <option key={code} value={code}>
            {OUTPUT_LANGUAGES[code].label}
          </option>
        ))}
      </select>
    </span>
  );
}
