/**
 * Proof that an account speaks for a profile: a code placed where the
 * profile's public record already points, read back by the server.
 *
 * Two addresses can carry a code, both taken from the profile's Wikidata item:
 *
 *  - the X account (P2002): the claimant posts the code and gives the post's
 *    link; X's public embed endpoint says which account posted it and what it
 *    says, without a key.
 *  - the website (P856): the code in `/.well-known/profile-claim.txt` at the
 *    site's origin, or in `<meta name="profile-claim" content="…">` on the
 *    listed page. Text in the page body does not count: on many sites a
 *    visitor can put text there (a comment), never a meta tag.
 *
 * Wikidata can be edited by anyone, so an address counts only if the item
 * already listed it `MIN_LISTED_DAYS` ago and still does. Nothing else
 * verifies a claim; where no check can run, the claim stays pending and the
 * note says why. Every function takes `fetch` so tests run without a network.
 */
import { randomBytes } from 'node:crypto';

import { validateFetchTarget } from '@bitbaum/ai-kit/web';

import { yearOfDeath, type Fetch, type WikidataEntity } from '@/lib/entities/wikidata';

import {
  META_NAME,
  MIN_LISTED_DAYS,
  WELL_KNOWN_PATH,
  type CheckNote,
  type ClaimAddress,
  type ClaimMethod,
} from './rules';
import { userAgent } from '@/lib/config/brand';

export * from './rules';

const USER_AGENT = userAgent('profile claim check');
const X_NAME = /^\w{1,15}$/;
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

/** Sixteen characters from an alphabet without look-alikes: about 79 bits. */
export function newCode(): string {
  const bytes = randomBytes(16);
  let code = '';
  for (const byte of bytes) code += ALPHABET[byte % ALPHABET.length];
  return 'profile-claim-' + code;
}

function websiteOf(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    url.hash = '';
    return url.toString();
  } catch {
    return null;
  }
}

/** The addresses on a Wikidata item that can carry a code. */
export function claimAddresses(entity: Pick<WikidataEntity, 'ids' | 'url'>): ClaimAddress[] {
  const found: ClaimAddress[] = [];
  for (const name of entity.ids.P2002 ?? []) {
    if (X_NAME.test(name))
      found.push({
        method: 'x',
        address: 'https://x.com/' + name,
        source: entity.url + '#P2002',
      });
  }
  for (const value of entity.ids.P856 ?? []) {
    const address = websiteOf(value);
    if (address) found.push({ method: 'website', address, source: entity.url + '#P856' });
  }
  const seen = new Set<string>();
  return found.filter((item) => {
    const key = sameAddress(item.address);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Two spellings of one address compare equal (case of host and X name, trailing slash). */
export function sameAddress(address: string): string {
  try {
    const url = new URL(address);
    const path = url.pathname.replace(/\/+$/, '');
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'x.com' || host === 'twitter.com') return 'x:' + path.slice(1).toLowerCase();
    return host + path + url.search;
  } catch {
    return address.trim().toLowerCase();
  }
}

type RawSnak = { mainsnak?: { datavalue?: { value?: unknown } }; rank?: string };

/**
 * Did the item list this address at `at`? Reads the item's revision that was
 * current then. `unknown` when Wikidata could not be read: never a pass.
 */
export async function listedAt(
  qid: string,
  address: ClaimAddress,
  at: Date,
  fetchImpl: Fetch = globalThis.fetch,
): Promise<'listed' | 'not_listed' | 'unknown'> {
  try {
    const headers = { 'user-agent': USER_AGENT, accept: 'application/json' };
    const revisions = await fetchImpl(
      'https://www.wikidata.org/w/api.php?action=query&format=json&origin=*&prop=revisions' +
        '&rvlimit=1&rvprop=ids&rvstart=' +
        encodeURIComponent(at.toISOString().replace(/\.\d+Z$/, 'Z')) +
        '&titles=' +
        qid,
      { headers, signal: AbortSignal.timeout(8_000) },
    );
    if (!revisions.ok) return 'unknown';
    const pages = (
      (await revisions.json()) as {
        query?: { pages?: Record<string, { revisions?: { revid?: number }[] }> };
      }
    ).query?.pages;
    if (!pages) return 'unknown';
    const revid = Object.values(pages)[0]?.revisions?.[0]?.revid;
    // The item did not exist yet.
    if (!revid) return 'not_listed';
    const old = await fetchImpl(
      `https://www.wikidata.org/wiki/Special:EntityData/${qid}.json?revision=${revid}`,
      { headers, signal: AbortSignal.timeout(8_000) },
    );
    if (!old.ok) return 'unknown';
    const entity = (
      (await old.json()) as {
        entities?: Record<string, { claims?: Record<string, RawSnak[]> }>;
      }
    ).entities?.[qid];
    if (!entity) return 'unknown';
    const property = address.method === 'x' ? 'P2002' : 'P856';
    const wanted = sameAddress(address.address);
    const listed = (entity.claims?.[property] ?? []).some((claim) => {
      const value = claim.mainsnak?.datavalue?.value;
      if (claim.rank === 'deprecated' || typeof value !== 'string') return false;
      return sameAddress(address.method === 'x' ? 'https://x.com/' + value : value) === wanted;
    });
    return listed ? 'listed' : 'not_listed';
  } catch {
    return 'unknown';
  }
}

/** A profile of someone who has died has no one who can hold it (Wikidata P570, read by `yearOfDeath`). */
export function isDeceased(entity: Pick<WikidataEntity, 'times'>): boolean {
  return yearOfDeath(entity) !== null;
}

export type CheckResult = { ok: true; proofUrl: string } | { ok: false; note: CheckNote };

const POST_LINK = /^https:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/\w{1,15}\/status\/(\d{1,25})/;

/** The post's id, when the link is a post on X. */
export function postId(link: string): string | null {
  return link.trim().match(POST_LINK)?.[1] ?? null;
}

/** Is the code in a post by this account? Asked of X's public embed endpoint. */
export async function checkXPost(
  input: { address: string; postLink: string; code: string },
  fetchImpl: Fetch = globalThis.fetch,
): Promise<CheckResult> {
  const id = postId(input.postLink);
  const name = sameAddress(input.address).replace(/^x:/, '');
  if (!id || !X_NAME.test(name)) return { ok: false, note: 'post_link_invalid' };
  const post = `https://x.com/${name}/status/${id}`;
  let response: Response;
  try {
    response = await fetchImpl(
      'https://publish.x.com/oembed?omit_script=1&dnt=1&url=' + encodeURIComponent(post),
      {
        headers: { 'user-agent': USER_AGENT, accept: 'application/json' },
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return { ok: false, note: 'x_unreachable' };
  }
  if (response.status === 404 || response.status === 403)
    return { ok: false, note: 'post_not_found' };
  if (!response.ok) return { ok: false, note: 'x_unreachable' };
  let data: { author_url?: unknown; html?: unknown };
  try {
    data = (await response.json()) as typeof data;
  } catch {
    return { ok: false, note: 'x_unreachable' };
  }
  if (typeof data.author_url !== 'string' || typeof data.html !== 'string')
    return { ok: false, note: 'x_unreachable' };
  // X answers with the account that really posted it, whatever the link said.
  if (sameAddress(data.author_url) !== 'x:' + name)
    return { ok: false, note: 'post_other_account' };
  // The post's own words only: the first paragraph of the embed, without the signature.
  const words = data.html.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '';
  if (!words.includes(input.code)) return { ok: false, note: 'code_not_in_post' };
  return { ok: true, proofUrl: post };
}

const MAX_SITE_BYTES = 600_000;

export interface SiteDeps {
  fetch?: Fetch;
  /** The fleet's guard against addresses inside the server's own network. */
  validate?: (url: string) => Promise<boolean>;
}

async function readSite(url: string, deps: SiteDeps): Promise<string | null | 'unreachable'> {
  const doFetch = deps.fetch ?? globalThis.fetch;
  const validate = deps.validate ?? (async (target) => (await validateFetchTarget(target)).ok);
  let target = url;
  for (let hop = 0; hop <= 3; hop++) {
    if (!target.startsWith('https://') || !(await validate(target))) return 'unreachable';
    let response: Response;
    try {
      response = await doFetch(target, {
        redirect: 'manual',
        headers: { 'user-agent': USER_AGENT, accept: 'text/html,text/plain;q=0.9' },
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      return 'unreachable';
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) return 'unreachable';
      target = new URL(location, target).toString();
      continue;
    }
    if (response.status === 404 || response.status === 410) return null;
    if (!response.ok) return 'unreachable';
    const text = await response.text();
    return text.slice(0, MAX_SITE_BYTES);
  }
  return 'unreachable';
}

/** The `content` of `<meta name="profile-claim">` tags in a page. */
export function metaCodes(html: string): string[] {
  const codes: string[] = [];
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const attribute = (name: string) =>
      tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i'));
    const name = attribute('name');
    const content = attribute('content');
    if ((name?.[1] ?? name?.[2] ?? name?.[3])?.toLowerCase() !== META_NAME) continue;
    const value = content?.[1] ?? content?.[2] ?? content?.[3];
    if (value) codes.push(value.trim());
  }
  return codes;
}

/** Is the code in the site's well-known file or in a meta tag on the listed page? */
export async function checkWebsite(
  input: { address: string; code: string },
  deps: SiteDeps = {},
): Promise<CheckResult> {
  let file: string;
  try {
    file = new URL(WELL_KNOWN_PATH, input.address).toString();
  } catch {
    return { ok: false, note: 'site_unreachable' };
  }
  const text = await readSite(file, deps);
  if (
    typeof text === 'string' &&
    text !== 'unreachable' &&
    text.split(/\r?\n/).some((line) => line.trim() === input.code)
  )
    return { ok: true, proofUrl: file };
  const page = await readSite(input.address, deps);
  if (page === 'unreachable') return { ok: false, note: 'site_unreachable' };
  if (page && metaCodes(page).includes(input.code)) return { ok: true, proofUrl: input.address };
  return {
    ok: false,
    note: text === 'unreachable' && !page ? 'site_unreachable' : 'code_not_on_site',
  };
}

export interface ProofDeps extends SiteDeps {
  now?: () => Date;
}

/**
 * The whole check for one claim: the address is still on the record, was
 * there `MIN_LISTED_DAYS` ago, and carries the code.
 */
export async function checkClaim(
  input: {
    qid: string;
    method: ClaimMethod;
    address: string | null;
    code: string;
    postLink?: string | null;
    /** The item as Wikidata gives it now; null when it could not be read. */
    entity: Pick<WikidataEntity, 'ids' | 'url' | 'times'> | null;
  },
  deps: ProofDeps = {},
): Promise<CheckResult> {
  if (!input.entity) return { ok: false, note: 'record_unreachable' };
  if (isDeceased(input.entity)) return { ok: false, note: 'deceased' };
  if (input.method === 'none' || !input.address) return { ok: false, note: 'no_address' };
  const wanted = sameAddress(input.address);
  const address = claimAddresses(input.entity).find(
    (item) => item.method === input.method && sameAddress(item.address) === wanted,
  );
  if (!address) return { ok: false, note: 'address_gone' };
  const now = deps.now?.() ?? new Date();
  const before = new Date(now.getTime() - MIN_LISTED_DAYS * 24 * 60 * 60_000);
  const listed = await listedAt(input.qid, address, before, deps.fetch);
  if (listed === 'unknown') return { ok: false, note: 'record_unreachable' };
  if (listed === 'not_listed') return { ok: false, note: 'address_too_new' };
  if (address.method === 'x') {
    if (!input.postLink) return { ok: false, note: 'post_link_invalid' };
    return checkXPost(
      { address: address.address, postLink: input.postLink, code: input.code },
      deps.fetch,
    );
  }
  return checkWebsite({ address: address.address, code: input.code }, deps);
}
