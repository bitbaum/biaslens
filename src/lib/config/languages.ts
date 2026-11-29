/**
 * Languages a report can be written in. SSOT for the input boundary, the
 * prompts and the report copy. `de-CH` is Swiss Standard German: the model is
 * told to write "ss", and generated text is post-processed so a stray "ß"
 * cannot reach a Swiss reader.
 */
export const OUTPUT_LANGUAGES = {
  en: { label: 'English', model: 'English', html: 'en' },
  de: { label: 'Deutsch', model: 'German', html: 'de' },
  'de-CH': {
    label: 'Deutsch (Schweiz)',
    model: 'Swiss Standard German (Schweizer Hochdeutsch): never use the letter ß, always write ss',
    html: 'de-CH',
  },
  fr: { label: 'Français', model: 'French', html: 'fr' },
} as const;

export type OutputLanguage = keyof typeof OUTPUT_LANGUAGES;

export const OUTPUT_LANGUAGE_CODES = Object.keys(OUTPUT_LANGUAGES) as OutputLanguage[];

export function isOutputLanguage(value: unknown): value is OutputLanguage {
  return typeof value === 'string' && Object.hasOwn(OUTPUT_LANGUAGES, value);
}

/** Best guess from a browser locale list; Swiss German readers get Swiss spelling. */
export function languageFromLocales(locales: readonly string[]): OutputLanguage {
  for (const locale of locales) {
    const lower = locale.toLowerCase();
    if (lower === 'de-ch' || lower === 'gsw' || lower.startsWith('gsw-')) return 'de-CH';
    if (lower.startsWith('de')) return 'de';
    if (lower.startsWith('fr')) return 'fr';
    if (lower.startsWith('en')) return 'en';
  }
  return 'en';
}

/** Swiss orthography for generated (never quoted) text: "ss" and «guillemets». */
export function localizeSpelling(text: string, language: OutputLanguage): string {
  if (language !== 'de-CH') return text;
  return text.replace(/ß/g, 'ss').replace(/„([^„“”\n]*)[“”]/g, '«$1»');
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
