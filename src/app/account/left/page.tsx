import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getSession } from '@/lib/auth';
import { BRAND } from '@/lib/config/brand';

import styles from '../../who/who.module.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Signed out', robots: { index: false } };

/**
 * Where the account page sends a reader after signing out or deleting the
 * account. The account package uses one address for both, so the page says
 * what each one means rather than leave the reader on a tool page with no word.
 */
export default async function AccountLeft() {
  // Still signed in (a stale tab): nothing left, so back to the account.
  if ((await getSession().catch(() => null))?.user) redirect('/account');
  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <p className={styles.kicker}>Your account</p>
      <h1>You are signed out</h1>
      <p className={styles.dek}>
        If you deleted your account, it is gone, and everything in it with it: your own profile, the
        articles and comments you wrote, the texts you brought, the profiles you followed, your
        queued work. Approvals you gave were taken off. Simulations you asked for stay, linked to no
        one.
      </p>
      <p>
        <Link className="bb-button bb-button--primary" href="/">
          Back to {BRAND.name}
        </Link>{' '}
        <Link className="bb-button bb-button--secondary" href="/sign-in">
          Sign in again
        </Link>
      </p>
      <p className={styles.note}>
        A question about your data: <a href={`mailto:${BRAND.contact}`}>{BRAND.contact}</a>
      </p>
    </main>
  );
}
