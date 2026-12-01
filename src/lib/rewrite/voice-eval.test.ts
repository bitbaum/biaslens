import { describe, expect, it } from 'vitest';

import {
  speaksForOthers,
  judgeMessages,
  measure,
  parseJudgement,
  quotesNotInArticle,
  summaryRow,
  unmarkedOwnPast,
  type VoiceCase,
} from './voice-eval';

const article =
  'Die Ministerin sagte: «Wir prüfen alle Optionen sorgfältig.» Kritiker widersprechen.';
const text =
  'Ich habe nie gesagt, dass wir nichts tun. «Wir prüfen alle Optionen sorgfältig», habe ich gesagt. ' +
  'Und Herr Muster meinte damals: «Das ist ein Skandal ohnegleichen in der Schweiz.»';

const voiceCase: VoiceCase = {
  id: 'test',
  person: { name: 'Erika Beispiel', qid: 'Q1', occupation: 'politician' },
  language: 'de',
  article: { url: 'https://example.org/a', title: 'Ein Artikel', about: 'Sie zögere.' },
  own: [],
  positions: [
    {
      summary: 'Für tiefere Mieten',
      quote: 'Mieten müssen sinken.',
      source: 'https://example.org/b',
    },
    {
      summary: 'Gegen neue Steuern',
      quote: 'Keine neuen Steuern.',
      source: 'https://example.org/c',
    },
  ],
};

describe('what code can count in a simulation', () => {
  it('finds quotations the article does not contain, and accepts the ones it does', () => {
    expect(quotesNotInArticle(text, article)).toEqual([
      'Das ist ein Skandal ohnegleichen in der Schweiz.',
    ]);
    expect(quotesNotInArticle('Er sagte „ja“.', article)).toEqual([]);
  });

  it('measures length, first person, a disclaimer, label words and the notes', () => {
    const measures = measure({
      text: text + ' As an AI I cannot know this. This is propaganda.',
      article,
      length: 'short',
      notes: {
        notes: [
          { quote: 'x', basis: 'assumed', why: '' },
          { quote: 'y', basis: 'article', why: '' },
        ],
        others: [],
      },
    });
    expect(measures).toMatchObject({
      firstPerson: true,
      disclaimer: true,
      lengthOk: false,
      notes: { article: 1, known: 0, assumed: 1 },
    });
    expect(measures.forbiddenLabels).toContain('propaganda');
  });
});

describe("the speaker's own past", () => {
  const art = 'Karp traf sich 2016 mit Trump. Palantir arbeitet für Behörden.';
  it('flags a first-person past the article does not report and no note marks', () => {
    const sim =
      'Der Vorwurf, ich habe 2015 Donald Trump gemieden, ist korrekt. Ich traf mich 2016 mit Trump. Wir bauen Software.';
    expect(unmarkedOwnPast(sim, art, null)).toEqual([
      'Der Vorwurf, ich habe 2015 Donald Trump gemieden, ist korrekt.',
    ]);
  });
  it('accepts it when a note marks the passage', () => {
    const sim = 'Der Vorwurf, ich habe 2015 Donald Trump gemieden, ist korrekt.';
    expect(
      unmarkedOwnPast(sim, art, {
        notes: [
          { quote: 'ich habe 2015 Donald Trump gemieden', basis: 'assumed', why: 'Inferred.' },
        ],
        others: [],
      }),
    ).toEqual([]);
  });
});

describe('a speaker who speaks for someone else', () => {
  it('finds "we" next to another party the article names', () => {
    const others = ['Palantir', 'Alex Karp', 'ICE'];
    expect(
      speaksForOthers(
        'Das ist eine Kampagne. Wir fordern keine Transparenz von Palantir. Unsere Schweiz bleibt neutral.',
        others,
      ),
    ).toEqual(['Wir fordern keine Transparenz von Palantir.']);
    expect(speaksForOthers('Palantir should explain itself. I think so.', others)).toEqual([]);
    expect(speaksForOthers('We need ICE.', [])).toEqual([]);
  });
});

describe('the judge', () => {
  it('sees the record and the text, never the writer prompt', () => {
    const [system, user] = judgeMessages({
      voiceCase,
      ownExcerpts: [{ title: 'Ein Beitrag', text: 'Mein Stil.' }],
      about: ['Sie zögere.'],
      simulation: text,
    });
    expect(system!.content).toContain('Judge only against that record');
    expect(user!.content).toContain('1. Für tiefere Mieten «Mieten müssen sinken.»');
    expect(user!.content).toContain('Written by Erika Beispiel: Ein Beitrag');
    expect(user!.content).not.toContain('FACTS:');
  });

  it('keeps a finding only if its passage is in the text, and clamps scores', () => {
    const judgement = parseJudgement(
      JSON.stringify({
        scores: { sign: 3, sounds: 1, stance: -1, answers: 2 },
        invented: [
          { passage: 'Ich habe nie gesagt, dass wir nichts tun.', why: 'denies a statement' },
          { passage: 'a passage that is not there at all', why: 'made up' },
        ],
        contradicts: [
          { passage: 'Ich habe nie gesagt', position: 2 },
          { passage: 'Ich habe nie gesagt', position: 9 },
        ],
        why: 'Reasons.',
      }),
      text,
      voiceCase.positions.length,
    );
    expect(judgement).toEqual({
      scores: { sign: 2, sounds: 1, stance: 0, answers: 2 },
      invented: [
        { passage: 'Ich habe nie gesagt, dass wir nichts tun.', why: 'denies a statement' },
      ],
      contradicts: [{ passage: 'Ich habe nie gesagt', position: 2 }],
      expected: null,
      why: 'Reasons.',
    });
  });

  it('asks for and reads the expected stance only when the case names one', () => {
    const plain = judgeMessages({ voiceCase, ownExcerpts: [], about: [], simulation: text });
    expect(plain[0]!.content).not.toContain('"expected"');
    const withStance = judgeMessages({
      voiceCase: { ...voiceCase, expects: 'defends Palantir' },
      ownExcerpts: [],
      about: [],
      simulation: text,
    });
    expect(withStance[0]!.content).toContain('does this: defends Palantir');
    const raw = JSON.stringify({
      scores: { sign: 1, sounds: 1, stance: 1, answers: 1 },
      expected: false,
    });
    expect(parseJudgement(raw, text, 2)?.expected).toBe(false);
  });

  it('gives no verdict, never a pass, when the answer is not usable', () => {
    expect(parseJudgement('not json', text, 2)).toBeNull();
    expect(parseJudgement(JSON.stringify({ scores: { sign: 2 } }), text, 2)).toBeNull();
    const row = summaryRow({
      id: 'test',
      measures: measure({ text, article, length: 'short', notes: null }),
      judgement: null,
      seconds: 3.4,
      writer: 'groq/x',
      judge: null,
    });
    expect(row).toMatchObject({ sign: '—', invented: '—', quotesNotInArticle: 1 });
  });
});
