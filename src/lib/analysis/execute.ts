/**
 * Everything a reading needs once the request was checked: the model chain,
 * the cache that finds an earlier reading of the same text, saving, the
 * profiles of author and outlet, and the counts. The request path (no
 * database) and the job worker build it the same way.
 */
import { ask, freeChain, usableChain } from '@bitbaum/ai-kit';

import { APP, REMEMBER } from '@/lib/ai/app';
import { minutesUntilCapacity } from '@/lib/ai/capacity';
import { attachReportProfiles } from '@/lib/entities/attach';
import { findCachedReport, saveReport, type Db } from '@/lib/reports/store';
import { count } from '@/lib/usage/store';

import { readSource } from './source';
import { AnalysisFailure, type AnalysisDeps, type Stage } from './run';

export function readingChain() {
  return usableChain(freeChain('BIASLENS'), process.env);
}

export function analysisDeps(
  db: Db | null,
  options: {
    signal: AbortSignal;
    onStage?: (stage: Stage) => void;
    /** Work to do after the reader has the report (`after()` in a request, a plain promise in the worker). */
    later?: (work: () => Promise<unknown>) => void;
  },
): AnalysisDeps {
  const chain = readingChain();
  const later = options.later ?? ((work) => void work().catch(() => undefined));
  return {
    readSource: (url, maxChars) => readSource(url, maxChars),
    onStage: options.onStage,
    // Without a database the analysis still runs; it just gets no link.
    cache: db
      ? {
          find: async (key) => {
            const saved = await findCachedReport(db, key);
            // A reading saved before profiles existed gets its author and outlet now.
            if (saved) {
              later(() => attachReportProfiles(db, saved.id, saved.result).catch(() => []));
              later(() => count(db, 'reading_again'));
            }
            return saved && { id: saved.id, result: saved.result };
          },
          save: async (result) => {
            const id = await saveReport(db, result);
            // Who wrote and published it get a profile, once the reader has the report.
            later(() => attachReportProfiles(db, id, result).catch(() => []));
            later(() => count(db, 'reading'));
            return id;
          },
        }
      : undefined,
    complete: async (messages, pass) => {
      // In a request and in the worker alike a person started this reading and
      // is following it, so it is never a job that steps back.
      const response = await ask({
        app: APP,
        feature: 'reading',
        priority: 'waiting',
        remember: REMEMBER,
        chain,
        messages,
        signal: options.signal,
        timeoutMs: 40_000,
        maxTokens: pass === 'reading' ? 3_600 : 3_200,
        temperature: 0.2,
        reasoning: 'light',
        extraBody: { response_format: { type: 'json_object' } },
      });
      return { text: response.text, modelId: response.id };
    },
  };
}

/**
 * How a failed reading reads to the person who asked: a `code` (and the
 * `params` it needs) the page words in the reader's language, and an English
 * `message` kept for logs, scripts and older pages.
 */
export function describeFailure(
  error: unknown,
  aborted: boolean,
): { code: string; message: string; status: number; params?: Record<string, string | number> } {
  if (error instanceof AnalysisFailure) {
    return { code: error.code, message: error.message, status: error.status, params: error.params };
  }
  if (aborted) return { code: 'CANCELLED', message: 'The request was cancelled.', status: 499 };
  const minutes = minutesUntilCapacity(error);
  if (minutes !== null)
    return {
      code: 'CAPACITY',
      message: `Today’s free AI capacity is used up for the moment. It comes back in about ${minutes} minute${minutes === 1 ? '' : 's'}; your text is still here.`,
      status: 503,
      params: { minutes },
    };
  console.error(
    'BiasLens analysis provider error',
    error instanceof Error ? error.name : 'unknown',
  );
  return {
    code: 'MODEL_UNAVAILABLE',
    message: 'The analysis service could not produce a report. Please retry later.',
    status: 503,
  };
}
