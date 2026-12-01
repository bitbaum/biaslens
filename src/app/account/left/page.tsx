import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getSession } from '@/lib/auth';
import { accountCopy } from '@/lib/config/account-copy';
import { BRAND } from '@/lib/config/brand';

import styles from '../../who/who.module.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Your account', robots: { index: false } };

/**
 * Where the account page sends a reader after signing out (`homePath`) or
 * deleting the account (`deletedPath`, with `?deleted=1`): a page that says
 * which happened, and for a deletion what went with it.
 */
export default async function AccountLeft({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Still signed in (a stale tab): nothing left, so back to the account.
  if ((await getSession().catch(() => null))?.user) redirect('/account');
  const deleted = (await searchParams).deleted === '1';
  const copy = accountCopy('en').left;
  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <p className={styles.kicker}>{copy.kicker}</p>
      <h1>{deleted ? copy.deletedTitle : copy.signedOutTitle}</h1>
      <p className={styles.dek}>{deleted ? copy.deleted : copy.signedOut}</p>
      <p>
        <Link className="bb-button bb-button--primary" href="/">
          {copy.back}
        </Link>{' '}
        <Link className="bb-button bb-button--secondary" href={deleted ? '/sign-up' : '/sign-in'}>
          {deleted ? copy.signUp : copy.signIn}
        </Link>
      </p>
      <p className={styles.note}>
        {copy.question} <a href={`mailto:${BRAND.contact}`}>{BRAND.contact}</a>
      </p>
    </main>
  );
}
