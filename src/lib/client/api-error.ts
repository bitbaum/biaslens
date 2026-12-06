/**
 * What a failed request says to the reader, in the page's language.
 *
 * Every BiasLens route answers a refusal with `error: { code, message, ... }`:
 * the `code` (with what it needs, such as `minutes` or `cause`) is worded
 * here from `errors.*` in the messages, so a German page never shows the
 * server's English. The server's `message` is the fallback for a code this
 * page does not know yet, and only on an English page; elsewhere the caller's
 * own (translated) fallback is shown.
 */
import { MESSAGES } from '@/lib/config/copy';
import type { OutputLanguage } from '@/lib/config/languages';

export type ApiError = { code?: string; message?: string } & Record<string, unknown>;

/** Server and client codes, each to its message in `errors.*`. */
const KEY: Record<string, string> = {
  ORIGIN_DENIED: 'originDenied',
  BAD_MEDIA_TYPE: 'badRequest',
  INVALID_JSON: 'badRequest',
  INVALID_INPUT: 'badRequest',
  RATE_LIMITED: 'rateLimited',
  BODY_TOO_LARGE: 'bodyTooLarge',
  NOT_CONFIGURED: 'notConfigured',
  MODEL_UNAVAILABLE: 'modelUnavailable',
  MODEL_INVALID: 'modelInvalid',
  CAPACITY: 'capacity',
  CANCELLED: 'cancelled',
  ALLOWANCE: 'allowance',
  SOURCE_UNAVAILABLE: 'sourceUnavailable',
  SOURCE_TOO_SHORT: 'sourceTooShort',
  PDF_UNREADABLE: 'pdfUnreadable',
  JOB_FAILED: 'jobFailed',
  UNKNOWN_JOB: 'unknownJob',
  TIMEOUT: 'timeout',
  NETWORK: 'network',
  STOPPED: 'stopped',
  UNKNOWN_READING: 'unknownReading',
  UNKNOWN_ARTICLE: 'unknownArticle',
  UNKNOWN_INVESTIGATION: 'unknownInvestigation',
  NOT_AUTHOR: 'notAuthor',
  SIGN_IN: 'signIn',
  TEXT_CHANGED: 'textChanged',
  ARTICLE_UNREADABLE: 'articleUnreadable',
  ARTICLE_TEXT_NEEDED: 'articleTextNeeded',
  NOT_ON_READING: 'notOnReading',
  SAME_VOICE: 'sameVoice',
  OWN_MODEL_INVALID: 'ownModelInvalid',
  OWN_MODEL_FAILED: 'ownModelFailed',
  REWRITE_FAILED: 'rewriteFailed',
  PASTE_PERSON_ONLY: 'pastePersonOnly',
  PASTE_TOO_SHORT: 'pasteTooShort',
  PASTE_TOO_LONG: 'pasteTooLong',
};

/** Codes a page can word without the server's text. */
export const KNOWN_ERROR_CODES = Object.keys(KEY);

/** A refusal without a code (an older server, a package's own route), read from its status. */
function codeFor(error: ApiError | null | undefined, status?: number): string | null {
  const code = typeof error?.code === 'string' ? error.code : '';
  if (code in KEY) return code;
  if (status === 401) return 'SIGN_IN';
  if (status === 429 && !code) return 'RATE_LIMITED';
  return null;
}

function values(error: ApiError | null | undefined): Record<string, unknown> {
  const number = (value: unknown) => (typeof value === 'number' && value > 0 ? value : 1);
  return {
    minutes: number(error?.minutes),
    hours: number(error?.hours),
    signedIn: error?.signedIn ? 'yes' : 'no',
    cause: typeof error?.cause === 'string' ? error.cause : 'other',
  };
}

/**
 * The words for a failed request: the code's message in `language`; else, on
 * an English page, the server's message; else `fallback`, which the caller
 * gives in the page's language (by default: the work could not be finished).
 */
export function errorText(
  error: ApiError | null | undefined,
  language: OutputLanguage,
  fallback?: string,
  status?: number,
): string {
  const t = MESSAGES.translator(language) as unknown as (
    key: string,
    values?: Record<string, unknown>,
  ) => string;
  const code = codeFor(error, status);
  if (code) return t(`errors.${KEY[code]}`, values(error));
  if (language === 'en' && typeof error?.message === 'string' && error.message.trim())
    return error.message;
  return fallback ?? t('errors.jobFailed');
}
