/**
 * Words of claiming a profile. Every state and every failed check has a
 * sentence that says what happened and what to do next. Written here, never
 * by a model.
 */
import { MIN_LISTED_DAYS, META_NAME, WELL_KNOWN_PATH, type CheckNote } from '@/lib/claims/rules';

import type { OutputLanguage } from './languages';

export interface ClaimCopy {
  title: (name: string) => string;
  what: (name: string) => string;
  how: string;
  signIn: string;
  choose: string;
  listedBy: string;
  methods: { x: (address: string) => string; website: (address: string) => string };
  begin: string;
  beginPending: string;
  noAddress: (name: string) => string;
  pendingNoAddress: string;
  codeLabel: string;
  copyCode: string;
  copied: string;
  stepsX: (address: string) => string[];
  stepsWebsite: (address: string) => string[];
  postLink: string;
  postLinkHint: string;
  check: string;
  checking: string;
  otherAddress: string;
  withdraw: string;
  release: string;
  releaseConfirm: string;
  pending: string;
  verified: (name: string) => string;
  verifiedNext: string;
  toProfile: string;
  toVoice: string;
  taken: (name: string) => string;
  takenWrong: string;
  failed: string;
  deceased: (name: string) => string;
  notes: Record<CheckNote, string>;
  /** The line on the public profile. */
  publicVerified: (name: string, address: string, date: string) => string;
  publicProof: string;
  publicUnclaimed: (name: string) => string;
  publicYours: string;
  publicPending: string;
  claimLink: string;
}

const short = (address: string) => address.replace(/^https:\/\//, '').replace(/\/$/, '');

const en: ClaimCopy = {
  title: (name) => `Claim the profile of ${name}`,
  what: (name) =>
    `If you are ${name}, or speak for ${name}, you can take this profile. You then see every AI simulation written in this voice, and what you approve or correct is marked as coming from you.`,
  how: `Proof goes through an address the public record already lists. You get a code, put it there, and it is read back. An address counts once the record has listed it for ${MIN_LISTED_DAYS} days.`,
  signIn: 'Sign in to claim this profile',
  choose: 'Where will you put the code?',
  listedBy: 'listed on Wikidata',
  methods: {
    x: (address) => `Post it from ${short(address)}`,
    website: (address) => `Place it on ${short(address)}`,
  },
  begin: 'Get my code',
  beginPending: 'Record my claim',
  noAddress: (name) =>
    `The public record of ${name} lists no X account and no website, so there is nowhere to read a code back from yet. Add the official website or X account to the Wikidata item (anyone can, with a source). ${MIN_LISTED_DAYS} days later the check runs here.`,
  pendingNoAddress:
    'Your claim is recorded and pending. It cannot be checked yet: the public record lists no address that can carry a code.',
  codeLabel: 'Your code',
  copyCode: 'Copy code',
  copied: 'Copied',
  stepsX: (address) => [
    `Post the code from ${short(address)}. The post can say anything else you like and can be deleted after the check.`,
    'Paste the link to that post below.',
    'Tap Check now.',
  ],
  stepsWebsite: (address) => [
    `Put the code, alone on a line, in a file at ${short(new URL(WELL_KNOWN_PATH, address).toString())}`,
    `Or add <meta name="${META_NAME}" content="your code"> to the head of ${short(address)}`,
    'Tap Check now. Either one is enough, and it can be removed after the check.',
  ],
  postLink: 'Link to the post',
  postLinkHint: 'https://x.com/…/status/…',
  check: 'Check now',
  checking: 'Reading it back…',
  otherAddress: 'Use another address',
  withdraw: 'Withdraw my claim',
  release: 'Give up this profile',
  releaseConfirm: 'Give up this profile? Approvals you gave stay marked with their date.',
  pending: 'Pending: not verified yet',
  verified: (name) => `Verified. You hold the profile of ${name}.`,
  verifiedNext:
    'Every text written in this voice is now yours to approve, change by voice, or answer yourself.',
  toProfile: 'Open the profile',
  toVoice: 'Open My voice',
  taken: (name) =>
    `The profile of ${name} is already held by someone who proved it through an address on the public record.`,
  takenWrong: 'If that is wrong, tell us',
  failed: 'That did not go through. Try again.',
  deceased: (name) =>
    `The public record gives a date of death for ${name}, so nobody can hold this profile. What is written here in this voice stays labelled as AI.`,
  notes: {
    deceased:
      'Not verified: the public record now gives a date of death, so this profile cannot be held. You can withdraw the claim.',
    no_address:
      'Still pending: the public record lists no X account or website to read a code back from.',
    address_gone:
      'Still pending: the public record no longer lists this address. Choose another listed address.',
    address_too_new: `Still pending: the public record has listed this address for less than ${MIN_LISTED_DAYS} days. Check again once it has; your code stays the same.`,
    record_unreachable:
      'Still pending: Wikidata could not be read just now, so nothing was checked. Check again in a few minutes.',
    post_link_invalid:
      'Still pending: that is not a link to a post on X. Open the post, copy its link and paste it here.',
    post_not_found:
      'Still pending: X does not show that post. It must be public (not from a protected account) and not deleted.',
    post_other_account:
      'Still pending: that post is from another account than the one the public record lists.',
    code_not_in_post:
      'Still pending: the post was read, and the code is not in it. Post the code exactly as shown.',
    x_unreachable:
      'Still pending: X could not be read just now, so the post was not checked. Check again in a few minutes.',
    site_unreachable:
      'Still pending: the website did not answer, so nothing was read. Check again when it is reachable.',
    code_not_on_site:
      'Still pending: the website was read, and the code is neither in the file nor in a meta tag. Changes can take a minute to appear.',
  },
  publicVerified: (name, address, date) =>
    `Held by ${name}: proved on ${date} with a code read back from ${short(address)}, an address on the public record.`,
  publicProof: 'where it was read',
  publicUnclaimed: (name) => `Are you ${name}, or do you speak for ${name}?`,
  publicYours: 'You hold this profile: open My voice',
  publicPending: 'Your claim on this profile is pending.',
  claimLink: 'Claim this profile',
};

export function claimCopy(language: OutputLanguage): ClaimCopy {
  // English only so far, as on the profile page this belongs to.
  void language;
  return en;
}
