/**
 * Languages a report can be written in. SSOT for the input boundary, the
 * prompts and the report copy. `de-CH` is Swiss Standard German: the model is
 * told to write "ss", and generated text is post-processed so a stray "ß"
 * cannot reach a Swiss reader.
 *
 * The list, the names, the choice of a language from the browser and the
 * Swiss respelling are the fleet's (`@bitbaum/langkit`); what BiasLens adds is
 * the instruction each language gives the model.
 */
import { defineLanguages, pickLocale } from '@bitbaum/langkit';

export const LANGUAGES = defineLanguages({
  locales: ['en', 'de', 'de-CH', 'fr', 'ru'],
  defaultLocale: 'en',
});

export type OutputLanguage = (typeof LANGUAGES.locales)[number];

/** What the model is told to write in. BiasLens's own wording. */
const MODEL: Record<OutputLanguage, string> = {
  en: 'English',
  de: 'German',
  'de-CH': 'Swiss Standard German (Schweizer Hochdeutsch): never use the letter ß, always write ss',
  fr: 'French',
  ru: 'Russian',
};

export const OUTPUT_LANGUAGES: Record<
  OutputLanguage,
  { label: string; model: string; html: string }
> = Object.fromEntries(
  LANGUAGES.locales.map((code) => [
    code,
    { label: LANGUAGES.name(code), model: MODEL[code], html: LANGUAGES.html(code).lang },
  ]),
) as Record<OutputLanguage, { label: string; model: string; html: string }>;

/**
 * The instruction every model call that writes for a reader carries. A German
 * article read for an English reader came back partly German (reading,
 * rewrite, questions): "whatever the article language" was not enough, so the
 * rule names the case and says what to do with the article's words.
 */
export function writeInRule(language: OutputLanguage): string {
  const name = OUTPUT_LANGUAGES[language].model;
  return (
    `Write every reader-facing word in ${name}, even when the article is in another language: ` +
    `translate what you take from it and never copy its sentences into your own text. ` +
    `Only exact quotations (the "quote" fields) keep the article's own language.`
  );
}

export const OUTPUT_LANGUAGE_CODES: OutputLanguage[] = [...LANGUAGES.locales];

export function isOutputLanguage(value: unknown): value is OutputLanguage {
  return LANGUAGES.isLocale(value);
}

/** Best guess from a browser locale list; Swiss German readers get Swiss spelling. */
export function languageFromLocales(locales: readonly string[]): OutputLanguage {
  return pickLocale(LANGUAGES, { browser: locales }).locale;
}

/**
 * The report language a reader last chose, kept in this browser with their
 * other settings (not a cookie: `/privacy` promises sign-in cookies only).
 */
export const CHOSEN_LANGUAGE_KEY = 'biaslens:report-language';

/** The reader's choice first, then the browser's languages, then English. */
export function readerLanguage(
  chosen: string | null | undefined,
  browser: readonly string[],
): OutputLanguage {
  return pickLocale(LANGUAGES, { chosen, browser }).locale;
}

/** Swiss orthography for generated (never quoted) text: "ss" and «guillemets». */
export function localizeSpelling(text: string, language: OutputLanguage): string {
  return LANGUAGES.spell(language, text);
}

/**
 * The language to write in for a text about this source. A German reading of a
 * Swiss source (a .ch address) is written for Swiss readers: a reply to a
 * Republik piece in German with "ß" reads as foreign at once.
 */
export function writingLanguage(language: OutputLanguage, url: string | null): OutputLanguage {
  if (language !== 'de' || !url) return language;
  try {
    return new URL(url).hostname.toLowerCase().endsWith('.ch') ? 'de-CH' : language;
  } catch {
    return language;
  }
}
