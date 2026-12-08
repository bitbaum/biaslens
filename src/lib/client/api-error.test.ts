import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { errorText, KNOWN_ERROR_CODES } from './api-error';

const ROOT = join(__dirname, '../../..');

/** Every code a route, the job worker or a failure class sends to a page. */
function sentCodes(): string[] {
  const files = [
    'src/app/api/analyze/route.ts',
    'src/app/api/jobs/[id]/route.ts',
    'src/app/api/article-chat/route.ts',
    'src/app/api/rewrite/route.ts',
    'src/app/api/extract-pdf/route.ts',
    'src/app/api/writing/[id]/route.ts',
    'src/app/api/reports/[id]/route.ts',
    'src/lib/jobs/worker.ts',
    'src/lib/analysis/execute.ts',
    'src/lib/analysis/run.ts',
    'src/lib/rewrite/execute.ts',
    'src/lib/rewrite/run.ts',
    'src/lib/client/jobs.ts',
  ];
  const codes = new Set<string>();
  for (const file of files) {
    const source = readFileSync(join(ROOT, file), 'utf8');
    for (const pattern of [
      /(?:fail|invalid|refuse|errorBody)\(\s*'([A-Z][A-Z_]+)'/g,
      /code: '([A-Z][A-Z_]+)'/g,
      /AnalysisFailure\(\s*'([A-Z][A-Z_]+)'/g,
      /RewriteFailure\(\s*'[^']*',\s*'([A-Z][A-Z_]+)'/g,
    ])
      for (const match of source.matchAll(pattern)) codes.add(match[1]!);
  }
  // A refusal about the person carries its own `reason`, worded by the rewrite copy;
  // a refused pasted text is not an error: the page lists the passages to change.
  codes.delete('PERSON');
  codes.delete('REFUSED');
  return [...codes].sort();
}

describe('errorText: a failed request in the page’s language', () => {
  it('knows every code the server sends', () => {
    const sent = sentCodes();
    expect(sent.length).toBeGreaterThan(20);
    expect(sent.filter((code) => !KNOWN_ERROR_CODES.includes(code))).toEqual([]);
  });

  it('never shows English on a German or French page for a known code', () => {
    for (const code of KNOWN_ERROR_CODES) {
      const en = errorText({ code }, 'en');
      for (const language of ['de', 'de-CH', 'fr', 'ru'] as const) {
        const text = errorText({ code, message: 'English from the server.' }, language);
        expect(text, `${code} in ${language}`).not.toBe(en);
        expect(text).not.toContain('English from the server');
        expect(text).not.toMatch(/^errors\./);
      }
    }
  });

  it('words what the walk found on a de-CH page', () => {
    expect(
      errorText(
        { code: 'JOB_FAILED', message: 'The work could not be finished. Please try again.' },
        'de-CH',
      ),
    ).toBe('Die Arbeit konnte nicht abgeschlossen werden. Bitte versuchen Sie es noch einmal.');
    expect(errorText({ code: 'ORIGIN_DENIED' }, 'de-CH')).toContain('Diese Seite');
    const timeout = errorText(
      {
        code: 'SOURCE_UNAVAILABLE',
        cause: 'timeout',
        message: 'The site took too long to answer. Paste the article text instead.',
      },
      'de-CH',
    );
    expect(timeout).toContain('zu lange');
    expect(timeout).toContain('Fügen Sie stattdessen den Text des Artikels ein.');
    // Swiss spelling: no ß.
    expect(errorText({ code: 'PDF_UNREADABLE', cause: 'too_large' }, 'de-CH')).toContain('grösser');
  });

  it('fills in the numbers and causes the server sends', () => {
    expect(errorText({ code: 'CAPACITY', minutes: 1 }, 'fr')).toContain('1 minute ');
    expect(errorText({ code: 'CAPACITY', minutes: 12 }, 'de')).toContain('12 Minuten');
    expect(errorText({ code: 'ALLOWANCE', hours: 3, signedIn: true }, 'en')).toMatch(
      /^You have used .* 3 hours\.$/,
    );
    expect(errorText({ code: 'ALLOWANCE', hours: 1, signedIn: false }, 'en')).toContain(
      'Sign in for your own',
    );
    expect(errorText({ code: 'SOURCE_UNAVAILABLE' }, 'en')).toBe(
      'The page could not be read. Paste the article text instead.',
    );
  });

  it('falls back: the server’s words on an English page, the caller’s elsewhere', () => {
    const unknown = { code: 'SOMETHING_NEW', message: 'A new refusal.' };
    expect(errorText(unknown, 'en', 'Fallback.')).toBe('A new refusal.');
    expect(errorText(unknown, 'de', 'Auf Deutsch.')).toBe('Auf Deutsch.');
    expect(errorText(unknown, 'fr')).toBe(errorText({ code: 'JOB_FAILED' }, 'fr'));
    expect(errorText(null, 'de', 'Auf Deutsch.')).toBe('Auf Deutsch.');
  });

  it('reads a refusal without a code from its status', () => {
    expect(errorText({ message: 'Unauthorized' }, 'fr', 'x', 401)).toBe(
      'Connectez-vous pour le faire.',
    );
    expect(errorText({}, 'de', 'x', 429)).toContain('Zu viele Anfragen');
  });
});
