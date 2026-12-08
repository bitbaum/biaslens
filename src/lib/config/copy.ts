/**
 * The copy tables, built from the message files.
 *
 * Every word BiasLens shows lives in `messages/en.json`, `de.json` and
 * `fr.json`, as ICU messages checked by `langkit check` (in `verify`). Swiss
 * Standard German has no file: it is the German respelled by
 * `@bitbaum/langkit`. The tables the app reads (`reportCopy(language)` and the
 * rest) keep their shape: a text is a string, and a sentence that takes a name
 * or a number is a function, `copy.by.wrote(author, voice)`, whose arguments
 * are named in `messages/_args.json`. The message formats them, so plurals
 * follow each language's rules (French counts 0 as singular).
 *
 * Two conventions in the messages:
 *   {product}   the product's name, from `brand.ts`, never written out;
 *   {xGiven}    `yes` or `no`, for an argument `x` that may be empty:
 *               `{aboutGiven, select, yes { ({about})} other {}}`.
 */
import { createMessages, type MessageTree } from '@bitbaum/langkit';

import ARGS from '../../../messages/_args.json';
import de from '../../../messages/de.json';
import en from '../../../messages/en.json';
import fr from '../../../messages/fr.json';
import ru from '../../../messages/ru.json';
import { BRAND } from './brand';
import { LANGUAGES, type OutputLanguage } from './languages';

export const MESSAGES = createMessages({
  languages: LANGUAGES,
  tables: { en, de, fr, ru },
  // A message that cannot be formatted says so in the server log and shows
  // its key, rather than breaking the page it is on.
  onError: (error) => {
    console.error('BiasLens message error', error.code, error.message);
  },
});

type Translate = (key: string, values?: Record<string, unknown>) => string;

/** What every message may use, and the empty-or-not flag for each argument. */
function values(names: readonly string[], args: readonly unknown[]): Record<string, unknown> {
  const out: Record<string, unknown> = { product: BRAND.name };
  names.forEach((name, index) => {
    const value = args[index];
    const given = value !== null && value !== undefined && value !== '';
    out[name] = given ? value : '';
    out[`${name}Given`] = given ? 'yes' : 'no';
  });
  return out;
}

const NAMED = ARGS as Record<string, string[]>;

function build(tree: MessageTree, path: string, t: Translate): unknown {
  return Object.fromEntries(
    Object.entries(tree).map(([key, value]) => {
      const here = path ? `${path}.${key}` : key;
      if (typeof value !== 'string') return [key, build(value, here, t)];
      const names = NAMED[here];
      if (names) return [key, (...args: unknown[]) => t(here, values(names, args))];
      return [key, t(here, values([], []))];
    }),
  );
}

/**
 * One namespace of the messages as a table of strings and functions, in one
 * language. `extra` adds what is composed in code from several messages.
 */
export function copyFrom<T>(
  language: OutputLanguage,
  namespace: keyof typeof en,
  extra?: (t: Translate) => Record<string, unknown>,
): T {
  const translate = MESSAGES.translator(language) as unknown as Translate;
  const t: Translate = (key, vals) => translate(key, vals);
  const table = build(MESSAGES.table(language)[namespace] as MessageTree, namespace, t) as Record<
    string,
    unknown
  >;
  return (
    extra
      ? merge(
          table,
          extra((key, vals) => t(`${namespace}.${key}`, vals)),
        )
      : table
  ) as T;
}

function merge(
  base: Record<string, unknown>,
  over: Record<string, unknown>,
): Record<string, unknown> {
  const out = { ...base };
  for (const [key, value] of Object.entries(over)) {
    const under = out[key];
    out[key] =
      value && typeof value === 'object' && under && typeof under === 'object'
        ? merge(under as Record<string, unknown>, value as Record<string, unknown>)
        : value;
  }
  return out;
}

/** Builds each language's table once. */
export function cached<T>(build: (language: OutputLanguage) => T): (language: OutputLanguage) => T {
  const tables = new Map<OutputLanguage, T>();
  return (language) => {
    let table = tables.get(language);
    if (!table) {
      table = build(language);
      tables.set(language, table);
    }
    return table;
  };
}
