import Link from 'next/link';

import { getSession } from '@/lib/auth';
import { claimsOfAccount } from '@/lib/claims/store';
import { ROUTES } from '@/lib/config/routes';
import { db } from '@/lib/db/client';
import {
  feedFor,
  FEED_DAYS,
  followedProfiles,
  type FeedItem,
  type Followed,
} from '@/lib/follows/store';
import { zurichTime } from '@/lib/format-time';
import { listArticlesByAuthor } from '@/lib/writing/store';

import { AccountTabs } from '../_components/AccountTabs';
import { MyDesk, type WrittenState } from './MyDesk';
import styles from './desk.module.css';
import { BRAND } from '@/lib/config/brand';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'My desk',
  description: 'Your investigations, review queue, and what came in about the profiles you follow.',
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
/** Whom this account follows, and what came in about them; empty on any failure. */
async function loadFollowing(): Promise<{ followed: Followed[]; feed: FeedItem[] } | null> {
  if (!process.env.DATABASE_URL) return null;
  try {
    const session = await getSession();
    if (!session) return null;
    const [followed, feed] = await Promise.all([
      followedProfiles(db, session.user.id),
      feedFor(db, session.user.id),
    ]);
    return { followed, feed };
  } catch {
    return null;
  }
}

function feedLine(item: FeedItem): { href: string; text: string } {
  if (item.kind === 'reading')
    return { href: `/r/${item.reportId}`, text: `New reading: «${item.reportTitle}»` };
  const href = `${ROUTES.who}/${item.qid}/as/${item.rewriteId}`;
  if (item.kind === 'own')
    return { href, text: `${item.label} answered «${item.reportTitle}» in their own words` };
  return {
    href,
    text: item.inReplyToId
      ? `AI ${item.label} answered another voice on «${item.reportTitle}»`
      : `AI ${item.label} answered «${item.reportTitle}»`,
  };
}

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
  const [written, claims, following] = await Promise.all([
    loadWritten(),
    loadClaims(),
    loadFollowing(),
  ]);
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
      {following && (
        <section className={styles.claims} aria-labelledby="desk-following">
          <h2 id="desk-following">From who you follow</h2>
          {following.followed.length === 0 ? (
            <p className={styles.meta}>
              Follow a person, outlet or organisation on its profile, and new readings and texts
              about them appear here. <Link href={ROUTES.who}>Find a profile</Link>
            </p>
          ) : following.feed.length === 0 ? (
            <p className={styles.meta}>
              Nothing new in the last {FEED_DAYS} days about the{' '}
              {following.followed.length === 1
                ? 'profile'
                : `${following.followed.length} profiles`}{' '}
              you follow.
            </p>
          ) : (
            <ul>
              {following.feed.map((item) => {
                const line = feedLine(item);
                return (
                  <li key={item.kind + (item.rewriteId ?? item.reportId) + item.qid}>
                    <Link href={line.href}>{line.text}</Link>
                    <span>
                      {item.label} · {zurichTime(item.at.toISOString())}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          {following.followed.length > 0 && (
            <p className={styles.meta}>
              You follow:{' '}
              {following.followed.map((profile, index) => (
                <span key={profile.qid}>
                  {index > 0 ? ', ' : ''}
                  <Link href={`${ROUTES.who}/${profile.qid}`}>{profile.label}</Link>
                </span>
              ))}
              . Only you see this.
            </p>
          )}
        </section>
      )}
      <MyDesk written={written} />
    </main>
  );
}
