import type { Metadata } from 'next';
import Link from 'next/link';

import { getSession } from '@/lib/auth';
import { ROUTES } from '@/lib/config/routes';
import { db } from '@/lib/db/client';
import { backfillSimulations, listProfiles, type ProfileListItem } from '@/lib/entities/store';

import { FindProfile } from './FindProfile';
import styles from './who.module.css';
import { BRAND } from '@/lib/config/brand';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Who is speaking',
  description: `The authors, outlets and public voices ${BRAND.name} has met: their public record, their own work, and what was written here about or as them.`,
};

function holds(item: ProfileListItem): string {
  const parts = [
    item.readings ? `${item.readings} reading${item.readings === 1 ? '' : 's'}` : '',
    item.simulations ? `${item.simulations} AI simulation${item.simulations === 1 ? '' : 's'}` : '',
  ].filter(Boolean);
  return parts.join(' · ');
}

function Group({ title, items }: { title: string; items: ProfileListItem[] }) {
  if (!items.length) return null;
  return (
    <section className={styles.section}>
      <h2>{title}</h2>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.qid} className={styles.item}>
            <Link href={`${ROUTES.who}/${item.qid}`}>{item.label}</Link>
            {item.description && <p className={styles.meta}>{item.description}</p>}
            {holds(item) && <p className={styles.meta}>{holds(item)}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

type Props = { searchParams: Promise<{ find?: string }> };

export default async function WhoIndex({ searchParams }: Props) {
  const find = (await searchParams).find?.trim().slice(0, 120) ?? '';
  let items: ProfileListItem[] = [];
  const signedIn = !!(await getSession().catch(() => null))?.user;
  if (process.env.DATABASE_URL) {
    // Simulations written before profiles existed are tied to theirs here, once.
    await backfillSimulations(db).catch(() => 0);
    items = await listProfiles(db);
  }
  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <p className={styles.kicker}>Who is speaking</p>
      <h1>Profiles</h1>
      <p className={styles.dek}>
        Everyone {BRAND.name} has met gets a page: the author and outlet of each article examined
        here, each public figure a reader asked it to simulate, and anyone on the public record a
        reader looks up. A page shows their public record, their own work, and, kept apart and
        labelled, what AI wrote in their voice.
      </p>
      <FindProfile signedIn={signedIn} initial={find} />
      <p>
        <Link className="bb-button bb-button--secondary" href={`${ROUTES.who}/new`}>
          Create your own profile
        </Link>
      </p>
      {items.length === 0 ? (
        <section className={styles.section}>
          <p>No profiles yet. Examine an article and its author and outlet appear here.</p>
          <Link className="bb-button bb-button--secondary" href={ROUTES.analyze}>
            Examine an article
          </Link>
        </section>
      ) : (
        <div className={styles.groups}>
          <Group title="People" items={items.filter((item) => item.kind === 'person')} />
          <Group title="Outlets" items={items.filter((item) => item.kind === 'outlet')} />
          <Group
            title="Organisations"
            items={items.filter((item) => item.kind === 'organisation')}
          />
          <Group title="Countries" items={items.filter((item) => item.kind === 'country')} />
        </div>
      )}
    </main>
  );
}
