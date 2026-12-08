'use client';
import Link from 'next/link';
import { SignInForm, SignUpForm, AccountPanel } from '@bitbaum/accountkit/auth/react';
import type { AuthLabels, SignInMethods } from '@bitbaum/accountkit/auth';
import type { AuthSession } from '@bitbaum/accountkit/auth/next';
import { authClient } from '@/lib/auth-client';

export function AccountForms({
  mode,
  methods,
  next,
  user,
  linked = [],
  labels,
  locale,
}: {
  mode: 'sign-in' | 'sign-up' | 'account';
  methods: SignInMethods;
  next: string;
  user?: AuthSession['user'];
  linked?: string[];
  /** The account package's words in the reader's language (`authLabelsFor`). */
  labels: AuthLabels;
  /** The page's language, passed on to the shared sign-in and OrangeCat. */
  locale: string;
}) {
  if (mode === 'account' && user)
    return (
      <AccountPanel
        client={authClient}
        methods={methods}
        labels={labels}
        locale={locale}
        user={{ ...user, role: user.role || 'member', twoFactorEnabled: !!user.twoFactorEnabled }}
        linked={linked}
        accountPath="/account"
        // After signing out, and after deleting the account: a page that says which happened.
        homePath="/account/left"
        deletedPath="/account/left?deleted=1"
      />
    );
  if (mode === 'sign-up')
    return (
      <SignUpForm
        client={authClient}
        methods={methods}
        labels={labels}
        locale={locale}
        next={next}
        signUpPath="/sign-up"
        signInLink={<Link href={'/sign-in?next=' + encodeURIComponent(next)}>{labels.signIn}</Link>}
      />
    );
  return (
    <SignInForm
      client={authClient}
      methods={methods}
      labels={labels}
      locale={locale}
      next={next}
      signInPath="/sign-in"
      signUpLink={
        <Link href={'/sign-up?next=' + encodeURIComponent(next)}>{labels.createAccount}</Link>
      }
    />
  );
}
