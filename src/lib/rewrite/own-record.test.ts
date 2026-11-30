import { describe, expect, it, vi } from 'vitest';

import { analyzeArticle } from '@/lib/analysis/run';
import { FIXTURE_ARTICLE, FIXTURE_ASSESSMENT, FIXTURE_READING } from '@/lib/analysis/test-fixture';

import { ownRecordFigures } from './own-record';
import { writeRewrite } from './run';

const article =
  '70 Prozent sagten Nein. Blocher finanzierte die Kampagne mit über 5.5 Millionen Franken.';

describe('figures about the speaker’s own record', () => {
  it('finds a growth or a number the article does not report', () => {
    expect(
      ownRecordFigures(
        '70 Prozent Nein, das ist klar. Der Wähleranteil hat sich unter meiner Ägide fast verdreifacht. Ich habe 2015 Trump gemieden. Wir bleiben dabei.',
        article,
      ),
    ).toEqual([
      'Der Wähleranteil hat sich unter meiner Ägide fast verdreifacht.',
      'Ich habe 2015 Trump gemieden.',
    ]);
  });

  it('leaves figures the article reports, and sentences that are not about the speaker', () => {
    expect(
      ownRecordFigures(
        'Ich habe 5.5 Millionen Franken gegeben. Die Partei verdreifachte sich.',
        article,
      ),
    ).toEqual([]);
  });
});

describe('writing a simulated person', () => {
  it('sends a draft back once when it states a figure about the speaker the article lacks, and retries the notes', async () => {
    const result = await analyzeArticle(
      { mode: 'text', url: null, text: FIXTURE_ARTICLE, outputLanguage: 'de-CH' },
      {
        readSource: async () => ({ ok: false, url: '', reason: '' }),
        complete: async (_m, pass) => ({
          text: JSON.stringify(pass === 'reading' ? FIXTURE_READING : FIXTURE_ASSESSMENT),
          modelId: null,
        }),
      },
    );
    let writes = 0;
    let notesCalls = 0;
    const complete = vi.fn(async (messages: { role: string; content: string }[], pass: string) => {
      if (pass === 'write') {
        writes++;
        if (writes === 2) {
          expect(messages[1]!.content).toContain(
            'The draft states facts the article does not contain',
          );
          expect(messages[1]!.content).toContain('unter meiner Führung verdreifacht');
        }
        return {
          text: JSON.stringify({
            title: 'Antwort',
            text:
              writes === 1
                ? 'Die Zahlen im Artikel widersprechen sich, und das sage ich deutlich. Unser Anteil hat sich unter meiner Führung verdreifacht.'
                : 'Die Zahlen im Artikel widersprechen sich, und das muss man in einem freien Land sagen dürfen.',
          }),
          modelId: 'm',
        };
      }
      if (pass === 'stance') return { text: '{"signs": true, "problems": []}', modelId: 'm' };
      // The notes pass fails the first time, as under a rate limit.
      notesCalls++;
      if (notesCalls === 1) throw new Error('429');
      return { text: '{"notes": [], "others": []}', modelId: 'm' };
    });
    const output = await writeRewrite(
      {
        result,
        text: result.sourceText,
        form: 'response',
        voice: { kind: 'person', name: 'Peter Beispiel', qid: 'Q1' },
        length: 'short',
      },
      { complete },
    );
    expect(writes).toBe(2);
    expect(output.text).not.toContain('verdreifacht');
    expect(notesCalls).toBe(2);
  });
});
