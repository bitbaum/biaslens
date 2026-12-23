/**
 * Read a markdown source file (frontmatter + body) into the shared article
 * shape. Frontmatter uses bip-kit's parser, the same one the journal uses.
 */
import { parseFrontmatter } from '@bitbaum/bip-kit';

import {
  CROSSPOST_SITES,
  type ArticleFrontmatter,
  type CrosspostSite,
  type CrosspostTarget,
  type ParseArticleResult,
} from './types';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const KNOWN = new Set([
  'title',
  'date',
  'publishedAt',
  'summary',
  'excerpt',
  'description',
  'author',
  'byline',
  'tags',
  'topic_tags',
  'topicTags',
  'series',
  'series_title',
  'seriesTitle',
  'series_order',
  'seriesOrder',
  'order',
  'topic',
  'canonical_url',
  'canonicalUrl',
  'canonical',
  'crosspost',
  'published',
  'draft',
]);

function scalar(meta: Record<string, string | string[]>, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = meta[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

function list(meta: Record<string, string | string[]>, key: string): string[] {
  const value = meta[key];
  if (Array.isArray(value)) return value.map((item) => item.trim()).filter(Boolean);
  if (typeof value === 'string' && value.trim()) {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

/** A live canonical URL: https only. Placeholders and http are treated as absent. */
export function canonicalHttpsUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || /(?:\.\.\.|…|placeholder|todo|tbd|example\.invalid)/i.test(trimmed)) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:') return null;
    if (url.username || url.password) return null;
    if (!url.hostname || url.hostname === 'localhost') return null;
    return url.toString();
  } catch {
    return null;
  }
}

function siteOf(value: string): CrosspostSite | null {
  const lower = value.trim().toLowerCase();
  if ((CROSSPOST_SITES as readonly string[]).includes(lower)) return lower as CrosspostSite;
  try {
    const host = new URL(value).hostname.replace(/^www\./, '');
    if (host === 'orangecat.ch' || host.endsWith('.orangecat.ch')) {
      return host.startsWith('biaslens.') ? 'biaslens' : 'orangecat';
    }
  } catch {
    /* a bare name, handled above */
  }
  return null;
}

function crosspostOf(meta: Record<string, string | string[]>): CrosspostTarget[] {
  const seen = new Set<CrosspostSite>();
  const targets: CrosspostTarget[] = [];
  for (const item of list(meta, 'crosspost')) {
    const site = siteOf(item);
    if (!site || seen.has(site)) continue;
    seen.add(site);
    targets.push({ site, url: canonicalHttpsUrl(item) });
  }
  return targets;
}

function seriesSlug(raw: string | null): string | null {
  if (!raw) return null;
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return SLUG.test(slug) ? slug : null;
}

function orderOf(raw: string | null): number | null {
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 && n < 10_000 ? n : null;
}

function publishedOf(meta: Record<string, string | string[]>): boolean {
  const published = scalar(meta, 'published');
  const draft = scalar(meta, 'draft');
  if (draft === 'true') return false;
  if (published === 'false') return false;
  return true;
}

/** Frontmatter fields from a bip-kit meta map, with problems collected. */
export function frontmatterFromMeta(
  meta: Record<string, string | string[]>,
  fallbackTitle = '',
): { frontmatter: ArticleFrontmatter; problems: string[] } {
  const problems: string[] = [];
  const title = scalar(meta, 'title') || fallbackTitle.trim();
  if (!title) problems.push('Give the article a title.');

  const date = scalar(meta, 'date', 'publishedAt');
  if (date && !DATE.test(date)) problems.push('date must be YYYY-MM-DD.');

  const seriesRaw = scalar(meta, 'series', 'topic');
  const series = seriesSlug(seriesRaw);
  if (seriesRaw && !series) problems.push('series must be a name or a short slug.');

  const orderRaw = scalar(meta, 'series_order', 'seriesOrder', 'order');
  const seriesOrder = orderOf(orderRaw);
  if (orderRaw && seriesOrder === null) problems.push('series_order must be a positive integer.');

  const canonicalRaw = scalar(meta, 'canonical_url', 'canonicalUrl', 'canonical');
  // A placeholder or a non-https value is absent, not a parse failure.
  const canonicalUrl = canonicalRaw ? canonicalHttpsUrl(canonicalRaw) : null;

  const extra: Record<string, string | string[]> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (!KNOWN.has(key)) extra[key] = value;
  }

  return {
    problems,
    frontmatter: {
      title,
      date: date && DATE.test(date) ? date : null,
      summary: scalar(meta, 'summary', 'excerpt', 'description'),
      author: scalar(meta, 'byline', 'author'),
      tags: list(meta, 'topic_tags').length
        ? list(meta, 'topic_tags')
        : list(meta, 'topicTags').length
          ? list(meta, 'topicTags')
          : list(meta, 'tags'),
      series,
      seriesTitle: scalar(meta, 'series_title', 'seriesTitle') || seriesRaw,
      seriesOrder,
      canonicalUrl,
      crosspost: crosspostOf(meta),
      published: publishedOf(meta),
      extra,
    },
  };
}

/** Parse a full markdown source file. */
export function parseArticleSource(raw: string): ParseArticleResult {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, problems: ['Send the article as markdown with frontmatter.'] };
  }
  const { meta, body } = parseFrontmatter(raw.replace(/^\uFEFF/, ''));
  const heading = body.match(/^#\s+(.+)$/m)?.[1] ?? '';
  const { frontmatter, problems } = frontmatterFromMeta(meta, heading);
  if (!body.trim()) problems.push('Write something before publishing.');
  if (problems.length) return { ok: false, problems };
  return { ok: true, article: { frontmatter, body: body.trim() } };
}

/** True when this source is also published on OrangeCat. */
export function crosspostedOnOrangeCat(frontmatter: ArticleFrontmatter): boolean {
  return frontmatter.crosspost.some((target) => target.site === 'orangecat');
}

/** The OrangeCat URL to offer, when the source named one. */
export function orangeCatUrl(frontmatter: ArticleFrontmatter): string | null {
  const named = frontmatter.crosspost.find((target) => target.site === 'orangecat')?.url;
  if (named) return named;
  const canonical = frontmatter.canonicalUrl;
  if (!canonical) return null;
  try {
    const host = new URL(canonical).hostname.replace(/^www\./, '');
    if (host === 'orangecat.ch') return canonical;
  } catch {
    return null;
  }
  return null;
}

function yamlScalar(value: string): string {
  return /[:#{}[\],&*?|<>=!%@`]/.test(value) || value !== value.trim()
    ? JSON.stringify(value)
    : value;
}

/** Write a source file OrangeCat can read: frontmatter, then the body. */
export function serializeArticleSource(article: {
  frontmatter: Omit<ArticleFrontmatter, 'extra'> & { extra?: Record<string, string | string[]> };
  body: string;
}): string {
  const f = article.frontmatter;
  const lines = ['---', `title: ${yamlScalar(f.title)}`];
  if (f.date) lines.push(`date: ${f.date}`);
  if (f.summary) lines.push(`summary: ${yamlScalar(f.summary)}`);
  if (f.author) lines.push(`byline: ${yamlScalar(f.author)}`);
  if (f.tags.length) lines.push(`topic_tags: [${f.tags.map(yamlScalar).join(', ')}]`);
  if (f.seriesTitle || f.series)
    lines.push(`series: ${yamlScalar(f.seriesTitle || f.series || '')}`);
  if (f.seriesOrder) lines.push(`series_order: ${f.seriesOrder}`);
  if (f.canonicalUrl) lines.push(`canonical_url: ${yamlScalar(f.canonicalUrl)}`);
  if (f.crosspost.length) {
    const items = f.crosspost.map((target) => target.url ?? target.site);
    lines.push(`crosspost: [${items.map(yamlScalar).join(', ')}]`);
  }
  lines.push('---', '', article.body.trim(), '');
  return lines.join('\n');
}
