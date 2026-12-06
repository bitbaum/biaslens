/**
 * A byline as a reader sees it: who wrote it, where, when. A part that is not
 * known is left out, together with its separator. It is never shown as
 * "unknown", and an unreadable date is never shown as "Invalid Date". The
 * model was once shown "authors=unknown" in its prompt and echoed it back, so
 * stored readings may still hold such placeholders: the same cleaning runs when
 * a reading is made, when it is loaded and when it is shown.
 */

/** Words that stand for "not known" rather than for a name, a place or a date. */
const PLACEHOLDER =
  /^(?:unknown|unbekannt|inconnu|sconosciut[oa]|desconocid[oa]|n\/?a|none|null|undefined|nil|not (?:stated|given|available|specified|known)|nicht (?:angegeben|bekannt)|keine angabe|non (?:précisé|indiqué|connu)|tbd|[-–—?.\s]+)(?:\s+(?:author|authors|date|publication|outlet|autor(?:in)?|datum))?$/i;

/**
 * A bare role word where a name belongs ("auteur", "Autor/in", "Redaktion"):
 * the page named nobody and the model wrote the role instead. Only when the
 * whole part is that word, never inside a real name.
 */
const ROLE =
  /^(?:(?:the|der|die|la|le|il)\s+|l['’]\s?)?(?:authors?|auteure?s?|autor(?:[:*_/]?in(?:nen)?|en)?|autore|autrice|r[eé]da[ck]tion|editorial staff|staff|writer|journalist)\s*:?$/i;

const LIST = /\s*[,;·|&]\s*|\s+\/\s+|\s+and\s+/i;

/**
 * An author's name worth showing: byline text that is not just a role word.
 * "Charlotte Onfroy-Barrier / RTS" is kept; "auteur" and "Autor, Redaktion" are not.
 */
export function authorName(value: unknown): string | null {
  const text = bylineText(value);
  if (!text) return null;
  if (text.split(LIST).every((part) => !part || ROLE.test(part) || PLACEHOLDER.test(part))) {
    return null;
  }
  return text;
}

/** Text worth showing in a byline: trimmed, and not a placeholder for "not known". */
export function bylineText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.replace(/\s+/g, ' ').trim();
  if (!text || PLACEHOLDER.test(text)) return null;
  // "Unknown, unknown" is a list of placeholders, not a name.
  if (text.split(LIST).every((part) => !part || PLACEHOLDER.test(part))) return null;
  return text;
}

const MIN_YEAR = 1900;

function validDay(year: number, month: number, day: number): string | null {
  if (year < MIN_YEAR || year > 2200 || month < 1 || month > 12 || day < 1) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * The calendar day a publication date names, as YYYY-MM-DD, or null when it
 * cannot be read. An ISO timestamp keeps the day the publisher wrote, whatever
 * its offset: "2026-12-02T00:30:00+01:00" is 2 December, not 1 December.
 */
export function bylineDay(value: unknown): string | null {
  const text = bylineText(value);
  if (!text) return null;
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[T\s])/);
  if (iso) return validDay(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  // 2.12.2026, 02/12/2026: day first, as European publishers write it.
  const dotted = text.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (dotted) return validDay(Number(dotted[3]), Number(dotted[2]), Number(dotted[1]));
  // Plain-English dates ("December 2, 2026", "Wed, 02 Dec 2026 10:00:00 GMT").
  // Only when they name a month in words and a year: a bare number is no date.
  if (!/[a-z]{3}/i.test(text) || !/\b\d{4}\b/.test(text)) return null;
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return null;
  return validDay(parsed.getFullYear(), parsed.getMonth() + 1, parsed.getDate());
}

/** "2 Dec 2026" in the reading's language; null when there is no readable date. */
export function formatBylineDate(value: unknown, locale: string): string | null {
  const day = bylineDay(value);
  if (!day) return null;
  const [year, month, date] = day.split('-').map(Number) as [number, number, number];
  try {
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, month - 1, date)));
  } catch {
    return day;
  }
}

export interface BylineFields {
  authors: string[];
  publication: string | null;
  date: string | null;
}

/**
 * The byline with every placeholder, blank, bare role word ("auteur") and
 * unreadable date removed, and each author named once. The date keeps its stored form when it can be read.
 */
export function cleanByline<T extends BylineFields>(byline: T): T {
  const seen = new Set<string>();
  const authors: string[] = [];
  for (const author of Array.isArray(byline.authors) ? byline.authors : []) {
    const name = authorName(author);
    const key = name?.toLowerCase();
    if (!name || !key || seen.has(key)) continue;
    seen.add(key);
    authors.push(name);
  }
  return {
    ...byline,
    authors,
    publication: bylineText(byline.publication),
    date: bylineDay(byline.date) ? bylineText(byline.date) : null,
  };
}

/**
 * The parts of a byline in reading order — authors, outlet, date — with the
 * missing ones dropped. Join them with " · ".
 */
export function bylineParts(
  byline: BylineFields,
  locale: string,
): { authors: string[]; publication: string | null; date: string | null } {
  const clean = cleanByline(byline);
  return {
    authors: clean.authors,
    publication: clean.publication,
    date: formatBylineDate(clean.date, locale),
  };
}

/** The byline as one line of text: "Jane Doe · Al Jazeera · 2 Dec 2026", or "Al Jazeera". */
export function formatByline(byline: BylineFields, locale: string): string {
  const parts = bylineParts(byline, locale);
  return [...parts.authors, parts.publication, parts.date].filter(Boolean).join(' · ');
}

/** "Al Jazeera · Jane Doe" for a card or a page's meta line; empty parts and placeholders left out. */
export function bylineSource(byline: BylineFields): string {
  const clean = cleanByline(byline);
  return [clean.publication, clean.authors.join(', ')].filter(Boolean).join(' · ');
}
