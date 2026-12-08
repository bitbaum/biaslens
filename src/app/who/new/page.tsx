import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { and, eq } from 'drizzle-orm';

import { getSession } from '@/lib/auth';
import { ROUTES } from '@/lib/config/routes';
import { whoCopy } from '@/lib/config/who-copy';
import { db } from '@/lib/db/client';
import { profiles } from '@/lib/db/schema';
import { uiLocale } from '@/lib/i18n/ui-locale';

import { CreateProfile } from './CreateProfile';
import styles from '../who.module.css';

export const dynamic = 'force-dynamic';
export async function generateMetadata(): Promise<Metadata> {
  const copy = whoCopy(await uiLocale()).new;
  return { title: copy.metaTitle, description: copy.metaDescription, robots: { index: false } };
}

/**
 * An account makes its own profile: no Wikidata needed, held by the account
 * at once. One per account; an account that has one goes to it.
 */
type Props = { searchParams: Promise<{ welcome?: string }> };

export default async function NewProfile({ searchParams }: Props) {
  // Just signed up: the profile is offered, never required.
  const welcome = (await searchParams).welcome === '1';
  const language = await uiLocale();
  const all = whoCopy(language);
  const copy = all.new;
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
        <Link href={ROUTES.who}>{all.index.eyebrow}</Link> · {copy.kicker}
      </p>
      <h1>{welcome ? copy.welcomeTitle : copy.title}</h1>
      <p className={styles.dek}>{copy.dek}</p>
      {welcome && (
        <p>
          {copy.notNow} <Link href="/desk">{copy.toDesk}</Link>. {copy.anyTime}
        </p>
      )}
      {user ? (
        <CreateProfile defaultName={user.name ?? ''} language={language} />
      ) : (
        <>
          <p>
            <Link href={`/sign-in?next=${encodeURIComponent(`${ROUTES.who}/new`)}`}>
              {copy.signIn}
            </Link>
          </p>
          <p className={styles.note}>{copy.signInWhy}</p>
        </>
      )}
    </main>
  );
}
