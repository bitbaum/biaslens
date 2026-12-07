/**
 * The line under "Sign in" says why this person is signing in, read from
 * where they came from (`next`), in the reader's language. Someone sent here
 * by the Publish button is signing in to publish, not to manage a profile.
 */
import { accountCopy } from '@/lib/config/account-copy';
import type { OutputLanguage } from '@/lib/config/languages';

export interface AuthPurpose {
  signIn: string;
  signUp: string;
}

export function authPurpose(next: string, language: OutputLanguage = 'en'): AuthPurpose {
  const p = accountCopy(language).purpose;
  const path = next.split(/[?#]/)[0] ?? '';
  if (path === '/write' || /^\/articles\/[^/]+\/edit$/.test(path))
    return {
      signIn: `${p.writeSignIn} ${p.draftKept}`,
      signUp: `${p.signUp} ${p.writeSignUp} ${p.draftKept}`,
    };
  if (/^\/articles\/[^/]+$/.test(path))
    return { signIn: p.articleSignIn, signUp: `${p.signUp} ${p.articleSignUp}` };
  if (/^\/who\/Q\d+\/claim$/.test(path))
    return { signIn: p.claimSignIn, signUp: `${p.signUp} ${p.claimSignUp}` };
  if (path === '/who/new') return { signIn: p.newSignIn, signUp: `${p.signUp} ${p.newSignUp}` };
  if (path === '/desk') return { signIn: p.deskSignIn, signUp: p.signUp };
  if (path === '/account' || path === '/settings')
    return { signIn: p.accountSignIn, signUp: p.signUp };
  return { signIn: p.defaultSignIn, signUp: p.signUp };
}
