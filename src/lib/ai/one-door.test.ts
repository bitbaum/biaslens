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

describe('one door for every model call', () => {
  it('no file asks a model through complete() or completeStream() by itself', () => {
    const root = join(process.cwd(), 'src');
    const alone = sources(root)
      .filter((path) => ALONE.test(readFileSync(path, 'utf8')))
      .map((path) => relative(root, path));
    expect(alone).toEqual([]);
  });

  it('knows such an import when it sees one', () => {
    expect(ALONE.test("import { complete, freeChain } from '@bitbaum/ai-kit';")).toBe(true);
    expect(ALONE.test("import {\n  freeChain,\n  completeStream,\n} from '@bitbaum/ai-kit';")).toBe(
      true,
    );
    expect(ALONE.test("import { ask, freeChain } from '@bitbaum/ai-kit';")).toBe(false);
  });
});
