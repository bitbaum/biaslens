/**
 * The pre-publish check, on two invented accounts (English and German).
 * Every name, place and event in them is fictional.
 */
import { describe, expect, it } from 'vitest';

import { accountSegments, type FirstPersonAccount } from './account';
import {
  checkAccount,
  checkCount,
  mergeModelFindings,
  plausiblePersonName,
  replaceNameInAccount,
} from './check';

const EN: FirstPersonAccount = {
  title: 'A night with the police after Bar Lindenhof',
  happened:
    'On Friday night I was at Bar Lindenhof with two friends. Around midnight Marco Keller pushed me against the door and shouted at me. ' +
    'When the police came, they put me in the car, not him. I spent the rest of the night in hospital with a cut on my head. ' +
    'An officer asked whether my residence permit was still valid.',
  known: [
    { kind: 'claim', text: 'Keller pushed me first; my friends saw it.' },
    { kind: 'document', text: 'The hospital discharge note says I had a concussion.' },
    { kind: 'hearsay', text: 'A waiter told me the bar has called the police about him before.' },
  ],
  documents: [{ caption: 'The fine I received, redacted', image: null, link: null }],
  asking:
    'The case is still ongoing. I am asking the police to publish how many people they detained that night.',
};

const DE: FirstPersonAccount = {
  title: 'Eine Nacht mit der Polizei',
  happened:
    'Am Freitagabend war ich mit Freunden in der Bar Lindenhof. Kurz nach Mitternacht hat mich Marco Keller gegen die Tür gestossen. ' +
    'Die Polizei hat dann mich mitgenommen, nicht ihn. Ich war die halbe Nacht in der Notaufnahme im Spital. ' +
    'Ein Polizist fragte nach meiner Aufenthaltsbewilligung.',
  known: [
    { kind: 'claim', text: 'Herr Keller hat zuerst gestossen.' },
    { kind: 'hearsay', text: 'Die Kellnerin sagte, er sei dort bekannt.' },
  ],
  documents: [],
  asking: 'Das Verfahren ist noch hängig. Ich bitte die Polizei um eine Stellungnahme.',
};

describe('the check, on an English account', () => {
  const result = checkAccount(accountSegments(EN));

  it('names the private person once, and sees that the text accuses him', () => {
    expect(result.people.map((p) => p.term)).toEqual(['Marco Keller']);
    expect(result.people[0].accused).toBe(true);
    expect(result.people[0].excerpt).toContain('pushed me');
  });

  it('names the venue, and does not take it for a person', () => {
    expect(result.venues.map((v) => v.term)).toEqual(['Bar Lindenhof']);
  });

  it('notices the ongoing case', () => {
    expect(result.proceedings.map((f) => f.term.toLowerCase())).toContain(
      'the case is still ongoing',
    );
  });

  it('notices the hospital visit and the residence permit', () => {
    expect(result.medical.map((f) => f.term.toLowerCase())).toEqual(
      expect.arrayContaining(['hospital', 'concussion']),
    );
    expect(result.immigration.map((f) => f.term.toLowerCase())).toContain('residence permit');
  });

  it('says where each finding is', () => {
    expect(result.venues[0].block).toBe('title');
    expect(result.immigration[0].block).toBe('happened');
    expect(result.proceedings[0].block).toBe('asking');
    expect(checkCount(result)).toBeGreaterThanOrEqual(6);
    expect(result.by).toBe('rules');
  });
});

describe('the check, on a German account', () => {
  const result = checkAccount(accountSegments(DE));

  it('finds the person, not the capitalised nouns around him', () => {
    expect(result.people.map((p) => p.term)).toEqual(['Marco Keller']);
    expect(result.people[0].accused).toBe(true);
  });

  it('finds the venue, the proceedings, the hospital and the permit', () => {
    expect(result.venues.map((v) => v.term)).toEqual(['Bar Lindenhof']);
    expect(result.proceedings.map((f) => f.term)).toEqual(expect.arrayContaining(['Verfahren']));
    expect(result.medical.map((f) => f.term)).toEqual(
      expect.arrayContaining(['Notaufnahme', 'Spital']),
    );
    expect(result.immigration.map((f) => f.term)).toEqual(['Aufenthaltsbewilligung']);
  });
});

describe('the writer’s own conduct', () => {
  it('is flagged in English and German', () => {
    const en = checkAccount([
      { block: 'happened', text: 'I was arrested and I had been drinking.' },
    ]);
    expect(en.ownOffences.length).toBe(2);
    const de = checkAccount([
      { block: 'happened', text: 'Ich wurde festgenommen. Ich war leicht betrunken.' },
    ]);
    expect(de.ownOffences.length).toBe(2);
  });

  it('is not flagged when someone else did it', () => {
    const result = checkAccount([{ block: 'happened', text: 'He was arrested later.' }]);
    expect(result.ownOffences).toEqual([]);
  });
});

describe('the writer admitting an offence of their own', () => {
  const own = (text: string) =>
    checkAccount([{ block: 'happened', text }]).ownOffences.map((f) => f.term);

  it('flags having a substance on them, in English', () => {
    expect(own('I admit I had a small amount of cannabis on me.')).toEqual([
      'I admit I had a small amount of cannabis',
    ]);
    expect(own('That night I bought two pills of ecstasy.')).toHaveLength(1);
    expect(own('I took LSD once, years ago.')).toHaveLength(1);
    expect(own('I was carrying some drugs for a friend.')).toHaveLength(1);
  });

  it('flags it in German, French and Russian', () => {
    expect(own('Ich hatte etwas Cannabis dabei.')).toEqual(['Ich hatte etwas Cannabis']);
    expect(own('Ich gebe zu, dass ich zu schnell gefahren bin.')).toEqual(['Ich gebe zu']);
    expect(own('Dabei hatte ich zwei Gramm Kokain.')).toHaveLength(1);
    expect(own('Ich habe damals Betäubungsmittel gekauft.')).toHaveLength(1);
    expect(own("J'avoue que j'avais un peu de cannabis sur moi.")).toEqual([
      "J'avoue",
      "j'avais un peu de cannabis",
    ]);
    expect(own('Je portais des stupéfiants.')).toHaveLength(1);
    expect(own('Я признаю, у меня с собой была марихуана.')).toEqual([
      'Я признаю',
      'у меня с собой была марихуана',
    ]);
    expect(own('Я купил немного наркотиков.')).toHaveLength(1);
  });

  it('is not flagged when someone else had it, or when nothing is a substance', () => {
    expect(own('He sold drugs outside the station.')).toEqual([]);
    expect(own('Er hatte etwas Cannabis dabei.')).toEqual([]);
    expect(own('I had a coffee and took the tram.')).toEqual([]);
    expect(own('Ich hatte etwas Geld dabei.')).toEqual([]);
  });
});

describe('who counts as a named person', () => {
  it('is not a law, a code or an institution', () => {
    const result = checkAccount([
      {
        block: 'happened',
        text:
          'The prosecutor cited StPO 301 of the Criminal Procedure Code. ' +
          'Later the Federal Supreme Court wrote to me, and so did Marco Keller.',
      },
    ]);
    expect(result.people.map((p) => p.term)).toEqual(['Marco Keller']);
  });

  it('is never a single letter, and never a law, in four languages', () => {
    for (const name of [
      'G',
      'G.',
      'Criminal Procedure Code',
      'Federal Supreme Court',
      'Bundesgericht',
      'Schweizerische Strafprozessordnung',
      'Code pénal',
      'Conseil fédéral',
      'Уголовный кодекс',
      'Верховный Суд',
      'friends',
    ])
      expect(plausiblePersonName(name), name).toBe(false);
    for (const name of ['Marco Keller', 'Lawson', 'Courtney Banks', 'Anna K.', 'Ольга Смирнова'])
      expect(plausiblePersonName(name), name).toBe(true);
  });
});

describe('an account with nothing sensitive', () => {
  it('finds nothing', () => {
    const result = checkAccount([
      { block: 'happened', text: 'On Monday the tram was late and I walked to work.' },
      { block: 'asking', text: 'I would like the timetable to be honest.' },
    ]);
    expect(checkCount(result)).toBe(0);
  });
});

describe('replacing a name', () => {
  it('writes "a man" the first time, "the man" after, the surname included', () => {
    const next = replaceNameInAccount(EN, 'Marco Keller', { first: 'a man', later: 'the man' });
    expect(next.happened).toContain('Around midnight a man pushed me');
    expect(next.known[0].text).toBe('The man pushed me first; my friends saw it.');
    expect(JSON.stringify(next)).not.toMatch(/Keller/);
    expect(checkAccount(accountSegments(next)).people).toEqual([]);
  });

  it('takes the title with the name in German', () => {
    const next = replaceNameInAccount(DE, 'Marco Keller', { first: 'ein Mann', later: 'der Mann' });
    expect(next.happened).toContain('hat mich ein Mann gegen die Tür');
    expect(next.known[0].text).toBe('Der Mann hat zuerst gestossen.');
  });
});

describe('names a model adds', () => {
  const segments = accountSegments(EN);
  const result = checkAccount(segments);

  it('are added when they are in the text', () => {
    const withLena = [...segments, { block: 'known' as const, text: 'Lena saw it too.' }];
    const merged = mergeModelFindings(checkAccount(withLena), withLena, {
      people: [{ name: 'Marco Keller', accused: true }, { name: 'Lena' }],
      venues: [],
    });
    // "Marco Keller" is known already; "Lena" is in the text and is added.
    expect(merged.people.map((p) => p.term)).toEqual(['Marco Keller', 'Lena']);
    expect(merged.by).toBe('rules+model');
  });

  it('are dropped when they are not plausibly a person', () => {
    const text = 'The officer cited StPO 301 of the Criminal Procedure Code, paragraph G.';
    const own = [{ block: 'happened' as const, text }];
    const merged = mergeModelFindings(checkAccount(own), own, {
      people: [{ name: 'Criminal Procedure Code' }, { name: 'G' }, { name: 'friends' }],
      venues: [],
    });
    expect(merged.people).toEqual([]);
    expect(merged.by).toBe('rules');
  });

  it('are dropped when the model made them up', () => {
    const merged = mergeModelFindings(result, segments, {
      people: [{ name: 'Anna Invented' }],
      venues: ['Hotel Nowhere'],
    });
    expect(merged).toBe(result);
  });
});
