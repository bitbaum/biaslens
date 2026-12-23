/**
 * Read a sister product's cross-post JSON (`?import=<url>`), the same contract
 * OrangeCat's composer uses. Image URLs in the markdown body are kept.
 */
import { validateFetchTarget } from '@bitbaum/ai-kit/web';

export interface ImportedCrosspost {
  title: string;
  body: string;
  excerpt: string | null;
  canonical: string | null;
  author: string | null;
}

const MAX_BYTES = 400_000;

export function importHostAllowed(raw: string): URL | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    if (host === 'orangecat.ch' || host.endsWith('.orangecat.ch')) return url;
    return null;
  } catch {
    return null;
  }
}

export function parseImportedCrosspost(payload: unknown): ImportedCrosspost | null {
  if (!payload || typeof payload !== 'object') return null;
  const root = payload as { article?: unknown } & Record<string, unknown>;
  const article = (root.article ?? root) as Record<string, unknown>;
  if (typeof article.title !== 'string' || typeof article.body !== 'string') return null;
  const title = article.title.trim();
  const body = article.body.trim();
  if (!title || !body) return null;
  const text = (value: unknown) =>
    typeof value === 'string' && value.trim() ? value.trim() : null;
  return {
    title,
    body,
    excerpt: text(article.excerpt),
    canonical: text(article.canonical),
    author: text(article.author) ?? text(article.byline),
  };
}

export async function fetchImportedCrosspost(rawUrl: string): Promise<ImportedCrosspost | null> {
  const allowed = importHostAllowed(rawUrl);
  if (!allowed) return null;
  const verdict = await validateFetchTarget(allowed.toString());
  if (!verdict.ok) return null;
  const response = await fetch(allowed, {
    headers: { accept: 'application/json' },
    redirect: 'follow',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return null;
  const buf = await response.arrayBuffer();
  if (buf.byteLength > MAX_BYTES) return null;
  try {
    return parseImportedCrosspost(JSON.parse(new TextDecoder().decode(buf)));
  } catch {
    return null;
  }
}
