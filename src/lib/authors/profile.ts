/**
 * An author profile: the page a writer publishes under (`/author/<handle>`,
 * behind FEATURE_AUTHOR_PROFILE). Any account can have one. It holds what the
 * writer chose to show and nothing else: a handle, the name every byline
 * shows, one line about them, an optional portrait and up to four links.
 * Never an email, never a legal name.
 *
 * This file is the SSOT for what a valid profile is; the store, the API and
 * the editor all ask here.
 */
import { BRAND } from '@/lib/config/brand';
import { isMediaKey, mediaPublicBase } from '@/lib/media/url';

export interface AuthorLink {
  label: string;
  url: string;
}

export interface AuthorProfileInput {
  handle: string;
  displayName: string;
  bio: string;
  portrait: string | null;
  links: AuthorLink[];
}

export interface AuthorProfile extends AuthorProfileInput {
  accountId: string;
  createdAt: Date;
  updatedAt: Date;
}

export const HANDLE_MIN = 3;
export const HANDLE_MAX = 30;
export const NAME_MAX = 60;
export const BIO_MAX = 160;
export const LINKS_MAX = 4;
export const LINK_LABEL_MAX = 40;

/** The owner's handle and public name. Only the owner's account may take either. */
export const OWNER_HANDLE = 'cato';
export const OWNER_NAME = 'Cato';

/**
 * Handles nobody takes: the site's own words (so `/author/settings` never
 * looks official), roles, and the product's name.
 */
const RESERVED = new Set(
  [
    'admin',
    'administrator',
    'api',
    'about',
    'account',
    'author',
    'authors',
    'articles',
    'edit',
    'editor',
    'editors',
    'help',
    'me',
    'mod',
    'moderator',
    'new',
    'null',
    'official',
    'owner',
    'press',
    'root',
    'settings',
    'sign-in',
    'sign-up',
    'staff',
    'support',
    'system',
    'team',
    'undefined',
    'write',
    'who',
    BRAND.name.toLowerCase(),
  ].map((word) => word.toLowerCase()),
);

export type HandleProblem = 'short' | 'long' | 'shape' | 'reserved' | 'owner';

/** A handle as it is stored and compared: trimmed, lowercase, no leading @. */
export const normaliseHandle = (raw: string) => raw.trim().replace(/^@+/, '').toLowerCase();

/**
 * Whether a handle may be taken, and why not. A handle is 3–30 lowercase
 * letters, digits and single hyphens, starting with a letter and not ending
 * with a hyphen. `owner` says whether the account asking is the owner's.
 */
export function handleProblem(raw: string, owner = false): HandleProblem | null {
  const handle = normaliseHandle(raw);
  if (handle.length < HANDLE_MIN) return 'short';
  if (handle.length > HANDLE_MAX) return 'long';
  if (!/^[a-z](?:[a-z0-9]|-(?=[a-z0-9]))*$/.test(handle)) return 'shape';
  if (handle === OWNER_HANDLE) return owner ? null : 'owner';
  if (RESERVED.has(handle)) return 'reserved';
  return null;
}

/** The owner is the account that signs in with the product's own contact address. */
export const isOwnerEmail = (email: string | null | undefined) =>
  !!email && email.trim().toLowerCase() === BRAND.contact.trim().toLowerCase();

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

/** The first letter of a name, for the mark shown when there is no portrait. */
export function initialOf(name: string): string {
  const letter = oneLine(name).match(/\p{L}|\p{N}/u)?.[0] ?? '?';
  return letter.toLocaleUpperCase();
}

/** A portrait the site itself stored: `/media/<key>` or the bucket's public address. */
export function isPortraitUrl(url: string, env: Record<string, string | undefined> = process.env) {
  if (url.startsWith('/media/')) return isMediaKey(url.slice('/media/'.length));
  const base = mediaPublicBase(env);
  return !!base && url.startsWith(base + '/') && isMediaKey(url.slice(base.length + 1));
}

function cleanLink(raw: unknown): AuthorLink | null {
  if (!raw || typeof raw !== 'object') return null;
  const { label, url } = raw as { label?: unknown; url?: unknown };
  if (typeof url !== 'string') return null;
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null;
  const text = typeof label === 'string' ? oneLine(label).slice(0, LINK_LABEL_MAX) : '';
  return { label: text || parsed.hostname.replace(/^www\./, ''), url: parsed.toString() };
}

export type ProfileProblem =
  | { field: 'handle'; problem: HandleProblem | 'taken' }
  | { field: 'displayName'; problem: 'missing' | 'long' | 'owner' }
  | { field: 'bio'; problem: 'long' }
  | { field: 'portrait'; problem: 'invalid' }
  | { field: 'links'; problem: 'invalid' | 'many' };

/**
 * A profile as the editor sent it, checked: the clean values, or the first
 * problem per field. Names the owner's handle or name only for the owner.
 */
export function parseProfileInput(
  raw: unknown,
  owner = false,
): { ok: true; value: AuthorProfileInput } | { ok: false; problems: ProfileProblem[] } {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const problems: ProfileProblem[] = [];

  const handle = normaliseHandle(typeof r.handle === 'string' ? r.handle : '');
  const handleIssue = handleProblem(handle, owner);
  if (handleIssue) problems.push({ field: 'handle', problem: handleIssue });

  const displayName = oneLine(typeof r.displayName === 'string' ? r.displayName : '');
  if (!displayName || !/\p{L}/u.test(displayName))
    problems.push({ field: 'displayName', problem: 'missing' });
  else if (displayName.length > NAME_MAX) problems.push({ field: 'displayName', problem: 'long' });
  else if (!owner && displayName.toLowerCase() === OWNER_NAME.toLowerCase())
    problems.push({ field: 'displayName', problem: 'owner' });

  const bio = oneLine(typeof r.bio === 'string' ? r.bio : '');
  if (bio.length > BIO_MAX) problems.push({ field: 'bio', problem: 'long' });

  const rawPortrait = typeof r.portrait === 'string' ? r.portrait.trim() : '';
  const portrait = rawPortrait || null;
  if (portrait && !isPortraitUrl(portrait))
    problems.push({ field: 'portrait', problem: 'invalid' });

  const rawLinks = Array.isArray(r.links)
    ? r.links.filter(
        (link) =>
          !!link &&
          typeof link === 'object' &&
          String((link as { url?: unknown }).url ?? '').trim() !== '',
      )
    : [];
  const links = rawLinks.map(cleanLink);
  if (rawLinks.length > LINKS_MAX) problems.push({ field: 'links', problem: 'many' });
  else if (links.some((link) => !link)) problems.push({ field: 'links', problem: 'invalid' });

  if (problems.length) return { ok: false, problems };
  return {
    ok: true,
    value: { handle, displayName, bio, portrait, links: links as AuthorLink[] },
  };
}

/** The public address of a profile. */
export const authorPath = (handle: string) => `/author/${normaliseHandle(handle)}`;
