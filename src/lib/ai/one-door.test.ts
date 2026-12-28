import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * Every model call says who is asking, what for and whether a person is
 * waiting: it goes through `ask()` of `@bitbaum/ai-kit`. A call through
 * `complete()` or `completeStream()` says none of the three, so it carries no
 * purpose in the usage log and cannot step back for somebody who waits.
 */
function sources(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const ALONE = /import\s*\{[^}]*\b(?:complete|completeStream)\b[^}]*\}\s*from\s*'@bitbaum\/ai-kit'/;
const ASKS = /import\s*\{[^}]*\bask\b[^}]*\}\s*from\s*'@bitbaum\/ai-kit'/;
const count = (source: string, pattern: RegExp) => source.match(pattern)?.length ?? 0;

describe('one door for every model call', () => {
  it('no file asks a model through complete() or completeStream() by itself', () => {
    const root = join(process.cwd(), 'src');
    const alone = sources(root)
      .filter((path) => ALONE.test(readFileSync(path, 'utf8')))
      .map((path) => relative(root, path));
    expect(alone).toEqual([]);
  });

  /**
   * What a failed model is remembered for is decided once (`REMEMBER`,
   * `src/lib/ai/app.ts`). A call that leaves it out gets the package's
   * default, which keeps a model's limits only: that call would ask a model
   * again that just answered the others empty or too late.
   */
  it('every call says what a failed model is remembered for, the way the app decided', () => {
    const root = join(process.cwd(), 'src');
    const asking = sources(root)
      .map((path) => ({ file: relative(root, path), source: readFileSync(path, 'utf8') }))
      .filter(({ source }) => ASKS.test(source));
    expect(asking.length).toBeGreaterThan(0);
    const silent = asking
      .filter(
        ({ source }) => count(source, /\bask\(\{/g) !== count(source, /\bremember: REMEMBER,/g),
      )
      .map(({ file }) => file);
    expect(silent).toEqual([]);
  });

  it('knows such an import when it sees one', () => {
    expect(ALONE.test("import { complete, freeChain } from '@bitbaum/ai-kit';")).toBe(true);
    expect(ALONE.test("import {\n  freeChain,\n  completeStream,\n} from '@bitbaum/ai-kit';")).toBe(
      true,
    );
    expect(ALONE.test("import { ask, freeChain } from '@bitbaum/ai-kit';")).toBe(false);
    expect(ASKS.test("import { ask, freeChain } from '@bitbaum/ai-kit';")).toBe(true);
    expect(ASKS.test("import {\n  type AskResult,\n  ask,\n} from '@bitbaum/ai-kit';")).toBe(true);
    expect(ASKS.test("import { TurnUnanswered } from '@bitbaum/ai-kit';")).toBe(false);
  });
});
