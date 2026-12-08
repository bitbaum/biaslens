import Link from 'next/link';
import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { authLabelsFor, signInMethods } from '@bitbaum/accountkit/auth';
import { returnPath } from '@bitbaum/accountkit/orangecat';
import { account } from '@bitbaum/accountkit/auth/schema';
import { authStatus, getSession, mailConfigured } from '@/lib/auth';
import { accountCopy } from '@/lib/config/account-copy';
import { OUTPUT_LANGUAGES } from '@/lib/config/languages';
import { uiLocale } from '@/lib/i18n/ui-locale';
import { db } from '@/lib/db/client';
import { AccountForms } from './AccountForms';
import './account.css';
import { AccountTabs } from '../_components/AccountTabs';
import { authPurpose } from './purpose';

export async function AccountScreen({
  mode,
  next: requested,
  recovering = false,
}: {
  mode: 'sign-in' | 'sign-up' | 'account';
  next?: string;
  recovering?: boolean;
}) {
  // Back to where they came from; else a new account is offered its own profile
  // first, and a returning one lands on its desk.
  const fallback = mode === 'sign-up' ? '/who/new?welcome=1' : '/desk';
  const safeNext = returnPath(requested, fallback);
  const next = /^\/(?:sign-in|sign-up)(?:[/?#]|$)/.test(safeNext) ? fallback : safeNext;
  const language = await uiLocale();
  const copy = accountCopy(language).screen;
  // The forms' words are the account package's, in the reader's language.
  const labels = authLabelsFor(language);
  const purpose = authPurpose(next, language);
  const status = authStatus();
  const session = await getSession();
  if (session && mode !== 'account' && !recovering) redirect(next);
  if (!session && mode === 'account' && status.ready) redirect('/sign-in?next=/account');
  const linked = session
    ? (
        await db
          .select({ provider: account.providerId })
          .from(account)
          .where(eq(account.userId, session.user.id))
      ).map((row) => row.provider)
    : [];
  return (
    <>
      <main
        id="main-content"
        className={'bb-frame account-screen' + (mode === 'account' ? '' : ' account-screen--auth')}
      >
        <header>
          <p>{copy.kicker}</p>
          <h1>
            {mode === 'account'
              ? copy.accountTitle
              : recovering
                ? labels.recovery?.reset
                : mode === 'sign-up'
                  ? labels.createAccount
                  : labels.signIn}
          </h1>
          <p>
            {mode === 'account'
              ? copy.accountLead
              : recovering
                ? copy.recoveringLead
                : mode === 'sign-up'
                  ? purpose.signUp
                  : purpose.signIn}
          </p>
        </header>
        {mode === 'account' && <AccountTabs current="/account" />}
        <div className="account-card">
          {status.ready ? (
            <AccountForms
              mode={mode}
              methods={signInMethods(process.env, mailConfigured())}
              next={next}
              user={session?.user}
              linked={linked}
              labels={labels}
              locale={OUTPUT_LANGUAGES[language].html}
            />
          ) : (
            <div role="status">
              <h2>{copy.notReadyTitle}</h2>
              <p>{copy.notReadyText}</p>
              <Link className="bb-button bb-button--secondary" href="/analyze">
                {copy.notReadyAction} →
              </Link>
            </div>
          )}
        </div>
        <p className="account-storage-note">{copy.storageNote}</p>
      </main>
    </>
  );
}
