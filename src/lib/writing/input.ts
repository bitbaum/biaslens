/**
 * What a person may send when writing. Validated as untrusted input on every
 * write, and the limits are stated once, here.
 */
import { parseActions, type ArticleAction } from '@/lib/actions/model';
import { parseArticleSource, type CrosspostTarget } from '@/lib/articlekit';
import { featureEnabled } from '@/lib/config/features';
import { PUBLIC_ID } from '@/lib/reports/public-id';

export const WRITING_LIMITS = {
  title: 160,
  body: 60_000,
  bodyMin: 1,
  excerpt: 240,
  sourceTitle: 300,
  sourceUrl: 2000,
} as const;

export const STATUSES = ['draft', 'published'] as const;
export type WritingStatus = (typeof STATUSES)[number];

export interface WritingInput {
  title: string;
  body: string;
  status: WritingStatus;
  respondToId: string | null;
  sourceUrl: string | null;
  sourceTitle: string | null;
  /** The author's chosen endings; undefined leaves what is stored alone (FEATURE_ARTICLE_ACTIONS). */
  actions?: ArticleAction[];
  seriesSlug?: string | null;
  seriesTitle?: string | null;
  seriesOrder?: number | null;
  canonicalUrl?: string | null;
  crosspost?: CrosspostTarget[] | null;
}

export type ParsedWriting = { ok: true; data: WritingInput } | { ok: false; problems: string[] };

const text = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length <= max;

const optionalText = (value: unknown, max: number): string | null | undefined => {
  if (value === undefined || value === null) return null;
  if (!text(value, max)) return undefined;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
};

function httpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

/** Parse a request body into a WritingInput, or say exactly what is wrong. */
export function parseWritingInput(input: unknown): ParsedWriting {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    return { ok: false, problems: ['Send a JSON object.'] };
  const r = input as Record<string, unknown>;
  const problems: string[] = [];

  let title = typeof r.title === 'string' ? r.title.trim() : '';
  let body = typeof r.body === 'string' ? r.body.trim() : '';
  let seriesSlug = typeof r.seriesSlug === 'string' ? r.seriesSlug : null;
  let seriesTitle = typeof r.seriesTitle === 'string' ? r.seriesTitle : null;
  let seriesOrder = typeof r.seriesOrder === 'number' ? r.seriesOrder : null;
  let canonicalUrl = typeof r.canonicalUrl === 'string' ? r.canonicalUrl : null;
  let crosspost = Array.isArray(r.crosspost) ? (r.crosspost as CrosspostTarget[]) : null;

  // A pasted source file must not keep its frontmatter as body text.
  if (body.startsWith('---')) {
    const parsed = parseArticleSource(body);
    if (parsed.ok) {
      body = parsed.article.body;
      if (!title) title = parsed.article.frontmatter.title;
      seriesSlug = parsed.article.frontmatter.series;
      seriesTitle = parsed.article.frontmatter.seriesTitle;
      seriesOrder = parsed.article.frontmatter.seriesOrder;
      canonicalUrl = parsed.article.frontmatter.canonicalUrl;
      crosspost = parsed.article.frontmatter.crosspost;
    }
  }

  if (!title) problems.push('Give the article a title.');
  else if (title.length > WRITING_LIMITS.title)
    problems.push(`The title must be ${WRITING_LIMITS.title} characters or fewer.`);

  if (body.length < WRITING_LIMITS.bodyMin) problems.push('Write something before saving.');
  else if (body.length > WRITING_LIMITS.body)
    problems.push(
      `The article must be ${WRITING_LIMITS.body.toLocaleString('en')} characters or fewer.`,
    );

  const status = r.status === undefined ? 'published' : r.status;
  if (!STATUSES.includes(status as WritingStatus))
    problems.push('Status must be draft or published.');

  let respondToId: string | null = null;
  if (r.respondToId !== undefined && r.respondToId !== null) {
    if (typeof r.respondToId === 'string' && PUBLIC_ID.test(r.respondToId))
      respondToId = r.respondToId;
    else problems.push('respondToId must be an article id.');
  }

  const sourceUrl = optionalText(r.sourceUrl, WRITING_LIMITS.sourceUrl);
  if (sourceUrl === undefined) problems.push('The source link is too long.');
  else if (sourceUrl && !httpUrl(sourceUrl)) problems.push('The source link must be http(s).');

  const sourceTitle = optionalText(r.sourceTitle, WRITING_LIMITS.sourceTitle);
  if (sourceTitle === undefined) problems.push('The source headline is too long.');

  // Read only while the flag is on; off, a sent list is ignored and nothing changes.
  let actions: ArticleAction[] | undefined;
  if (featureEnabled('articleActions') && r.actions !== undefined) {
    const parsed = parseActions(r.actions);
    if (parsed.ok) actions = parsed.actions;
    else problems.push(parsed.problem);
  }

  if (problems.length) return { ok: false, problems };
  return {
    ok: true,
    data: {
      ...(actions ? { actions } : {}),
      title,
      body,
      status: status as WritingStatus,
      respondToId,
      sourceUrl: sourceUrl ?? null,
      sourceTitle: sourceTitle ?? null,
      seriesSlug,
      seriesTitle,
      seriesOrder,
      canonicalUrl,
      crosspost,
    },
  };
}

/** The first sentences of a markdown body, as plain text, for lists and previews. */
export function excerptOf(body: string, max: number = WRITING_LIMITS.excerpt): string {
  const first = body.split(/\n\s*\n/).find((block) => block.trim().length > 0) ?? '';
  const plain = first
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max - 1);
  const atSpace = cut.lastIndexOf(' ');
  return (atSpace > max / 2 ? cut.slice(0, atSpace) : cut).trimEnd() + '…';
}

/** Whole minutes at an ordinary reading pace, never 0. */
export function readingMinutes(body: string): number {
  const words = body.trim() ? body.trim().split(/\s+/).length : 0;
  return Math.max(1, Math.round(words / 220));
}
