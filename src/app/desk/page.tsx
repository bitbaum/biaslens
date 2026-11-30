import Link from 'next/link';

import { getSession } from '@/lib/auth';
import { claimsOfAccount } from '@/lib/claims/store';
import { ROUTES } from '@/lib/config/routes';
import { db } from '@/lib/db/client';
import { listArticlesByAuthor } from '@/lib/writing/store';

import { AccountTabs } from '../_components/AccountTabs';
import { MyDesk, type WrittenState } from './MyDesk';
import styles from './desk.module.css';
import { BRAND } from '@/lib/config/brand';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'My desk',
  description: 'Your investigations, review queue and follows.',
};

/**
 * What you wrote is read here, on the server, with the session the request
 * carries: the page arrives with the answer (signed out, nothing yet, or the
 * list) instead of waiting on a browser request that may never finish.
 */
async function loadWritten(): Promise<WrittenState> {
  const session = await getSession();
  if (!session) return { kind: 'signed-out' };
  if (!process.env.DATABASE_URL) return { kind: 'unavailable' };
  try {
    const list = await listArticlesByAuthor(db, session.user.id);
    return {
      kind: 'ok',
      list: list.map((a) => ({
        id: a.id,
        authorId: a.authorId,
        authorName: a.authorName,
        title: a.title,
        excerpt: a.excerpt,
        status: a.status,
        respondToId: a.respondToId,
        sourceUrl: a.sourceUrl,
        sourceTitle: a.sourceTitle,
        reportId: a.reportId,
        updatedAt: a.updatedAt.toISOString(),
        publishedAt: a.publishedAt?.toISOString() ?? null,
      })),
    };
  } catch (error) {
    console.error('BiasLens desk articles failed', error instanceof Error ? error.name : '');
    return { kind: 'unavailable' };
  }
}

/** The profiles this account holds or has asked for; empty on any failure. */
async function loadClaims() {
  if (!process.env.DATABASE_URL) return [];
  try {
    const session = await getSession();
    return session ? await claimsOfAccount(db, session.user.id) : [];
  } catch {
    return [];
  }
}

export default async function DeskPage() {
  const [written, claims] = await Promise.all([loadWritten(), loadClaims()]);
  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <p className={styles.kicker}>Your {BRAND.name}</p>
      <h1>My desk</h1>
      <AccountTabs current="/desk" />
      {claims.length > 0 && (
        <section className={styles.claims} aria-labelledby="desk-claims">
          <h2 id="desk-claims">Your profiles</h2>
          <ul>
            {claims.map((claim) => (
              <li key={claim.qid}>
                <Link
                  href={`${ROUTES.who}/${claim.qid}/${claim.state === 'pending' ? 'claim' : 'voice'}`}
                >
                  {claim.label}
                </Link>
                <span>
                  {claim.state === 'verified' ? 'Verified, held by you' : 'Claim pending'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <MyDesk written={written} />
    </main>
  );
}
