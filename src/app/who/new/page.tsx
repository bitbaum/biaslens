import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { and, eq } from 'drizzle-orm';

import { getSession } from '@/lib/auth';
import { BRAND } from '@/lib/config/brand';
import { ROUTES } from '@/lib/config/routes';
import { db } from '@/lib/db/client';
import { profiles } from '@/lib/db/schema';

import { CreateProfile } from './CreateProfile';
import styles from '../who.module.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Create your profile',
  description: `Your own page on ${BRAND.name}: what you write, the positions you hold, and the answers you give.`,
  robots: { index: false },
};

/**
 * An account makes its own profile: no Wikidata needed, held by the account
 * at once. One per account; an account that has one goes to it.
 */
type Props = { searchParams: Promise<{ welcome?: string }> };

export default async function NewProfile({ searchParams }: Props) {
  // Just signed up: the profile is offered, never required.
  const welcome = (await searchParams).welcome === '1';
  const user = (await getSession().catch(() => null))?.user ?? null;
  if (user && process.env.DATABASE_URL) {
    const [mine] = await db
      .select({ qid: profiles.qid })
      .from(profiles)
      .where(and(eq(profiles.createdBy, user.id), eq(profiles.origin, 'self')))
      .limit(1);
    if (mine) redirect(`${ROUTES.who}/${mine.qid}`);
  }
  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <p className={styles.kicker}>
        <Link href={ROUTES.who}>Who is speaking</Link> · Your profile
      </p>
      <h1>{welcome ? 'Welcome. Make your own profile?' : 'Create your profile'}</h1>
      <p className={styles.dek}>
        A page of your own, like the public figures here have: what you write, the positions you
        hold in your own words, and your answers to articles. You hold it from the start.
      </p>
      {welcome && (
        <p>
          Not now? <Link href="/desk">Go to your desk</Link>. You can make it any time from Who is
          speaking.
        </p>
      )}
      {user ? (
        <CreateProfile defaultName={user.name ?? ''} />
      ) : (
        <p>
          <Link href={`/sign-in?next=${encodeURIComponent(`${ROUTES.who}/new`)}`}>Sign in</Link> to
          create your profile. It belongs to your account, and deleting the account deletes it.
        </p>
      )}
    </main>
  );
}
