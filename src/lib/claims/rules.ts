/**
 * The rules of claiming a profile that both the server and the page need:
 * the methods, where a code may sit, and why a check may not verify. No
 * server code in here, so the browser can import it; the checks themselves
 * are in `proof.ts`.
 */
/** account: a profile an account made for itself (`lib/entities/own.ts`). */
export const CLAIM_METHODS = ['x', 'website', 'none', 'account'] as const;
export type ClaimMethod = (typeof CLAIM_METHODS)[number];

export const MIN_LISTED_DAYS = 14;
export const WELL_KNOWN_PATH = '/.well-known/profile-claim.txt';
export const META_NAME = 'profile-claim';

/** Why a check did not verify. The page has a sentence and a next step for each. */
export const CHECK_NOTES = [
  'deceased',
  'no_address',
  'address_gone',
  'address_too_new',
  'record_unreachable',
  'post_link_invalid',
  'post_not_found',
  'post_other_account',
  'code_not_in_post',
  'x_unreachable',
  'site_unreachable',
  'code_not_on_site',
] as const;
export type CheckNote = (typeof CHECK_NOTES)[number];

export interface ClaimAddress {
  method: 'x' | 'website';
  /** `https://x.com/<name>` or the website as the record gives it. */
  address: string;
  /** The Wikidata statement that lists it. */
  source: string;
}
