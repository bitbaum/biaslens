import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { getSession } from '@/lib/auth';
import { authorPath, handleProblem, initialOf } from '@/lib/authors/profile';
import {
  authorRecord,
  getAuthorByHandle,
  listAuthorArticles,
  type AuthorArticle,
} from '@/lib/authors/store';
import { authorCopy } from '@/lib/config/author-copy';
import { BRAND } from '@/lib/config/brand';
import { featureEnabled } from '@/lib/config/features';
import type { OutputLanguage } from '@/lib/config/languages';
import { ROUTES } from '@/lib/config/routes';
import { db } from '@/lib/db/client';
import { uiLocale } from '@/lib/i18n/ui-locale';

import { AuthorProfileEditor } from '../../_components/author/AuthorProfileEditor';
import styles from './author.module.css';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ handle: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const DATE_LOCALE: Record<OutputLanguage, string> = {
  en: 'en-GB',
  de: 'de-DE',
  'de-CH': 'de-CH',
  fr: 'fr-CH',
  ru: 'ru-RU',
};
const day = (date: Date, language: OutputLanguage) =>
  new Intl.DateTimeFormat(DATE_LOCALE[language], {
    timeZone: 'Europe/Zurich',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);

/** The profile, or null: while the flag is off, without a database, or for a handle no one has. */
async function load(raw: string) {
  if (!featureEnabled('authorProfile') || !process.env.DATABASE_URL) return null;
  let handle: string;
  try {
    handle = decodeURIComponent(raw).toLowerCase();
  } catch {
    return null;
  }
  // A handle that could never be valid is not looked up (the owner's is valid for the owner).
  const problem = handleProblem(handle, true);
  if (problem) return null;
  return getAuthorByHandle(db, handle);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  const profile = await load(handle);
  if (!profile) return { title: 'Not found', robots: { index: false, follow: false } };
  const c = authorCopy(await uiLocale());
  const record = await authorRecord(db, profile.accountId);
  const description = profile.bio || c.metaDescription(profile.displayName);
  const url = BRAND.siteOrigin ? `${BRAND.siteOrigin}${authorPath(profile.handle)}` : undefined;
  return {
    title: profile.displayName,
    description,
    // A page with nothing published yet says nothing a search engine should keep.
    robots: { index: record.pieces > 0 && !!BRAND.siteOrigin },
    alternates: url ? { canonical: url } : undefined,
    openGraph: {
      type: 'profile',
      title: profile.displayName,
      description,
      siteName: BRAND.name,
      url,
    },
    twitter: { card: 'summary', title: profile.displayName, description },
  };
}

function Piece({ piece, language }: { piece: AuthorArticle; language: OutputLanguage }) {
  const c = authorCopy(language);
  const kind = piece.respondToId
    ? c.kindResponse
    : piece.sourceTitle
      ? c.kindHeadline
      : c.kindArticle;
  return (
    <li className={styles.piece}>
      <article className={piece.image ? styles.withImage : undefined}>
        <div className={styles.pieceText}>
          <p className={styles.pieceKicker}>
            <span>{kind}</span>
            <span aria-hidden="true"> · </span>
            <time dateTime={piece.publishedAt.toISOString()}>
              {day(piece.publishedAt, language)}
            </time>
          </p>
          <h3 className={styles.headline}>
            <Link href={`/articles/${piece.id}`}>{piece.title}</Link>
          </h3>
          {piece.excerpt && <p className={styles.dek}>{piece.excerpt}</p>}
          <p className={styles.pieceMeta}>{c.minutes(piece.readingMinutes)}</p>
        </div>
        {piece.image && (
          <Link
            href={`/articles/${piece.id}`}
            className={styles.lead}
            tabIndex={-1}
            aria-hidden="true"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- writers' pictures come from the media store at any size */}
            <img src={piece.image.url} alt="" loading="lazy" decoding="async" />
          </Link>
        )}
      </article>
    </li>
  );
}

/**
 * An author's page (FEATURE_AUTHOR_PROFILE; 404 while it is off): the
 * writer's name set like a masthead, one line about them, how much they have
 * published and since when, then their published pieces as a column. The
 * writer sees one primary action, Write; visitors see the page only.
 */
export default async function AuthorPage({ params, searchParams }: Props) {
  const { handle } = await params;
  const profile = await load(handle);
  if (!profile) notFound();
  const [language, session, query] = await Promise.all([
    uiLocale(),
    getSession().catch(() => null),
    searchParams,
  ]);
  const c = authorCopy(language);
  const owner = session?.user.id === profile.accountId;
  const editing = owner && query.edit === '1';

  if (editing) {
    return (
      <main id="main-content" className={`bb-frame ${styles.editing}`}>
        <Link href={authorPath(profile.handle)} className={styles.back}>
          ← {profile.displayName}
        </Link>
        <AuthorProfileEditor
          language={language}
          signedIn
          returnToPage
          initial={{
            handle: profile.handle,
            displayName: profile.displayName,
            bio: profile.bio,
            portrait: profile.portrait,
            links: profile.links,
          }}
        />
      </main>
    );
  }

  const [pieces, record] = await Promise.all([
    listAuthorArticles(db, profile.accountId),
    authorRecord(db, profile.accountId),
  ]);
  const firstPerson = featureEnabled('firstPerson');

  return (
    <main id="main-content" className={`editorial bb-frame ${styles.page}`}>
      <header className={styles.masthead}>
        <p className={styles.eyebrow}>{c.eyebrow}</p>
        <div className={styles.nameplate}>
          <span className={styles.mark}>
            {profile.portrait ? (
              // eslint-disable-next-line @next/next/no-img-element -- an uploaded portrait from the media store
              <img src={profile.portrait} alt={c.portraitAlt(profile.displayName)} />
            ) : (
              <span aria-hidden="true">{initialOf(profile.displayName)}</span>
            )}
          </span>
          <h1 className={styles.name}>{profile.displayName}</h1>
        </div>
        {profile.bio && <p className={styles.bio}>{profile.bio}</p>}
        <p className={styles.record}>
          <span>{c.pieces(record.pieces)}</span>
          {record.since && (
            <>
              <span aria-hidden="true" className={styles.dot}>
                ·
              </span>
              <span>{c.since(day(record.since, language))}</span>
            </>
          )}
        </p>
        {profile.links.length > 0 && (
          <nav className={styles.links} aria-label={c.links}>
            <span className={styles.linksLabel}>{c.links}</span>
            <ul>
              {profile.links.map((link) => (
                <li key={link.url}>
                  <a href={link.url} rel="me noopener noreferrer ugc">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        {owner && (
          <div className={styles.actions}>
            <Link className="bb-button bb-button--primary" href={ROUTES.write}>
              {c.write}
            </Link>
            {firstPerson && (
              <Link className={styles.textLink} href={ROUTES.whatHappened}>
                {c.writeFirstPerson}
              </Link>
            )}
            <Link className={styles.textLink} href={`${authorPath(profile.handle)}?edit=1`}>
              {c.editProfile}
            </Link>
          </div>
        )}
      </header>

      <section className={styles.pieces} aria-labelledby="author-pieces-title">
        <h2 id="author-pieces-title" className={styles.sectionTitle}>
          {c.piecesTitle}
        </h2>
        {pieces.length === 0 ? (
          <p className={styles.empty}>
            {owner ? c.emptyOwner : c.emptyVisitor(profile.displayName)}
          </p>
        ) : (
          <ol className={styles.list}>
            {pieces.map((piece) => (
              <Piece key={piece.id} piece={piece} language={language} />
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}
