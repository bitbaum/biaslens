import { describe, expect, it } from 'vitest';

import { accountLabels, allAccountLabels } from '@/lib/config/first-person-copy';

import {
  accountSegments,
  composeAccount,
  parseAccount,
  readSavedAccount,
  type FirstPersonAccount,
} from './account';
import { fitWithin, scaleBoxes } from './redact';

/** Fictional throughout. */
const ACCOUNT: FirstPersonAccount = {
  title: 'A night at the station',
  happened: 'We left Bar Lindenhof at midnight.\n\nThen the police stopped us.',
  known: [
    { kind: 'claim', text: 'I did not resist.' },
    { kind: 'document', text: 'The report gives the time as 00:40.' },
    { kind: 'hearsay', text: 'An officer said the camera was off.' },
  ],
  documents: [
    { caption: 'The police report, names blacked out', image: '/images/abc.jpg', link: null },
    { caption: 'The station’s opening hours', image: null, link: 'https://example.org/hours' },
    { caption: 'A receipt I still have', image: null, link: null },
  ],
  asking: 'The camera footage, and an answer.',
};

describe('the account as Markdown', () => {
  it('has the four headings and labelled items', () => {
    const body = composeAccount(ACCOUNT, accountLabels('en'));
    expect(body).toContain('## What happened\n\nWe left Bar Lindenhof');
    expect(body).toContain('- **Hearsay:** An officer said the camera was off.');
    expect(body).toContain('![The police report, names blacked out](/images/abc.jpg)');
    expect(body).toContain('- [The station’s opening hours](https://example.org/hours)');
    expect(body.indexOf('## What I am asking for')).toBeGreaterThan(body.indexOf('## Documents'));
  });

  it.each(['en', 'de', 'fr', 'ru'] as const)('reads back what it wrote, in %s', (language) => {
    const body = composeAccount(ACCOUNT, accountLabels(language));
    expect(parseAccount(ACCOUNT.title, body, allAccountLabels())).toEqual(ACCOUNT);
    expect(readSavedAccount(ACCOUNT.title, body, allAccountLabels())).toEqual(ACCOUNT);
  });

  it('leaves out empty blocks and a link that is not a web address', () => {
    const body = composeAccount(
      {
        ...ACCOUNT,
        known: [{ kind: 'claim', text: '  ' }],
        documents: [{ caption: 'Nope', image: null, link: 'javascript:alert(1)' }],
        asking: '',
      },
      accountLabels('en'),
    );
    expect(body).not.toContain('What I know');
    expect(body).not.toContain('javascript:');
    expect(body).not.toContain('What I am asking for');
  });

  it('is not an account when the guided form would lose some of the text', () => {
    expect(parseAccount('T', 'An ordinary article.', allAccountLabels())).toBeNull();
    expect(readSavedAccount('T', 'Intro.\n\n## What happened\n\nX', allAccountLabels())).toBeNull();
    expect(
      readSavedAccount(
        'T',
        '## What I know and what I was told\n\nprose, not items',
        allAccountLabels(),
      ),
    ).toBeNull();
  });

  it('keeps a section added elsewhere inside the block before it, word for word', () => {
    const edited = composeAccount(ACCOUNT, accountLabels('en')) + '\n\n## Afterword\n\nMore.';
    const account = readSavedAccount('T', edited, allAccountLabels());
    expect(account?.asking).toBe('The camera footage, and an answer.\n\n## Afterword\n\nMore.');
  });

  it('gives the check every block’s text, in reading order', () => {
    expect(accountSegments(ACCOUNT).map((s) => s.block)).toEqual([
      'title',
      'happened',
      'known',
      'known',
      'known',
      'documents',
      'documents',
      'documents',
      'asking',
    ]);
  });
});

describe('redaction boxes', () => {
  it('shrink a large photograph to the upload size', () => {
    expect(fitWithin(4800, 3600)).toEqual({ width: 2400, height: 1800, scale: 0.5 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600, scale: 1 });
  });

  it('scale with it, grow by a pixel and stay inside the picture', () => {
    expect(scaleBoxes([{ x: 100, y: 100, w: 50, h: 20 }], 0.5, 2400, 1800)).toEqual([
      { x: 49, y: 49, w: 27, h: 12 },
    ]);
    expect(scaleBoxes([{ x: 0, y: 0, w: 4900, h: 10 }], 0.5, 2400, 1800)[0]).toMatchObject({
      x: 0,
      w: 2400,
    });
  });
});
