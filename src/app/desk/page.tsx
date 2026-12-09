import type { Metadata } from 'next';
import Link from 'next/link';

import { getSession } from '@/lib/auth';
import { claimsOfAccount } from '@/lib/claims/store';
import { deskCopy, type DeskCopy } from '@/lib/config/desk-copy';
import type { OutputLanguage } from '@/lib/config/languages';
import { localized, perspective } from '@/lib/config/perspectives';
import { rewriteCopy } from '@/lib/config/rewrite-copy';
import { ROUTES } from '@/lib/config/routes';
import { db } from '@/lib/db/client';
import {
  feedFor,
  FEED_DAYS,
  followedProfiles,
  readerInterests,
  type FeedItem,
} from '@/lib/follows/store';
import { zurichTime } from '@/lib/format-time';
import { uiLocale } from '@/lib/i18n/ui-locale';
import { placeLabel } from '@/lib/places/catalog';
import { readingsOfAccount, type AccountReading } from '@/lib/reports/store';
import { voiceLabel } from '@/lib/voices/label';
import { listArticlesByAuthor } from '@/lib/writing/store';

import { AccountTabs } from '../_components/AccountTabs';
import { Investigations, Writing, type WrittenState } from './MyDesk';
import styles from './desk.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const copy = deskCopy(await uiLocale());
  return { title: copy.title, description: copy.dek };
}

type Session = NonNullable<Awaited<ReturnType<typeof getSession>>>;

/** Everything the desk shows, read on the server with the request's session; each part fails alone. */
async function load(session: Session) {
  const id = session.user.id;
  const quiet = <T,>(promise: Promise<T>) => promise.catch(() => null);
  const [articles, readings, claims, followed, feed, interests] = await Promise.all([
    quiet(listArticlesByAuthor(db, id)),
    quiet(readingsOfAccount(db, id)),
    quiet(claimsOfAccount(db, id)),
    quiet(followedProfiles(db, id)),
    quiet(feedFor(db, id)),
    quiet(readerInterests(db, id)),
  ]);
  const written: WrittenState = articles
    ? {
        kind: 'ok',
        list: articles.map((a) => ({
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
      }
    : { kind: 'unavailable' };
  return { written, readings, claims: claims ?? [], followed, feed: feed ?? [], interests };
}

function feedLine(item: FeedItem, copy: DeskCopy['feed'], language: OutputLanguage) {
  if (item.kind === 'reading')
    return { href: `/r/${item.reportId}`, text: copy.reading(item.reportTitle) };
  const href = `${ROUTES.who}/${item.qid}/as/${item.rewriteId}`;
  if (item.kind === 'own') return { href, text: copy.own(item.label, item.reportTitle) };
  const voice = voiceLabel(item.label, language);
  return {
    href,
    text: item.inReplyToId
      ? copy.simulatedReply(voice, item.reportTitle)
      : copy.simulated(voice, item.reportTitle),
  };
}

/**
 * The desk as a dashboard: a greeting and one obvious next step (examine an
 * article), then what you read, what you wrote and what came in about whom
 * you follow, side by side. Signed out it says what signing in keeps.
 */
export default async function DeskPage() {
  const language = await uiLocale();
  const copy = deskCopy(language);
  const session = process.env.DATABASE_URL ? await getSession().catch(() => null) : null;

  if (!session) {
    return (
      <main id="main-content" className={`bb-frame ${styles.page}`}>
        <header className={styles.head}>
          <p className={styles.kicker}>{copy.title}</p>
          <h1>{copy.helloAnon}</h1>
          <p className={styles.dek}>{copy.dekSignedOut}</p>
          <p className={styles.actions}>
            <Link className="bb-button bb-button--primary" href="/sign-in?next=%2Fdesk">
              {copy.signIn}
            </Link>
            <Link className={styles.textLink} href={ROUTES.analyze}>
              {copy.examine} →
            </Link>
          </p>
        </header>
        <Investigations language={language} />
      </main>
    );
  }

  const { written, readings, claims, followed, feed, interests } = await load(session);
  const name = session.user.name?.trim().split(/\s+/)[0];
  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <header className={styles.head}>
        <p className={styles.kicker}>{copy.title}</p>
        <h1>{name ? copy.hello(name) : copy.helloAnon}</h1>
        <p className={styles.dek}>{copy.dek}</p>
        <p className={styles.actions}>
          <Link className="bb-button bb-button--primary" href={ROUTES.analyze}>
            {copy.examine}
          </Link>
        </p>
      </header>
      <AccountTabs current="/desk" />

      <div className={styles.board}>
        <section className={styles.panel} aria-labelledby="readings-heading">
          <h2 id="readings-heading">{copy.readings.title}</h2>
          <Readings readings={readings} copy={copy.readings} />
        </section>

        <section className={styles.panel} aria-labelledby="writing-heading">
          <h2 id="writing-heading">{copy.writing.title}</h2>
          <Writing written={written} language={language} />
        </section>

        <section className={styles.panel} aria-labelledby="following-heading">
          <h2 id="following-heading">{copy.following.title}</h2>
          {!followed || followed.length === 0 ? (
            <div className={styles.emptyPanel}>
              <p>{copy.following.none}</p>
              <Link className={styles.textLink} href={ROUTES.who}>
                {copy.following.find} →
              </Link>
            </div>
          ) : (
            <>
              {feed.length === 0 ? (
                <p className={styles.meta}>{copy.following.quiet(FEED_DAYS, followed.length)}</p>
              ) : (
                <ul className={styles.list}>
                  {feed.map((item) => {
                    const line = feedLine(item, copy.feed, language);
                    return (
                      <li
                        key={item.kind + (item.rewriteId ?? item.reportId) + item.qid}
                        className={styles.item}
                      >
                        <Link href={line.href}>{line.text}</Link>
                        <p className={styles.meta}>
                          {item.label} · {zurichTime(item.at.toISOString())}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className={styles.meta}>
                {copy.following.youFollow}:{' '}
                {followed.map((profile, index) => (
                  <span key={profile.qid}>
                    {index > 0 ? ', ' : ''}
                    <Link href={`${ROUTES.who}/${profile.qid}`}>{profile.label}</Link>
                  </span>
                ))}
                . {copy.following.onlyYou}
              </p>
            </>
          )}
        </section>
      </div>

      <section className={styles.panel} aria-labelledby="feed-profile-heading">
        <h2 id="feed-profile-heading">{copy.profile.title}</h2>
        {!interests ||
        (!interests.places.length &&
          !interests.topics.length &&
          !interests.feedUrls.length &&
          !interests.lens) ? (
          <p className={styles.meta}>{copy.profile.empty}</p>
        ) : (
          <ul className={styles.list}>
            {interests.places.length > 0 && (
              <li className={styles.item}>
                <span className={styles.meta}>{copy.profile.places}: </span>
                {interests.places.map((code, idx) => (
                  <span key={code}>
                    {idx > 0 ? ', ' : ''}
                    <Link href={`/?place=${encodeURIComponent(code)}`}>
                      {placeLabel(code, language)}
                    </Link>
                  </span>
                ))}
              </li>
            )}
            {interests.topics.length > 0 && (
              <li className={styles.item}>
                <span className={styles.meta}>{copy.profile.topics}: </span>
                {interests.topics.join(', ')}
              </li>
            )}
            {interests.feedUrls.length > 0 && (
              <li className={styles.item}>
                <span className={styles.meta}>{copy.profile.feeds(interests.feedUrls.length)}</span>
              </li>
            )}
            {interests.lens && (
              <li className={styles.item}>
                <span className={styles.meta}>{copy.profile.lens}: </span>
                {interests.lens === 'neutral'
                  ? rewriteCopy(language).voices.neutral
                  : (() => {
                      const p = perspective(interests.lens);
                      return p ? localized(p.label, language) : interests.lens;
                    })()}
              </li>
            )}
          </ul>
        )}
        <p>
          <Link className={styles.textLink} href="/settings">
            {copy.profile.edit} →
          </Link>
        </p>
      </section>

      {claims.length > 0 && (
        <section className={styles.panel} aria-labelledby="claims-heading">
          <h2 id="claims-heading">{copy.claims.title}</h2>
          <ul className={styles.list}>
            {claims.map((claim) => (
              <li key={claim.qid} className={styles.item}>
                <Link
                  href={`${ROUTES.who}/${claim.qid}/${claim.state === 'pending' ? 'claim' : 'voice'}`}
                >
                  {claim.label}
                </Link>
                <p className={styles.meta}>
                  {claim.state === 'verified' ? copy.claims.verified : copy.claims.pending}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Investigations language={language} />
    </main>
  );
}

function Readings({
  readings,
  copy,
}: {
  readings: AccountReading[] | null;
  copy: DeskCopy['readings'];
}) {
  if (!readings) return <p className={styles.meta}>{copy.unavailable}</p>;
  if (readings.length === 0)
    return (
      <div className={styles.emptyPanel}>
        <p>{copy.empty}</p>
      </div>
    );
  return (
    <ul className={styles.list}>
      {readings.map((reading) => (
        <li key={reading.id} className={styles.item}>
          <Link href={`/r/${reading.id}`}>{reading.title}</Link>
          <p className={styles.meta}>
            {reading.url ? `${new URL(reading.url).hostname.replace(/^www\./, '')} · ` : ''}
            {zurichTime(reading.at.toISOString())}
          </p>
        </li>
      ))}
    </ul>
  );
}
