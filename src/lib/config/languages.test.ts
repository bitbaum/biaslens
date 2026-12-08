import { describe, expect, it } from 'vitest';

import {
  languageFromLocales,
  localizeSpelling,
  OUTPUT_LANGUAGES,
  readerLanguage,
  writingLanguage,
} from './languages';

describe('report languages, on the fleet package', () => {
  it('guesses from the browser as before: Swiss readers get Swiss spelling', () => {
    expect(languageFromLocales(['de-CH', 'de', 'en'])).toBe('de-CH');
    expect(languageFromLocales(['gsw'])).toBe('de-CH');
    expect(languageFromLocales(['gsw-CH', 'fr'])).toBe('de-CH');
    expect(languageFromLocales(['de-AT'])).toBe('de');
    expect(languageFromLocales(['fr-CH', 'de-CH'])).toBe('fr');
    expect(languageFromLocales(['en-GB'])).toBe('en');
    expect(languageFromLocales(['it', 'fr-FR'])).toBe('fr');
    expect(languageFromLocales(['ru-RU', 'en'])).toBe('ru');
    expect(languageFromLocales(['ja', 'ko'])).toBe('en');
    expect(languageFromLocales([])).toBe('en');
  });

  it("puts the reader's own choice before the browser's guess", () => {
    expect(readerLanguage('fr', ['de-CH'])).toBe('fr');
    expect(readerLanguage('ru', ['en'])).toBe('ru');
    expect(readerLanguage(null, ['de-CH'])).toBe('de-CH');
    // A stale or foreign value is no choice.
    expect(readerLanguage('xx', ['de-CH'])).toBe('de-CH');
  });

  it('names each language in itself and marks it for the page', () => {
    expect(OUTPUT_LANGUAGES['de-CH']).toMatchObject({ label: 'Deutsch (Schweiz)', html: 'de-CH' });
    expect(OUTPUT_LANGUAGES.de.model).toBe('German');
    expect(OUTPUT_LANGUAGES.ru).toMatchObject({ model: 'Russian', html: 'ru' });
    expect(OUTPUT_LANGUAGES['de-CH'].model).toMatch(/never use the letter ß/);
  });

  it('respells only Swiss German: ss and guillemets', () => {
    expect(localizeSpelling('Die Straße „heute“', 'de-CH')).toBe('Die Strasse «heute»');
    expect(localizeSpelling('Die Straße „heute“', 'de')).toBe('Die Straße „heute“');
  });

  it('writes for Swiss readers about a Swiss source', () => {
    expect(writingLanguage('de', 'https://www.republik.ch/x')).toBe('de-CH');
    expect(writingLanguage('de', 'https://www.zeit.de/x')).toBe('de');
  });
});
