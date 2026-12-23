import type { Metadata } from 'next';
import Link from 'next/link';

import { getSession } from '@/lib/auth';
import { ROUTES } from '@/lib/config/routes';
import type { OutputLanguage } from '@/lib/config/languages';
import { whoCopy, type WhoCopy } from '@/lib/config/who-copy';
import { db } from '@/lib/db/client';
import {
  backfillSimulations,
  listProfiles,
  recentArguments,
  type ProfileListItem,
  type RecentArgument,
} from '@/lib/entities/store';
import { zurichTime } from '@/lib/format-time';
import { uiLocale } from '@/lib/i18n/ui-locale';
import { CORE_PLACES, isValidPlaceCode, placeLabel } from '@/lib/places/catalog';
import { voiceName } from '@/lib/rewrite/run';
import { simulatedTag } from '@/lib/voices/label';

import { loadWire } from '@/lib/wire/load';

import { EditorialHead } from '../_components/editorial/Editorial';
import { DebateLauncher } from './DebateLauncher';
import { FindProfile } from './FindProfile';
import styles from './who.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const copy = whoCopy(await uiLocale()).index;
  return { title: copy.metaTitle, description: copy.metaDescription };
}

function holds(item: ProfileListItem, copy: WhoCopy['index']): string {
  const parts = [
    item.readings ? copy.readings(item.readings) : '',
    item.simulations ? copy.simulations(item.simulations) : '',
  ].filter(Boolean);
  return parts.join(' · ');
}

function Group({
  title,
  items,
  copy,
}: {
  title: string;
  items: ProfileListItem[];
  copy: WhoCopy['index'];
}) {
  if (!items.length) return null;
  return (
    <section className={styles.section}>
      <h3>{title}</h3>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.qid} className={styles.item}>
            <Link href={`${ROUTES.who}/${item.qid}`}>{item.label}</Link>
            {item.description && <p className={styles.meta}>{item.description}</p>}
            {holds(item, copy) && <p className={styles.meta}>{holds(item, copy)}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

type Props = { searchParams: Promise<{ find?: string; place?: string }> };

const KINDS = ['person', 'outlet', 'organisation', 'country'] as const;

/**
 * The Voices page: what a voice is (a public figure answering an article, in
 * a simulated voice that says so), the one thing to do first, then finding
 * one, then everyone who has a page. Editorial at the top, as the contract
 * says; the search and the list below keep the house look.
 */
export default async function WhoIndex({ searchParams }: Props) {
  const params = await searchParams;
  const find = params.find?.trim().slice(0, 120) ?? '';
  const rawPlace = params.place?.trim() ?? '';
  const selectedPlace = rawPlace && isValidPlaceCode(rawPlace) ? rawPlace.toUpperCase() : null;
  const language: OutputLanguage = await uiLocale();
  const who = whoCopy(language);
  const copy = who.index;
  let items: ProfileListItem[] = [];
  let debates: RecentArgument[] = [];
  const [session, wire] = await Promise.all([
    getSession().catch(() => null),
    loadWire().catch(() => ({ items: [], failed: [] })),
  ]);
  const signedIn = !!session?.user;
  if (process.env.DATABASE_URL) {
    // Simulations written before profiles existed are tied to theirs here, once.
    await backfillSimulations(db).catch(() => 0);
    [items, debates] = await Promise.all([
      listProfiles(db),
      recentArguments(db, 6).catch(() => []),
    ]);
  }
  const availablePlaces = CORE_PLACES.filter((p) => p.code !== 'WORLD').map((p) => p.code);
  const visibleItems = selectedPlace
    ? items.filter((item) => item.places.includes(selectedPlace))
    : items;
  const headlines = wire.items.slice(0, 6).map((item) => ({
    title: item.title,
    link: item.link,
    source: item.source,
  }));
  return (
    <main id="main-content" className={`editorial bb-frame ${styles.page} ${styles.voices}`}>
      <EditorialHead
        locale={language}
        eyebrow={copy.eyebrow}
        title={copy.title}
        dek={copy.dek(simulatedTag(language))}
        action={{ href: ROUTES.analyze, label: copy.action, primary: true }}
        picture="subscribers"
      />
      <details className={styles.fold} open={!!find}>
        <summary>{copy.findVoice}</summary>
        <FindProfile signedIn={signedIn} initial={find} language={language} />
      </details>
      <details className={styles.fold}>
        <summary>{copy.startDebate}</summary>
        <DebateLauncher headlines={headlines} language={language} />
      </details>
      {debates.length > 0 && (
        <details className={styles.fold}>
          <summary>{who.debate.recentTitle}</summary>
          <section className={styles.section} aria-labelledby="recent-debates-title">
            <h2 id="recent-debates-title">{who.debate.recentTitle}</h2>
            <p className={styles.note}>{who.debate.recentIntro}</p>
            <ul className={styles.list}>
              {debates.map((debate) => {
                const speakers = [
                  ...new Set(
                    debate.voices.map((v) => voiceName(v)).filter((n): n is string => Boolean(n)),
                  ),
                ];
                return (
                  <li key={debate.rootId} className={styles.item}>
                    <Link href={`/argument/${debate.rootId}`}>
                      {speakers.length > 0
                        ? `${speakers.join(' · ')} — ${debate.articleTitle}`
                        : debate.articleTitle}
                    </Link>
                    <p className={styles.meta}>
                      {who.debate.recentTurns(debate.turns)} ·{' '}
                      {zurichTime(debate.latestAt.toISOString())}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        </details>
      )}
      <details className={styles.fold} open={!!selectedPlace}>
        <summary>{copy.pagesTitle}</summary>
        <section className={styles.section} aria-labelledby="pages-title">
          <h2 id="pages-title">{copy.pagesTitle}</h2>
          <p className={styles.note}>{copy.pagesIntro}</p>
          <nav className={styles.placeFilters} aria-label={copy.placeFilterLabel}>
            <Link
              href={ROUTES.who}
              className={styles.placePill}
              aria-current={!selectedPlace ? 'true' : undefined}
            >
              {copy.placeAll}
            </Link>
            {availablePlaces.map((code) => (
              <Link
                key={code}
                href={`${ROUTES.who}?place=${encodeURIComponent(code)}`}
                className={styles.placePill}
                aria-current={selectedPlace === code ? 'true' : undefined}
              >
                {placeLabel(code, language)}
              </Link>
            ))}
          </nav>
          {visibleItems.length === 0 ? (
            <p>{selectedPlace ? copy.noneInPlace : copy.none}</p>
          ) : (
            <div className={styles.groups}>
              {KINDS.map((kind) => (
                <Group
                  key={kind}
                  title={copy.groups[kind]}
                  items={visibleItems.filter((item) => item.kind === kind)}
                  copy={copy}
                />
              ))}
            </div>
          )}
          <p>
            <Link href={`${ROUTES.who}/new`}>{copy.own} →</Link>
          </p>
        </section>
      </details>
    </main>
  );
}
