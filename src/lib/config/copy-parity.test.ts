/**
 * The message files and the tables built from them.
 *
 * `langkit check` (in `verify`) holds the files to each other: every key in
 * every language, the same arguments, the plural forms each language needs.
 * What it cannot see is `_args.json`, the order the app passes arguments in,
 * and the Swiss German, which has no file. Those are checked here.
 */
import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser';
import { leaves } from '@bitbaum/langkit/check';
import { describe, expect, it } from 'vitest';

import ARGS from '../../../messages/_args.json';
import en from '../../../messages/en.json';
import { authorCopy } from './author-copy';
import { firstPersonCopy } from './first-person-copy';
import { profileCopy } from './profile-copy';
import { replyCopy } from './reply-copy';
import { reportCopy } from './report-copy';
import { rewriteCopy } from './rewrite-copy';
import { voiceCopy } from './voice-copy';

const TABLES = {
  authorCopy,
  firstPersonCopy,
  profileCopy,
  replyCopy,
  reportCopy,
  rewriteCopy,
  voiceCopy,
} as const;

/** The arguments a message takes, without the two every message may use. */
function argumentsOf(message: string): string[] {
  const names = new Set<string>();
  const walk = (elements: MessageFormatElement[]) => {
    for (const el of elements) {
      if (el.type === TYPE.literal || el.type === TYPE.pound) continue;
      names.add(el.value.replace(/Given$/, ''));
      if (el.type === TYPE.plural || el.type === TYPE.select) {
        for (const option of Object.values(el.options)) walk(option.value);
      }
      if (el.type === TYPE.tag) walk(el.children);
    }
  };
  walk(parse(message));
  names.delete('product');
  return [...names].sort();
}

describe('messages/_args.json', () => {
  const messages = leaves(en);

  it('names, for every message that takes arguments, exactly those arguments', () => {
    const wrong: string[] = [];
    for (const [key, message] of messages) {
      const used = argumentsOf(message);
      const named = (ARGS as Record<string, string[]>)[key];
      if (used.length === 0 && !named) continue;
      // A function may take an argument its English message does not show.
      if (!named || !used.every((name) => named.includes(name))) {
        wrong.push(`${key}: message takes {${used}}, _args lists [${named ?? ''}]`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('names no message that does not exist', () => {
    expect(Object.keys(ARGS).filter((key) => !messages.has(key))).toEqual([]);
  });
});

describe('sentences with a part that may be missing', () => {
  it('leave the part out when it is empty, as the old tables did', () => {
    const copy = replyCopy('en');
    expect(copy.figureNoSample('42%', '')).toBe(
      'The figure 42% is reported without a sample size or margin of error.',
    );
    expect(copy.figureNoSample('42%', 'turnout')).toBe(
      'The figure 42% (turnout) is reported without a sample size or margin of error.',
    );
    expect(copy.sentBy(null)).toBe('Someone sent you a reading of');
    expect(copy.sentBy('Ada')).toBe('Ada sent you a reading of');
    expect(copy.readingOf('A title', null)).toBe('A BiasLens reading of “A title”:');
    expect(replyCopy('fr').replyBack(null)).toBe('Répondre');
  });

  it('count in the language’s own way', () => {
    expect(reportCopy('en').glance.voices(3, 2, 1, 0)).toBe(
      '3 voices heard: 2 support the central claim, 1 opposes it.',
    );
    expect(reportCopy('de').glance.voices(1, 1, 0, 0)).toBe('1 Stimme: 1 stützt die Kernaussage.');
    expect(rewriteCopy('en').by.queued(0)).toBe('Next in the queue…');
    expect(rewriteCopy('en').by.queued(3)).toBe('In the queue, 3 ahead of you…');
    // CLDR: French counts zero as singular.
    expect(reportCopy('fr').glance.detections(0)).toBe('0 passage signalé.');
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
    expect(outputs(table('de-CH')).length).toBe(outputs(table('de')).length);
  });
});

describe.each(Object.entries(TABLES))('%s', (_name, table) => {
  it('builds every entry in every language without an error', () => {
    for (const lang of ['en', 'de', 'de-CH', 'fr', 'ru'] as const) {
      const keys = outputs(table(lang)).map(([key]) => key);
      expect(keys).toEqual(outputs(table('en')).map(([key]) => key));
    }
  });
});
