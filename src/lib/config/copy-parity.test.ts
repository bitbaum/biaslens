/**
 * Every language of every copy table says what English says.
 *
 * The tables are typed, so a missing key already fails `tsc`. What the type
 * cannot see is a sentence that drops the name it is given, a broken
 * placeholder, or a "ß" in the Swiss German that a Swiss reader would see.
 * langkit drafts each table as ICU messages (`toIcu`) and checks them
 * (`checkMessages`), as it does for any app's message files.
 */
import { checkMessages, formatProblems } from '@bitbaum/langkit/check';
import { toIcu } from '@bitbaum/langkit/migrate';
import { describe, expect, it } from 'vitest';

import { profileCopy } from './profile-copy';
import { replyCopy } from './reply-copy';
import { reportCopy } from './report-copy';
import { rewriteCopy } from './rewrite-copy';
import { voiceCopy } from './voice-copy';
import type { OutputLanguage } from './languages';

const TABLES = { profileCopy, replyCopy, reportCopy, rewriteCopy, voiceCopy } as const;
const LANGS: OutputLanguage[] = ['en', 'de', 'fr'];

describe.each(Object.entries(TABLES))('%s', (_name, table) => {
  const drafts = Object.fromEntries(
    LANGS.map((lang) => [lang, toIcu(table(lang as never) as unknown as Record<string, unknown>)]),
  );

  it('has the same messages, taking the same arguments, in every language', () => {
    const result = checkMessages({
      source: 'en',
      tables: Object.fromEntries(LANGS.map((lang) => [lang, drafts[lang].messages])),
    });
    expect(result.ok, formatProblems(result)).toBe(true);
  });

  it('leaves the same entries for a person to check in every language', () => {
    for (const lang of LANGS) expect(drafts[lang].manual).toEqual(drafts.en.manual);
  });
});

/** Every string a table can produce: its texts, and each function called. */
function outputs(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value === 'function') {
    const fn = value as (...args: unknown[]) => unknown;
    return [
      ...outputs(fn('Ada', 'Ben', 'Cleo'), `${path}(text)`),
      ...outputs(fn(2, 3, 4), `${path}(number)`),
    ];
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) =>
      outputs(item, path ? `${path}.${key}` : key),
    );
  }
  return [];
}

describe.each(Object.entries(TABLES))('%s in Swiss German', (_name, table) => {
  it('writes ss and «guillemets», never ß or „…“', () => {
    const found = outputs(table('de-CH')).filter(([, text]) => /ß|„/.test(text));
    expect(found).toEqual([]);
    // And it is German: the same entries as the German table.
    expect(outputs(table('de-CH')).length).toBe(outputs(table('de')).length);
  });
});
