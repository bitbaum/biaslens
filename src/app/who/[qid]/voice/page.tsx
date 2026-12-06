import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { getSession } from '@/lib/auth';
import { isVerifiedOwner } from '@/lib/claims/store';
import { statedPositions, voiceItems } from '@/lib/claims/voice';
import { ROUTES } from '@/lib/config/routes';
import { voiceCopy } from '@/lib/config/voice-copy';
import { uiLocale } from '@/lib/i18n/ui-locale';
import { voiceLabel } from '@/lib/voices/label';
import { db } from '@/lib/db/client';
import { getProfile, PROFILE_ID } from '@/lib/entities/store';
import { zurichTime } from '@/lib/format-time';

import styles from '../../who.module.css';
import { AutoPublish } from './AutoPublish';
import { Positions } from './Positions';
import { StatePosition } from './StatePosition';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'My voice', robots: { index: false } };

type Props = { params: Promise<{ qid: string }> };

/** The holder's page: every text in their voice, and what they stated. Theirs alone. */
export default async function VoicePage({ params }: Props) {
  const { qid } = await params;
  const profile =
    process.env.DATABASE_URL && PROFILE_ID.test(qid) ? await getProfile(db, qid) : null;
  if (!profile) notFound();
  const here = `${ROUTES.who}/${qid}/voice`;
  const user = (await getSession().catch(() => null))?.user ?? null;
  if (!user) redirect('/sign-in?next=' + encodeURIComponent(here));
  // Not the holder: the way to become one.
  if (!(await isVerifiedOwner(db, qid, user.id))) redirect(`${ROUTES.who}/${qid}/claim`);
  const language = await uiLocale();
  const copy = voiceCopy(language).page;
  const [items, stated] = await Promise.all([voiceItems(db, qid), statedPositions(db, qid)]);

  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <p className={styles.kicker}>
        <Link href={`${ROUTES.who}/${qid}`}>{profile.label}</Link> · {copy.kicker}
      </p>
      <h1>{copy.title(profile.label)}</h1>
      <p className={styles.dek}>{copy.intro(profile.label)}</p>

      {profile.origin === 'self' && (
        <section className={styles.section}>
          <h2>{copy.ownTitle}</h2>
          <p className={styles.note}>{copy.ownNote(voiceLabel(profile.label, language))}</p>
          <AutoPublish qid={qid} initial={profile.autoPublish} />
        </section>
      )}

      <section className={styles.section}>
        <h2>{copy.texts}</h2>
        {items.length ? (
          <ul className={styles.list}>
            {items.map((item) => (
              <li key={item.id} className={styles.item}>
                <span className={item.state === 'open' ? styles.tag : styles.tagDone}>
                  {item.held ? copy.draftOnly : copy.states[item.state]}
                </span>
                <Link href={`${ROUTES.who}/${qid}/as/${item.id}`}>
                  {item.title || copy.untitled}
                </Link>
                <p className={styles.meta}>
                  {copy.answering(item.reportTitle)} · {zurichTime(item.createdAt.toISOString())}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.meta}>{copy.none(profile.label)}</p>
        )}
      </section>

      <section className={styles.section}>
        <h2>{copy.positions}</h2>
        <p className={styles.note}>{copy.positionsIntro(profile.label)}</p>
        <Positions
          qid={qid}
          positions={stated.map((position) => ({
            id: position.id,
            text: position.text,
            passage: position.passage,
            rewriteId: position.rewriteId,
            createdAt: position.createdAt.toISOString(),
          }))}
        />
        <StatePosition qid={qid} />
      </section>
    </main>
  );
}
