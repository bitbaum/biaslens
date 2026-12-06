import { createHash } from 'node:crypto';

// A fictional reading used by the browser checks: the source text and the report a model would return for it.
export const longReference = 'https://example.test/research/' + 'reference'.repeat(40);
export const source =
  'Fictional browser test: Traffic on West Street fell by 30 percent after a cycle lane opened. The council described the change as proof that the lane reduced car use. A neighbouring junction was also closed for roadworks. Counts for comparison streets were not supplied. These conditions mean that the before-and-after comparison does not isolate the effect of the lane. Source: ' +
  longReference;
export const quote = 'Traffic on West Street fell by 30 percent after a cycle lane opened.';
const at = (text) => {
  const start = source.indexOf(text);
  if (start < 0) throw new Error('Fixture quote not in source: ' + text);
  return { text, start, end: start + text.length };
};
export const report = {
  report: {
    schema: 'biaslens-report@4',
    title: 'A decline in traffic is not yet a causal explanation',
    byline: { authors: [], publication: 'Fictional browser test', date: null, source: 'model' },
    genre: 'news_report',
    genreReason: 'Reports council figures.',
    summary:
      'The source reports lower traffic while noting concurrent roadworks and no comparison streets.',
    centralClaim: { text: 'The lane reduced car use.', speaker: 'v1', quote: null },
    voices: [
      {
        id: 'v1',
        name: 'The council',
        kind: 'organisation',
        affiliation: 'Local authority',
        stance: 'supports',
        quotes: [at('described the change as proof that the lane reduced car use')],
      },
    ],
    claims: [
      {
        id: 'c1',
        text: 'Traffic fell by 30 percent.',
        type: 'factual',
        speaker: 'author',
        support: 'data',
        quote: at(quote),
      },
    ],
    figures: [
      {
        id: 'n1',
        value: '30 percent',
        kind: 'statistic',
        about: 'Traffic on West Street',
        source: null,
        sampleSizeStated: false,
        marginStated: false,
        comparisonGiven: false,
        quote: at('fell by 30 percent'),
      },
    ],
    detections: [
      {
        id: 'd1',
        technique: 'causal_leap',
        explanation: 'A before-and-after change is presented as the effect of the lane.',
        alternative: 'Traffic fell after the lane opened; roadworks may also have contributed.',
        quote: at('described the change as proof that the lane reduced car use'),
      },
    ],
    insight: {
      headline: 'What changed besides the cycle lane?',
      explanation: 'Roadworks offer an alternative explanation for the observed decline.',
      assumption: 'Other causes of traffic changes were stable.',
      test: 'Compare similar streets and review the roadworks timeline.',
    },
    strongestCase: 'Traffic fell sharply right after the lane opened.',
    strongestObjection: 'A closed junction nearby could explain the same drop.',
    missingVoices: [{ who: 'Residents of side streets', why: 'Diverted traffic may land there.' }],
    questions: ['Were neighbouring streets counted?'],
    whatWouldChange: ['Counts from comparable streets without a lane.'],
    metrics: {
      voices: 1,
      stanceCounts: { supports: 1, opposes: 0, mixed: 0, neutral: 0, unclear: 0 },
      quotedWordsByStance: { supports: 10, opposes: 0, mixed: 0, neutral: 0, unclear: 0 },
      quotedShare: 0,
      anonymousVoices: 0,
      figures: 1,
      figuresWithoutSource: 1,
      pollsWithoutSample: 0,
      detectionCounts: { causal_leap: 1 },
      oneSided: null,
      missingResponse: false,
    },
    quality: { proposedQuotes: 4, groundedQuotes: 4, droppedItems: 0, modelRepairs: 0 },
  },
  sourceText: source,
  language: 'en',
  origin: {
    kind: 'user-pasted-text',
    url: null,
    title: null,
    attribution: 'not-provided',
    modelChars: source.length,
    truncated: false,
    textSha256: createHash('sha256').update(source).digest('hex'),
  },
  run: {
    generatedAt: '2026-10-24T12:00:00Z',
    methodVersion: 'browser-test',
    promptVersion: 'browser-test',
    passes: [
      { pass: 'reading', modelId: 'browser-fixture', repairAttempts: 0 },
      { pass: 'assessment', modelId: 'browser-fixture', repairAttempts: 0 },
    ],
  },
  durationMs: 500,
  independentlyVerified: false,
  saved: { id: 'fixtureRpt1', cached: false },
};
