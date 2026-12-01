/**
 * Words of the page a reader lands on after signing out or deleting their
 * account. The account forms themselves are the account package's.
 */

import type { OutputLanguage } from './languages';
import { cached, copyFrom } from './copy';

export interface AccountCopy {
  left: {
    kicker: string;
    signedOutTitle: string;
    signedOut: string;
    deletedTitle: string;
    deleted: string;
    back: string;
    signIn: string;
    signUp: string;
    question: string;
  };
}

/** The words, in `messages/*.json` under `account`; see `copy.ts`. */
export const accountCopy: (language: OutputLanguage) => AccountCopy = cached((language) =>
  copyFrom<AccountCopy>(language, 'account'),
);
