import Link from 'next/link';
import { HeroSection } from '@bitbaum/sitekit/react';

import { getSession } from '@/lib/auth';
import { BRAND } from '@/lib/config/brand';
import { ROUTES } from '@/lib/config/routes';
import { siteCopy } from '@/lib/config/site-copy';
import { photo, type PhotoId } from '@/lib/content/photos';
import { db } from '@/lib/db/client';
import { followedProfiles, readerInterests, type ReaderInterests } from '@/lib/follows/store';
import { freshness, pickCards, type Interests } from '@/lib/home/cards';
import { uiLocale } from '@/lib/i18n/ui-locale';
import { loadFeatured } from '@/lib/investigations/featured';
import { CORE_PLACES, isValidPlaceCode, placeLabel } from '@/lib/places/catalog';
import { previewImageSrc } from '@/lib/preview/sign';
import { simulatedTag } from '@/lib/voices/label';
import { loadWire } from '@/lib/wire/load';
import type { WireItem } from '@/lib/wire/parse';

import { ExamineForm } from './_components/examine/ExamineForm';
import { ExamineLink } from './_components/examine/ExamineLink';
import { ReportLanguageChoice } from './_components/examine/ReportLanguageChoice';
import { CardImage } from './_components/home/CardImage';
import { ContinueReading } from './_components/home/ContinueReading';
import { Photo } from './_components/photo/Photo';
import styles from './today.module.css';

export const dynamic = 'force-dynamic';

/** What a signed-in reader follows (profiles + places + topics + feed languages + custom feeds). */
async function readerFeedState(): Promise<{
  prefs: ReaderInterests | null;
  interests: Interests | null;
}> {
  if (!process.env.DATABASE_URL) return { prefs: null, interests: null };
  try {
    const session = await getSession();
    if (!session) return { prefs: null, interests: null };
    const [followed, prefs] = await Promise.all([
      followedProfiles(db, session.user.id),
      readerInterests(db, session.user.id),
    ]);
    const outlets = followed.filter((f) => f.kind === 'outlet').map((f) => f.label);
    const people = followed.filter((f) => f.kind === 'person').map((f) => f.label);
    return {
      prefs,
      interests: {
        outlets,
        people,
        places: prefs.places,
        languages: prefs.languages,
        topics: prefs.topics,
      },
    };
  } catch {
    return { prefs: null, interests: null };
  }
}

const FEATURES: {
  key: 'voices' | 'write' | 'investigations' | 'desk';
  href: string;
  photo: PhotoId;
}[] = [
  { key: 'voices', href: ROUTES.who, photo: 'subscribers' },
  { key: 'write', href: ROUTES.write, photo: 'linotype' },
  { key: 'investigations', href: '/investigations', photo: 'readingRoom' },
  { key: 'desk', href: ROUTES.desk, photo: 'newspaperReader' },
];

type HomeProps = {
  searchParams?: Promise<{ place?: string }>;
};

/**
 * One screen, one action: a question over a photograph, and the link box with
 * Examine, the page's only primary button. Under it three articles to start
 * from (the reader's interests or chosen place edition first), what else the
 * product does as four pictures, and one worked investigation.
 */
export default async function Home({ searchParams }: HomeProps = {}) {
  const rawPlace = (await searchParams)?.place?.trim() ?? '';
  const selectedPlace = rawPlace && isValidPlaceCode(rawPlace) ? rawPlace.toUpperCase() : null;
  const locale = await uiLocale();
  const site = siteCopy(locale);
  const copy = site.home;
  const [featured, feedState] = await Promise.all([loadFeatured(), readerFeedState()]);
  const activePlaces = selectedPlace ? [selectedPlace] : feedState.prefs?.places;
  const wire = await loadWire(undefined, {
    extraFeeds: feedState.prefs?.feedUrls,
    places: activePlaces,
    languages: selectedPlace
      ? undefined
      : feedState.prefs?.languages.length
        ? feedState.prefs.languages
        : [locale === 'de-CH' ? 'de' : locale],
  });
  const mine: Interests | null = selectedPlace
    ? {
        outlets: feedState.interests?.outlets ?? [],
        people: feedState.interests?.people ?? [],
        topics: feedState.interests?.topics ?? [],
        places: [selectedPlace],
      }
    : feedState.interests;
  const lead = featured[0];
  const cards = pickCards(wire.items, mine);
  const rest = wire.items.filter((item) => !cards.items.includes(item));
  const editionCodes = [
    ...new Set([
      ...CORE_PLACES.map((p) => p.code),
      ...(feedState.prefs?.places ?? []),
      ...(selectedPlace ? [selectedPlace] : []),
    ]),
  ];
  const hero = photo('pressRoom');
  const when = (item: WireItem) => {
    const fresh = freshness(item.published);
    if (!fresh) return null;
    return fresh.unit === 'minutes' ? copy.minutesAgo(fresh.count) : copy.hoursAgo(fresh.count);
  };
  const writeAbout = (item: WireItem) =>
    `/write?about=${encodeURIComponent(item.link)}&title=${encodeURIComponent(item.title)}&source=${encodeURIComponent(item.source)}`;

  return (
    <main id="main-content" className={`editorial ${styles.page}`}>
      <section className={styles.hero} aria-label={copy.statement}>
        <div className={styles.heroMedia}>
          <Photo id="pressRoom" alt={site.photos.pressRoom} sizes="100vw" priority fill />
          <div className={`photo-scrim ${styles.scrim}`} aria-hidden="true" />
        </div>
        <div className={`bb-frame ${styles.heroInner}`}>
          <HeroSection
            appearance="application"
            section={{
              kind: 'hero',
              eyebrow: copy.eyebrow,
              statement: copy.statement,
              lead: [copy.lead],
            }}
          />
          {/* A plain GET form before scripts load (and from any share sheet); then it opens the examination at once. */}
          <ExamineForm
            action="/analyze"
            className={styles.examine}
            rowClassName={styles.examineRow}
            label={copy.linkLabel}
            placeholder={copy.placeholder}
            button={copy.examine}
          >
            <p className={styles.alternative}>
              <Link href="/analyze#paste">{copy.alternative}</Link>
              <ReportLanguageChoice
                label={site.examine.reportLanguage}
                fallback={locale}
                className={styles.reportLanguage}
              />
            </p>
          </ExamineForm>
          <ContinueReading label={copy.continueReading} />
        </div>
        <p className={styles.credit}>
          <a href={hero.source}>{site.credit(hero.title, hero.author, hero.year, hero.license)}</a>
        </p>
      </section>

      <section className={`bb-frame ${styles.cards}`} aria-labelledby="cards-heading">
        <header className={styles.sectionHead}>
          <h2 id="cards-heading">
            {selectedPlace
              ? placeLabel(selectedPlace, locale)
              : cards.personal
                ? copy.forYou
                : copy.today}
          </h2>
          <p className={styles.note}>{cards.personal ? copy.forYouNote : copy.todayNote}</p>
          <nav className={styles.editions} aria-label={copy.editionsLabel}>
            <Link
              href="/"
              className={styles.editionLink}
              aria-current={!selectedPlace ? 'true' : undefined}
            >
              {copy.editionAll}
            </Link>
            {editionCodes.map((code) => (
              <Link
                key={code}
                href={`/?place=${encodeURIComponent(code)}`}
                className={styles.editionLink}
                aria-current={selectedPlace === code ? 'true' : undefined}
              >
                {placeLabel(code, locale)}
              </Link>
            ))}
          </nav>
        </header>
        {wire.items.length === 0 ? (
          <p className={styles.note}>{copy.noWire}</p>
        ) : (
          <>
            <ol className={styles.cardList}>
              {cards.items.map((item) => (
                <li key={item.link} className={styles.card}>
                  <Link
                    className={styles.cardLink}
                    href={`/analyze?u=${encodeURIComponent(item.link)}`}
                  >
                    <CardImage src={previewImageSrc(item.link)} outlet={item.source} />
                    <span className={styles.cardMeta}>
                      {item.source}
                      {when(item) && <> · {when(item)}</>}
                    </span>
                    <span className={styles.cardTitle}>{item.title}</span>
                  </Link>
                  <p className={styles.cardActions}>
                    <ExamineLink
                      url={item.link}
                      label={copy.examineIt}
                      className="bb-button bb-button--secondary"
                    />
                    <a className={styles.quiet} href={item.link} rel="noreferrer">
                      {copy.original}
                    </a>
                    <Link className={styles.quiet} href={writeAbout(item)}>
                      {copy.writeAbout}
                    </Link>
                  </p>
                </li>
              ))}
            </ol>
            {rest.length > 0 && (
              <details className={styles.more}>
                <summary>{copy.more(rest.length)}</summary>
                <ol className={styles.moreList}>
                  {rest.map((item) => (
                    <li key={item.link}>
                      <span className={styles.cardMeta}>
                        {item.source}
                        {when(item) && <> · {when(item)}</>}
                      </span>
                      <Link href={`/analyze?u=${encodeURIComponent(item.link)}`}>{item.title}</Link>
                      <ExamineLink
                        url={item.link}
                        label={copy.examineIt}
                        className={styles.quiet}
                      />
                      <a className={styles.quiet} href={item.link} rel="noreferrer">
                        {copy.original}
                      </a>
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </>
        )}
      </section>

      <section className={`bb-frame ${styles.features}`} aria-labelledby="features-heading">
        <h2 id="features-heading">{copy.featuresTitle}</h2>
        <ul className={styles.featureList}>
          {FEATURES.map((feature) => {
            const words = copy.features[feature.key];
            return (
              <li key={feature.key} className={styles.feature}>
                <Link href={feature.href} className={styles.featureLink}>
                  <span className={styles.featureMedia}>
                    <Photo
                      id={feature.photo}
                      alt={site.photos[feature.photo]}
                      sizes="(max-width: 47.999rem) 100vw, 25vw"
                      fill
                    />
                  </span>
                  <span className={styles.featureTitle}>{words.title}</span>
                  <span className={styles.featureText}>
                    {feature.key === 'voices'
                      ? copy.features.voices.text(simulatedTag(locale))
                      : copy.features[feature.key].text}
                  </span>
                  <span className={styles.featureMore}>{words.link} →</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {lead && (
        <section
          className={`bb-frame ${styles.investigation}`}
          aria-labelledby="investigation-heading"
        >
          <p className={styles.kicker}>{copy.investigation}</p>
          <h2 id="investigation-heading">
            <Link href={lead.href}>{lead.investigation.question}</Link>
          </h2>
          <p className={styles.note}>
            {lead.investigation.article.publication ?? BRAND.name}: “
            {lead.investigation.article.title}”{' · '}
            <Link href={lead.href}>{copy.investigationOpen} →</Link>
          </p>
        </section>
      )}
    </main>
  );
}

/** The title and description in the reader's language. */
export async function generateMetadata() {
  const locale = await uiLocale();
  const copy = siteCopy(locale).home;
  return {
    title: { absolute: `${BRAND.name}: ${copy.statement}` },
    description: copy.lead,
  };
}
