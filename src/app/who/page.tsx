import type { Metadata } from 'next';
import Link from 'next/link';

import { getSession } from '@/lib/auth';
import { ROUTES } from '@/lib/config/routes';
import type { OutputLanguage } from '@/lib/config/languages';
import { whoCopy, type WhoCopy } from '@/lib/config/who-copy';
import { db } from '@/lib/db/client';
import { backfillSimulations, listProfiles, type ProfileListItem } from '@/lib/entities/store';
import { uiLocale } from '@/lib/i18n/ui-locale';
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

type Props = { searchParams: Promise<{ find?: string }> };

const KINDS = ['person', 'outlet', 'organisation', 'country'] as const;

/**
 * The Voices page: what a voice is (a public figure answering an article, in
 * a simulated voice that says so), the one thing to do first, then finding
 * one, then everyone who has a page. Editorial at the top, as the contract
 * says; the search and the list below keep the house look.
 */
export default async function WhoIndex({ searchParams }: Props) {
  const find = (await searchParams).find?.trim().slice(0, 120) ?? '';
  const language: OutputLanguage = await uiLocale();
  const copy = whoCopy(language).index;
  let items: ProfileListItem[] = [];
  const [session, wire] = await Promise.all([
    getSession().catch(() => null),
    loadWire().catch(() => ({ items: [], failed: [] })),
  ]);
  const signedIn = !!session?.user;
  if (process.env.DATABASE_URL) {
    // Simulations written before profiles existed are tied to theirs here, once.
    await backfillSimulations(db).catch(() => 0);
    items = await listProfiles(db);
  }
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
      <FindProfile signedIn={signedIn} initial={find} language={language} />
      <DebateLauncher headlines={headlines} language={language} />
      <section className={styles.section} aria-labelledby="pages-title">
        <h2 id="pages-title">{copy.pagesTitle}</h2>
        <p className={styles.note}>{copy.pagesIntro}</p>
        {items.length === 0 ? (
          <p>{copy.none}</p>
        ) : (
          <div className={styles.groups}>
            {KINDS.map((kind) => (
              <Group
                key={kind}
                title={copy.groups[kind]}
                items={items.filter((item) => item.kind === kind)}
                copy={copy}
              />
            ))}
          </div>
        )}
        <p>
          <Link href={`${ROUTES.who}/new`}>{copy.own} →</Link>
        </p>
      </section>
    </main>
  );
}
