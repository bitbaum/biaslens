/**
 * Whether model-written text is in the reading's language. A German reading
 * once showed "Keine Stellungnahme der Gegenseite: The text criticises…":
 * the heading from the message files, the explanation in English. Counted by
 * the short words every sentence of a language needs, which never decide a
 * borderline case on their own: a string must be long enough and clearly
 * another language's to count.
 */
import type { OutputLanguage } from '@/lib/config/languages';

const COMMON: Record<'en' | 'de' | 'fr' | 'ru', Set<string>> = {
  en: new Set(
    'the of and to is are was were does not that this which its his her their with from but for as by be has have it'.split(
      ' ',
    ),
  ),
  de: new Set(
    'der die das und nicht ist sind war den dem des ein eine einen zu mit von auf für sich auch wird werden dass im'.split(
      ' ',
    ),
  ),
  fr: new Set(
    'le la les et ne pas est sont était des du un une que qui dans pour sur avec il elle se ce au aux'.split(
      ' ',
    ),
  ),
  ru: new Set(
    'и в не на что с по как для от к из у о это он она они его её было будет также при но или'.split(
      ' ',
    ),
  ),
};

/** The language a text is clearly written in, or null when it is short or mixed. */
export function clearLanguageOf(text: string): 'en' | 'de' | 'fr' | 'ru' | null {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  if (words.length < 8) return null;
  const counts = (Object.keys(COMMON) as ('en' | 'de' | 'fr' | 'ru')[]).map((language) => ({
    language,
    hits: words.filter((word) => COMMON[language].has(word)).length,
  }));
  counts.sort((a, b) => b.hits - a.hits);
  const [first, second] = counts;
  // At least three such words, and twice as many as the next language's.
  return first!.hits >= 3 && first!.hits >= 2 * second!.hits ? first!.language : null;
}

/** The strings clearly written in another language than the reading's (at most three, shortened). */
export function wrongLanguage(strings: string[], language: OutputLanguage): string[] {
  const want = language.startsWith('de')
    ? 'de'
    : language.startsWith('fr')
      ? 'fr'
      : language === 'ru'
        ? 'ru'
        : 'en';
  return strings
    .filter((text) => {
      const found = clearLanguageOf(text);
      return found !== null && found !== want;
    })
    .slice(0, 3)
    .map((text) => (text.length > 80 ? text.slice(0, 77) + '…' : text));
}
