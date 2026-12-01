import { describe, expect, it, vi } from 'vitest';

import { analyzeArticle } from '@/lib/analysis/run';
import { FIXTURE_ARTICLE, FIXTURE_ASSESSMENT, FIXTURE_READING } from '@/lib/analysis/test-fixture';

import { engagesEarlier, ownRecordFigures, pointByPoint, selfDenials } from './own-record';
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

describe('a simulated person who denies their own role', () => {
  const reading = () =>
    analyzeArticle(
      { mode: 'text', url: null, text: FIXTURE_ARTICLE, outputLanguage: 'de-CH' },
      {
        readSource: async () => ({ ok: false, url: '', reason: '' }),
        complete: async (_m, pass) => ({
          text: JSON.stringify(pass === 'reading' ? FIXTURE_READING : FIXTURE_ASSESSMENT),
          modelId: null,
        }),
      },
    );
  const denial =
    'Der Artikel irrt sich in mir, und das sage ich deutlich. Ich bin keine Führungskraft bei dieser Firma.';
  const clean =
    'Der Artikel irrt sich in der Sache, und das muss man in einem freien Land sagen dürfen.';
  const run = async (second: string) => {
    const result = await reading();
    let writes = 0;
    const complete = vi.fn(async (messages: { role: string; content: string }[], pass: string) => {
      if (pass === 'write') {
        writes++;
        if (writes === 2) {
          expect(messages[1]!.content).toContain('The draft breaks these rules');
          expect(messages[1]!.content).toContain('Ich bin keine Führungskraft');
        }
        return {
          text: JSON.stringify({ title: 'Antwort', text: writes === 1 ? denial : second }),
          modelId: 'm',
        };
      }
      if (pass === 'stance') return { text: '{"signs": true, "problems": []}', modelId: 'm' };
      return { text: '{"notes": [], "others": []}', modelId: 'm' };
    });
    return writeRewrite(
      {
        result,
        text: result.sourceText,
        form: 'response',
        voice: { kind: 'person', name: 'Petra Beispiel', qid: 'Q1' },
        length: 'short',
      },
      { complete },
    );
  };
  it('is sent back once with the sentence named', async () => {
    expect((await run(clean)).text).toBe(clean);
  });
  it('is not published when the denial stays', async () => {
    await expect(run(denial)).rejects.toThrow(/kept denying/);
  });
});

describe('a simulation never decides who the person is', () => {
  // Sentences from a live simulation of a Palantir executive, 1 Dec 2026.
  it('finds a speaker denying their own job, role or knowledge', () => {
    const text =
      'Diese Annahme ist schlichtweg falsch. Ich bin keine Führungskraft bei Palantir, sondern setze mich für Grundrechte ein. ' +
      'Ich habe keinerlei Kenntnis von einer solchen Absicht. ' +
      'Solche gibt es nicht, weil ich nicht in der Unternehmensstruktur von Palantir eingebunden bin.';
    expect(selfDenials(text)).toHaveLength(3);
    expect(
      selfDenials('I am not an executive of the company. I never worked for them.'),
    ).toHaveLength(2);
    expect(selfDenials('Je ne suis pas membre de ce conseil.')).toHaveLength(1);
  });
  it('leaves stances, other people’s roles and doubts alone (false positives seen on 1 Dec 2026)', () => {
    expect(
      selfDenials(
        'I have no doubt that my position is the right one. I do not believe Canada’s role is to follow. ' +
          'I don’t know why the article ignores this. I am not convinced. ' +
          'Ich habe keine Zweifel an unserer Position. Ich bin nicht der Meinung, dass die Schweiz Mitglied werden soll. ' +
          'Je ne suis pas d’accord avec le rôle que l’article prête à la Suisse.',
      ),
    ).toEqual([]);
  });
  it('leaves opinions and other people’s roles alone', () => {
    expect(
      selfDenials(
        'Ich bin nicht überzeugt. Wir entscheiden nicht, wie Regierungen ihre Politik gestalten. ' +
          'Der Autor ist kein Mitglied der Kommission. I do not think the article is fair.',
      ),
    ).toEqual([]);
  });
});

describe('a rebuttal by numbers', () => {
  it('is three paragraphs or more that open with an ordinal', () => {
    expect(
      pointByPoint(
        'Erstens wird behauptet…\n\nZweitens führt der Artikel an…\n\nDrittens wird genannt…',
      ),
    ).toBe(true);
    expect(pointByPoint('First, a point.\n\nSecond, another.\n\nThird, the last.')).toBe(true);
    expect(pointByPoint('Erstens stimmt das nicht.\n\nDer Rest ist ein Argument.')).toBe(false);
  });
});

describe('an answer that takes up the text it answers', () => {
  const earlier = {
    name: 'Alex Karp',
    text: 'Palantir verteidigt den Westen. Wir liefern keine Software an Diktaturen, und die Kritik an unseren Verträgen mit Behörden verkennt die Bedrohungslage.',
  };
  it('names that voice and takes up its words in the first paragraph', () => {
    expect(
      engagesEarlier(
        'Karp behauptet, Palantir verteidige den Westen und liefere keine Software an Diktaturen. Da hat er recht, aber aus dem falschen Grund.\n\nDer Artikel selbst…',
        earlier,
      ),
    ).toBe(true);
  });
  it('fails when the opening talks about how the article treats that voice (seen live, 1 Dec 2026)', () => {
    expect(
      engagesEarlier(
        'Der Artikel zeichnet Karp als Verteidiger einer Firma, die Verträge mit Behörden hat, und übersieht die Bedrohungslage des Westens.\n\nDabei…',
        earlier,
      ),
    ).toBe(false);
  });
  it('fails when the opening only answers the article, or names the voice in passing', () => {
    expect(
      engagesEarlier(
        'Der Artikel über Techno-Faschismus ist einseitig.\n\nKarp sieht das anders.',
        earlier,
      ),
    ).toBe(false);
    expect(engagesEarlier('Karp hat einen Text geschrieben. Ich sehe das anders.', earlier)).toBe(
      false,
    );
  });
});

describe('writing a reply to another voice', () => {
  it('sends a reply back once when its opening does not take up the earlier text', async () => {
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
    const earlier = {
      name: 'Alex Karp',
      title: 'Karp antwortet',
      text: 'Palantir verteidigt den Westen. Wir liefern keine Software an Diktaturen, und die Kritik an unseren Verträgen verkennt die Bedrohungslage.',
    };
    let writes = 0;
    const complete = vi.fn(async (messages: { role: string; content: string }[], pass: string) => {
      if (pass === 'write') {
        writes++;
        if (writes === 2)
          expect(messages.map((message) => message.content).join('\n')).toContain(
            'It does not take up the text it answers',
          );
        return {
          text: JSON.stringify({
            title: 'Antwort',
            text:
              writes === 1
                ? 'Der Artikel ist einseitig, und das muss man in einem freien Land auch so deutlich sagen dürfen.'
                : 'Karp schreibt, Palantir verteidige den Westen und liefere keine Software an Diktaturen. Ich stimme zu, aber die Verträge sind nicht das Problem.',
          }),
          modelId: 'm',
        };
      }
      if (pass === 'stance') return { text: '{"signs": true, "problems": []}', modelId: 'm' };
      return { text: '{"notes": [], "others": []}', modelId: 'm' };
    });
    const output = await writeRewrite(
      {
        result,
        text: result.sourceText,
        form: 'response',
        voice: { kind: 'person', name: 'Peter Beispiel', qid: 'Q1' },
        length: 'short',
        answering: earlier,
      },
      { complete },
    );
    expect(writes).toBe(2);
    expect(output.text).toContain('Karp schreibt');
  });
});
