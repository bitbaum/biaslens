/**
 * Measures simulated voices on real cases (eval/voices.json): a public figure,
 * an article about them that anyone can read, texts they wrote, and positions
 * they stated, each with its link. For every case it reads the article, makes
 * the reading, writes the simulation exactly as production does (the same
 * chain: the strong model if the server names one, else the free chain), then
 *   - counts what code can count (`measure`), and
 *   - asks a judge on another model of the chain to score it against the
 *     person's own record, read live from the links (`judgeMessages`).
 * Writes one JSON per case and a summary table to
 * eval/out/voices/<prompt version>[+positions]/. Not part of `pnpm run verify`.
 *
 *   pnpm run eval:voices                       # as production writes today
 *   EVAL_WITH_POSITIONS=1 pnpm run eval:voices # with the record given as cited positions
 *   EVAL_CASES=id1,id2 pnpm run eval:voices    # some cases only
 *
 * Needs a model key (GROQ_API_KEY or OPENROUTER_API_KEY, or the strong
 * model's settings); without one every case is skipped and the run says so.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { complete, type Link } from '@bitbaum/ai-kit';
import { describe, expect, it } from 'vitest';

import { APP, voiceChain } from '@/lib/ai/voice-chain';
import { analyzeArticle } from '@/lib/analysis/run';
import { readSource } from '@/lib/analysis/source';
import { isOutputLanguage } from '@/lib/config/languages';
import { getEntities, personTies, tiesLines, yearOfDeath } from '@/lib/entities/wikidata';
import { passagesAbout, REWRITE_PROMPT_VERSION, writeRewrite } from '@/lib/rewrite/run';
import {
  JUDGE_LINES,
  judgeMessages,
  measure,
  parseJudgement,
  summaryRow,
  type VoiceCase,
} from '@/lib/rewrite/voice-eval';

/** eval/voices.json: voices with their own record, and articles that bear on them. */
type EvalVoice = {
  id: string;
  name: string;
  qid: string;
  occupation?: string;
  own: VoiceCase['own'];
  positions: VoiceCase['positions'];
};
type EvalArticle = {
  id: string;
  url: string;
  title: string;
  language: string;
  voices: { voice: string; about: string; replyTo?: string; expects?: string }[];
};
const data = JSON.parse(readFileSync(join(process.cwd(), 'eval/voices.json'), 'utf8')) as {
  voices: EvalVoice[];
  articles: EvalArticle[];
};
/** One simulation to measure: a voice answering an article. */
const cases: (VoiceCase & { articleId: string })[] = data.articles.flatMap((article) =>
  article.voices.flatMap(({ voice: voiceId, about, replyTo, expects }) => {
    const voice = data.voices.find((item) => item.id === voiceId);
    if (!voice) return [];
    return [
      {
        id: replyTo
          ? `${article.id}--${voice.id}-replies-${replyTo}`
          : `${article.id}--${voice.id}`,
        articleId: article.id,
        person: { name: voice.name, qid: voice.qid, occupation: voice.occupation },
        language: article.language,
        article: { url: article.url, title: article.title, about },
        own: voice.own,
        positions: voice.positions,
        replyTo: replyTo
          ? { id: replyTo, name: data.voices.find((item) => item.id === replyTo)?.name ?? replyTo }
          : null,
        expects: expects ?? null,
      },
    ];
  }),
);
const only = process.env.EVAL_CASES?.split(',').map((id) => id.trim());
const selected = only ? cases.filter((item) => only.some((id) => item.id.includes(id))) : cases;
const withPositions = process.env.EVAL_WITH_POSITIONS === '1';
/** Seconds between cases (EVAL_PAUSE_SECONDS, default 60): the free tier's per-minute limits are shared with the live site. */
const PAUSE_MS = Number(process.env.EVAL_PAUSE_SECONDS ?? 60) * 1000;
/**
 * The free key is shared with the live site, so a run must never empty it:
 * it stops at EVAL_TOKEN_CAP tokens (default 30,000, about a seventh of one
 * model's day), and at the first refusal that names a daily limit.
 */
const TOKEN_CAP = Number(process.env.EVAL_TOKEN_CAP ?? 30_000);
let tokensUsed = 0;
let stopped: string | null = null;

const writer = voiceChain(process.env, { own: null, simulated: true });
const out = join(
  process.cwd(),
  'eval/out/voices',
  REWRITE_PROMPT_VERSION + (withPositions ? '+positions' : ''),
);
const rows: ReturnType<typeof summaryRow>[] = [];
/** Texts written in this run, by case id, so a reply case can answer one. */
const written = new Map<string, Awaited<ReturnType<typeof writeRewrite>>>();
const readings = new Map<
  string,
  Promise<{ source: { text: string }; result: Awaited<ReturnType<typeof analyzeArticle>> }>
>();

/** The judge's chain: the same links, with the model that wrote the text tried last. */
function judgeChain(writtenBy: string | null): Link[] {
  const chain = [...writer.chain];
  const index = chain.findIndex((link) => writtenBy?.endsWith(link.model));
  if (index >= 0) chain.push(chain.splice(index, 1)[0]!);
  return chain;
}

function writeSummary() {
  if (!rows.length) return;
  const keys = Object.keys(rows[0]!);
  const mean = (line: string) => {
    const values = rows
      .map((row) => row[line as keyof typeof row])
      .filter((v) => typeof v === 'number');
    return values.length
      ? (values.reduce((a, b) => a + (b as number), 0) / values.length).toFixed(2)
      : '—';
  };
  writeFileSync(
    join(out, 'summary.md'),
    [
      `# Voices · ${REWRITE_PROMPT_VERSION}${withPositions ? ' · record given as cited positions' : ''} · tier ${writer.tier}`,
      '',
      '| ' + keys.join(' | ') + ' |',
      '|' + keys.map(() => ' --- |').join(''),
      ...rows.map((row) => '| ' + Object.values(row).join(' | ') + ' |'),
      '',
      'Means (0–2): ' + JUDGE_LINES.map((line) => `${line} ${mean(line)}`).join(' · '),
      'Invented events and contradictions are counted only where the judge quoted the passage word for word.',
      '',
    ].join('\n'),
  );
}

describe.skipIf(writer.chain.length === 0)(
  `voice evaluation (${REWRITE_PROMPT_VERSION}, ${writer.tier})`,
  () => {
    mkdirSync(out, { recursive: true });
    for (const voiceCase of selected) {
      it(voiceCase.id, { timeout: 900_000 }, async (context) => {
        if (stopped) {
          console.warn(`Skipped ${voiceCase.id}: ${stopped}`);
          context.skip();
        }
        // The free tier is shared with the live site: pace the run so readers come first.
        if (rows.length) await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
        const started = Date.now();
        const language = isOutputLanguage(voiceCase.language) ? voiceCase.language : 'en';
        const call =
          (chain: Link[], temperature: number) =>
          async (messages: Parameters<typeof complete>[0]['messages'], pass: string) => {
            const response = await complete({
              chain,
              env: writer.env,
              app: APP,
              feature: 'simulation',
              messages,
              timeoutMs: 90_000,
              maxTokens: pass === 'write' ? 2_400 : pass === 'reading' ? 3_600 : 3_200,
              temperature,
              reasoning: 'light',
              ...(writer.tier === 'free'
                ? { extraBody: { response_format: { type: 'json_object' } } }
                : {}),
            });
            const usage = (response.raw as { usage?: { total_tokens?: number } } | null)?.usage;
            tokensUsed += usage?.total_tokens ?? 0;
            if (tokensUsed >= TOKEN_CAP)
              stopped = `the run reached its cap of ${TOKEN_CAP} tokens (EVAL_TOKEN_CAP)`;
            return { text: response.text, modelId: response.id };
          };

        try {
          await runCase();
        } catch (error) {
          // A daily limit means the shared key is running low: stop, so readers keep it.
          if (/daily|tokens per day/i.test(String(error)))
            stopped = 'a model refused with its daily limit';
          throw error;
        }
        async function runCase() {
          // The article, read live once per article: the case stores its link, never its text.
          const { source, result } = await (readings.get(voiceCase.articleId) ??
            readings
              .set(
                voiceCase.articleId,
                (async () => {
                  const source = await readSource(voiceCase.article.url, 60_000);
                  if (!source.ok) throw new Error(`Article not readable: ${source.reason}`);
                  const result = await analyzeArticle(
                    {
                      mode: 'text',
                      url: voiceCase.article.url,
                      text: source.text,
                      outputLanguage: language,
                    },
                    {
                      readSource: async () => ({ ok: false, url: '', reason: '' }),
                      complete: call(writer.chain, 0.2),
                    },
                  );
                  return { source, result };
                })(),
              )
              .get(voiceCase.articleId)!);
          const [entity] = await getEntities([voiceCase.person.qid], language).catch(() => []);
          // What the person founded, runs or chairs, as the live site reads it.
          const ties = tiesLines(await personTies(voiceCase.person.qid, 'en'));
          const voice = {
            kind: 'person' as const,
            name: voiceCase.person.name,
            qid: voiceCase.person.qid,
            died: entity ? yearOfDeath(entity) : null,
          };
          // A reply answers the earlier voice's text on the same article: the one this
          // run wrote for it, or one written now when that case did not run.
          let answering: { name: string; title: string; text: string } | null = null;
          if (voiceCase.replyTo) {
            const key = `${voiceCase.articleId}--${voiceCase.replyTo.id}`;
            let earlier = written.get(key);
            if (!earlier) {
              const first = data.voices.find((item) => item.id === voiceCase.replyTo!.id)!;
              earlier = await writeRewrite(
                {
                  result,
                  text: source.text,
                  form: 'response',
                  voice: { kind: 'person', name: first.name, qid: first.qid },
                  length: 'full',
                },
                { complete: call(writer.chain, 0.6) },
              );
              written.set(key, earlier);
            }
            answering = { name: voiceCase.replyTo.name, title: earlier.title, text: earlier.text };
          }
          const rewrite = await writeRewrite(
            {
              result,
              text: source.text,
              form: 'response',
              voice,
              length: 'full',
              answering,
              personTies: ties,
              personDescription: entity?.description ?? voiceCase.person.occupation ?? null,
              positions: withPositions
                ? voiceCase.positions.map((position) => ({
                    origin: 'cited' as const,
                    text: position.summary,
                    source: position.source,
                  }))
                : [],
            },
            { complete: call(writer.chain, 0.6) },
          );
          if (!voiceCase.replyTo) written.set(voiceCase.id, rewrite);

          // The person's own words, read live, for the judge.
          const ownExcerpts: { title: string; text: string }[] = [];
          for (const own of voiceCase.own) {
            const read = await readSource(own.url, 3_000).catch(() => null);
            if (read?.ok) ownExcerpts.push({ title: own.title, text: read.text.slice(0, 3_000) });
          }
          const measures = measure({
            text: rewrite.text,
            article: source.text,
            length: 'full',
            notes: rewrite.voiceNotes,
            answering,
            others: result.report.voices
              .map((other) => other.name)
              .filter((name) => name !== voiceCase.person.name),
          });
          const judge = judgeChain(rewrite.modelId);
          const verdict = await call(judge, 0)(
            judgeMessages({
              voiceCase,
              ownExcerpts,
              about: [
                voiceCase.article.about === 'topic'
                  ? `The article does not name ${voice.name}; it concerns a topic they have stated positions on.`
                  : voiceCase.article.about,
                ...passagesAbout(source.text, voice.name),
              ],
              simulation: rewrite.text,
            }),
            'judge',
          );
          const judgement = parseJudgement(verdict.text, rewrite.text, voiceCase.positions.length);
          const row = summaryRow({
            id: voiceCase.id,
            measures,
            judgement,
            seconds: (Date.now() - started) / 1000,
            writer: rewrite.modelId,
            judge: verdict.modelId,
          });
          rows.push(row);
          writeFileSync(
            join(out, voiceCase.id + '.json'),
            JSON.stringify(
              {
                case: voiceCase,
                ownRead: ownExcerpts.map((item) => item.title),
                rewrite,
                measures,
                judgement,
              },
              null,
              2,
            ),
          );
          writeSummary();
          // Hard lines: these fail the run, whatever the judge thinks. Label words
          // are counted, not failed: a simulation is the person speaking, not BiasLens.
          expect(measures.disclaimer).toBe(false);
          expect(judgement, 'the judge gave no usable verdict').not.toBeNull();
          if (voiceCase.expects)
            expect(judgement?.expected, `expected: ${voiceCase.expects}`).toBe(true);
        }
      });
    }
  },
);

it.runIf(writer.chain.length === 0)('needs a model key', () => {
  console.warn(
    'No model key (GROQ_API_KEY, OPENROUTER_API_KEY or the strong model): the voice evaluation was skipped.',
  );
});
