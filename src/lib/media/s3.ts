/**
 * Where the product keeps pictures: the fleet's Cloudflare R2 bucket, through
 * its S3 API, signed with AWS Signature Version 4 by hand (node:crypto +
 * fetch, no SDK). The signing is Loki's `src/lib/media/r2.ts` and Heidi's
 * `scripts/media/s3.mjs`; the settings are the fleet's shared `PHOTOS_S3_*`
 * names, so one bucket account serves every app.
 *
 * Every key this app writes starts with `biaslens/` (a technical identifier,
 * like the repository name, not the public product name): site photographs
 * under `biaslens/site/`, a writer's uploads under `biaslens/uploads/`.
 * Without all four settings there is no bucket and callers fall back (site
 * photographs from the app's own files; uploads answer that they are off).
 */
import { createHash, createHmac } from 'node:crypto';

export interface MediaSettings {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
}

export interface MediaObject {
  body: ReadableStream<Uint8Array> | null;
  contentType: string;
  length: number | null;
  etag: string | null;
}

/** The four names every app's launch environment carries; never their values. */
export const MEDIA_ENV_NAMES = [
  'PHOTOS_S3_ENDPOINT',
  'PHOTOS_S3_BUCKET',
  'PHOTOS_S3_ACCESS_KEY_ID',
  'PHOTOS_S3_SECRET_ACCESS_KEY',
] as const;

/** The prefix of every key this app owns in the shared bucket. */
export const KEY_PREFIX = 'biaslens/';

type Env = Record<string, string | undefined>;

/** The bucket's settings, or null unless all four names are set. */
export function mediaSettings(env: Env = process.env): MediaSettings | null {
  const [endpoint, bucket, accessKeyId, secretAccessKey] = MEDIA_ENV_NAMES.map((name) =>
    env[name]?.trim(),
  );
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null;
  return {
    endpoint: endpoint.replace(/\/+$/, ''),
    bucket,
    accessKeyId,
    secretAccessKey,
    region: env.PHOTOS_S3_REGION?.trim() || 'auto',
  };
}

const sha256 = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex');
const hmac = (key: string | Buffer, data: string) =>
  createHmac('sha256', key).update(data).digest();

/** RFC 3986 encoding of one path segment, as SigV4 wants it. */
const encode = (segment: string) =>
  encodeURIComponent(segment).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );

export interface SignedRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
}

/**
 * Sign one path-style request for an object with AWS Signature Version 4
 * (the S3 flavour: the payload hash is a header). Pure; `now` for tests.
 */
export function signRequest(
  s: MediaSettings,
  method: 'GET' | 'HEAD' | 'PUT',
  key: string,
  opts: { headers?: Record<string, string>; body?: Uint8Array } = {},
  now = new Date(),
): SignedRequest {
  const base = new URL(s.endpoint);
  const basePath = base.pathname.replace(/\/+$/, '');
  const path = `${basePath}/${encode(s.bucket)}/${key.split('/').map(encode).join('/')}`;
  const amzDate = now
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
  const day = amzDate.slice(0, 8);
  const payloadHash = sha256(opts.body ?? '');
  const all: Record<string, string> = {
    ...Object.fromEntries(
      Object.entries(opts.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v.trim()]),
    ),
    host: base.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  const names = Object.keys(all).sort();
  const canonical = [
    method,
    path,
    '',
    names.map((n) => `${n}:${all[n]}\n`).join(''),
    names.join(';'),
    payloadHash,
  ].join('\n');
  const scope = `${day}/${s.region}/s3/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonical)].join('\n');
  const signingKey = hmac(
    hmac(hmac(hmac(`AWS4${s.secretAccessKey}`, day), s.region), 's3'),
    'aws4_request',
  );
  const signature = createHmac('sha256', signingKey).update(toSign).digest('hex');
  // fetch sets Host itself: it is signed, not sent.
  const sent = Object.fromEntries(Object.entries(all).filter(([name]) => name !== 'host'));
  return {
    url: `${base.origin}${path}`,
    method,
    headers: {
      ...sent,
      authorization: `AWS4-HMAC-SHA256 Credential=${s.accessKeyId}/${scope},SignedHeaders=${names.join(';')},Signature=${signature}`,
    },
  };
}

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** What the app asks of the bucket. Keys are full keys (`biaslens/...`). */
export interface MediaBucket {
  get(key: string): Promise<MediaObject | null>;
  head(key: string): Promise<{ length: number; etag: string | null } | null>;
  put(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
}

export const IMMUTABLE = 'public, max-age=31536000, immutable';

/** The bucket over S3's HTTP API. `doFetch` is injectable for tests. */
export function s3Bucket(s: MediaSettings, doFetch: Fetch = fetch): MediaBucket {
  const ownKey = (key: string) => {
    if (!key.startsWith(KEY_PREFIX) || key.split('/').some((part) => part === '..' || !part))
      throw new Error('media: a key outside this app');
    return key;
  };
  return {
    async get(key) {
      const req = signRequest(s, 'GET', ownKey(key));
      const res = await doFetch(req.url, {
        method: 'GET',
        headers: req.headers,
        signal: AbortSignal.timeout(20_000),
      });
      if (res.status === 404 || res.status === 403) return null;
      if (!res.ok) throw new Error(`media GET: HTTP ${res.status}`);
      const length = Number(res.headers.get('content-length') ?? NaN);
      return {
        body: res.body,
        contentType: res.headers.get('content-type') ?? 'application/octet-stream',
        length: Number.isFinite(length) ? length : null,
        etag: res.headers.get('etag'),
      };
    },
    async head(key) {
      const req = signRequest(s, 'HEAD', ownKey(key));
      const res = await doFetch(req.url, {
        method: 'HEAD',
        headers: req.headers,
        signal: AbortSignal.timeout(10_000),
      });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`media HEAD: HTTP ${res.status}`);
      return {
        length: Number(res.headers.get('content-length') ?? '-1'),
        etag: res.headers.get('etag'),
      };
    },
    async put(key, bytes, contentType) {
      const headers = {
        'content-type': contentType,
        'cache-control': IMMUTABLE,
        'content-md5': createHash('md5').update(bytes).digest('base64'),
      };
      const req = signRequest(s, 'PUT', ownKey(key), { headers, body: bytes });
      const res = await doFetch(req.url, {
        method: 'PUT',
        headers: req.headers,
        body: new Uint8Array(bytes),
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) throw new Error(`media PUT: HTTP ${res.status}`);
      await res.body?.cancel().catch(() => undefined);
    },
  };
}

const store = globalThis as unknown as { __mediaBucket?: MediaBucket | null };

/** This deployment's bucket, or null when it has none. One per process. */
export function mediaBucket(): MediaBucket | null {
  if (store.__mediaBucket !== undefined) return store.__mediaBucket;
  const s = mediaSettings();
  store.__mediaBucket = s ? s3Bucket(s) : null;
  return store.__mediaBucket;
}
