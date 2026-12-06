/**
 * A headline's picture, as a link preview shows it: the image the publisher
 * names for its own page (`og:image`, else `twitter:image`).
 *
 * The news wires carry no picture and the wire reader is not changed for
 * this, so the picture is looked up here, per article link, the way a chat
 * app builds a link preview: one capped read of the page's head, behind the
 * SSRF guard on every redirect hop, with a short timeout. Nothing is stored
 * beyond a short in-memory cache; the image itself is only passed through
 * (`/api/preview-image`) with the outlet credited on the card. When anything
 * fails the card shows a typographic tile instead.
 */
import { validateFetchTarget } from '@bitbaum/ai-kit/web';

import { userAgent } from '@/lib/config/brand';

export const PAGE_TIMEOUT_MS = 3_000;
/** The head of a page is enough: meta tags come before the article. */
export const PAGE_BYTES = 300_000;
export const IMAGE_BYTES = 3_000_000;
const MAX_REDIRECTS = 4;
const TTL_MS = 6 * 60 * 60_000;
const CACHE_SIZE = 500;

export type Validate = (url: string) => Promise<{ ok: boolean }>;
export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface PreviewDeps {
  fetch?: Fetch;
  validate?: Validate;
  now?: () => number;
}

const defaultValidate: Validate = async (url) => ({ ok: (await validateFetchTarget(url)).ok });

/** An https address no longer than a link should be, or null. */
export function httpsUrl(raw: string | null | undefined, base?: string): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.trim().replace(/&amp;/g, '&'), base);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    const out = url.toString();
    return out.length <= 2000 ? out : null;
  } catch {
    return null;
  }
}

/** The publisher's own picture for its page, from the page's meta tags. */
export function ogImageOf(html: string, pageUrl: string): string | null {
  for (const name of ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src']) {
    for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
      const key = /\b(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
      if (key !== name) continue;
      const content = /\bcontent\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
      const url = httpsUrl(content, pageUrl);
      if (url) return url;
    }
  }
  return null;
}

/** Read at most `limit` bytes of a body; `keep` returns what was read even past the cap. */
export async function readCapped(
  response: Response,
  limit: number,
  keep: boolean,
): Promise<Uint8Array | null> {
  if (!response.body) return null;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    chunks.push(value);
    if (size >= limit) {
      await reader.cancel().catch(() => undefined);
      if (!keep) return null;
      break;
    }
  }
  const out = new Uint8Array(Math.min(size, limit));
  let at = 0;
  for (const chunk of chunks) {
    const part = chunk.subarray(0, Math.min(chunk.byteLength, out.byteLength - at));
    out.set(part, at);
    at += part.byteLength;
    if (at >= out.byteLength) break;
  }
  return out;
}

/**
 * GET an https address, following redirects by hand so every hop passes the
 * SSRF guard. Returns the final response, or null.
 */
export async function guardedGet(
  url: string,
  accept: string,
  deps: PreviewDeps = {},
): Promise<Response | null> {
  const doFetch = deps.fetch ?? globalThis.fetch;
  const validate = deps.validate ?? defaultValidate;
  let target: string | null = url;
  for (let hop = 0; hop <= MAX_REDIRECTS && target; hop++) {
    if (!(await validate(target)).ok) return null;
    let response: Response;
    try {
      response = await doFetch(target, {
        redirect: 'manual',
        signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
        headers: { accept, 'user-agent': `Mozilla/5.0 (compatible; ${userAgent()})` },
      });
    } catch {
      return null;
    }
    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel().catch(() => undefined);
      target = httpsUrl(response.headers.get('location'), target);
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      return null;
    }
    return response;
  }
  return null;
}

type Entry = { image: string | null; at: number };
const cache = new Map<string, Entry>();

/** The picture a publisher names for one of its pages, or null. Cached for six hours. */
export async function findOgImage(pageUrl: string, deps: PreviewDeps = {}): Promise<string | null> {
  const url = httpsUrl(pageUrl);
  if (!url) return null;
  const now = (deps.now ?? Date.now)();
  const hit = cache.get(url);
  if (hit && now - hit.at < TTL_MS) return hit.image;
  let image: string | null = null;
  const response = await guardedGet(url, 'text/html,application/xhtml+xml', deps);
  if (
    response &&
    /text\/html|application\/xhtml/i.test(response.headers.get('content-type') ?? '')
  ) {
    const bytes = await readCapped(response, PAGE_BYTES, true);
    if (bytes) image = ogImageOf(new TextDecoder('utf-8', { fatal: false }).decode(bytes), url);
  } else {
    await response?.body?.cancel().catch(() => undefined);
  }
  if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value as string);
  cache.set(url, { image, at: now });
  return image;
}

export const PREVIEW_IMAGE_TYPES = /^image\/(?:jpeg|png|webp|avif|gif)$/;

/** Forget every cached lookup (tests). */
export function clearPreviewCache() {
  cache.clear();
}
