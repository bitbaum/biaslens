import { describe, expect, it } from 'vitest';

import { clearLanguageOf, wrongLanguage } from './language-check';

describe('model text in the wrong language', () => {
  it('finds the English explanation seen live in a German reading', () => {
    const live =
      'The text criticises Karp’s past but does not provide his response to the accusations, which leaves the reader with one side.';
    expect(clearLanguageOf(live)).toBe('en');
    expect(wrongLanguage([live], 'de-CH')).toHaveLength(1);
    expect(wrongLanguage([live], 'en')).toEqual([]);
  });

  it('accepts German, French and Russian text, and never judges short or mixed strings', () => {
    const german =
      'Der Text kritisiert die Vergangenheit von Karp, gibt aber seine Antwort auf die Vorwürfe nicht wieder.';
    const french =
      'Le texte critique le passé de Karp mais ne donne pas sa réponse aux accusations, ce qui laisse le lecteur avec un seul côté.';
    const russian =
      'Этот текст критикует позицию автора, но не приводит ответ другой стороны и оставляет читателя с одной точкой зрения.';
    expect(clearLanguageOf(german)).toBe('de');
    expect(clearLanguageOf(french)).toBe('fr');
    expect(clearLanguageOf(russian)).toBe('ru');
    expect(wrongLanguage([german], 'de')).toEqual([]);
    expect(wrongLanguage([french], 'fr')).toEqual([]);
    expect(wrongLanguage([russian], 'ru')).toEqual([]);
    expect(wrongLanguage([russian], 'en')).toHaveLength(1);
    expect(clearLanguageOf('Palantir Technologies, Denver')).toBeNull();
    expect(clearLanguageOf('Die Firma «Palantir» und the company')).toBeNull();
  });
});
