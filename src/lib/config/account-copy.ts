/**
 * Words of the account screens around the forms (sign in, sign up, profile &
 * security) and of the page a reader lands on after signing out or deleting
 * their account. The forms' own words are the account package's
 * (`authLabelsFor`), in the same language.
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
  screen: {
    kicker: string;
    accountTitle: string;
    accountLead: string;
    recoveringLead: string;
    notReadyTitle: string;
    notReadyText: string;
    notReadyAction: string;
    storageNote: string;
  };
  purpose: {
    signUp: string;
    draftKept: string;
    writeSignIn: string;
    writeSignUp: string;
    articleSignIn: string;
    articleSignUp: string;
    claimSignIn: string;
    claimSignUp: string;
    newSignIn: string;
    newSignUp: string;
    deskSignIn: string;
    accountSignIn: string;
    defaultSignIn: string;
  };
}

/** The words, in `messages/*.json` under `account`; see `copy.ts`. */
export const accountCopy: (language: OutputLanguage) => AccountCopy = cached((language) =>
  copyFrom<AccountCopy>(language, 'account'),
);
