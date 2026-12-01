import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { getSession } from '@/lib/auth';
import { claimAddresses, isDeceased, type ClaimAddress } from '@/lib/claims/proof';
import { claimOf, verifiedClaim } from '@/lib/claims/store';
import { claimCopy } from '@/lib/config/claim-copy';
import { PROJECT_LINKS, ROUTES } from '@/lib/config/routes';
import { db } from '@/lib/db/client';
import { getProfile, PROFILE_ID, QID } from '@/lib/entities/store';
import { getEntities } from '@/lib/entities/wikidata';

import styles from '../../who.module.css';
import { ClaimFlow } from './ClaimFlow';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ qid: string }> };

export const metadata: Metadata = { title: 'Claim a profile', robots: { index: false } };

export default async function ClaimPage({ params }: Props) {
  const { qid } = await params;
  // A profile that did not start on Wikidata has no address there to prove a claim with.
  if (PROFILE_ID.test(qid) && !QID.test(qid)) redirect(`/who/${qid}`);
  const profile = process.env.DATABASE_URL && QID.test(qid) ? await getProfile(db, qid) : null;
  if (!profile) notFound();
  const copy = claimCopy('en');
  const here = `${ROUTES.who}/${qid}/claim`;
  const user = (await getSession().catch(() => null))?.user ?? null;
  const [holder, mine] = await Promise.all([
    verifiedClaim(db, qid),
    user ? claimOf(db, qid, user.id) : null,
  ]);
  const taken = !!holder && holder.accountId !== user?.id;

  // The addresses as the public record gives them now, not a cached copy.
  let addresses: ClaimAddress[] | null = null;
  let deceased = false;
  if (user && !taken && mine?.state !== 'verified') {
    try {
      const [entity] = await getEntities([qid], 'en');
      addresses = entity ? claimAddresses(entity) : null;
      deceased = !!entity && isDeceased(entity);
    } catch {
      addresses = null;
    }
  }

  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <p className={styles.kicker}>
        <Link href={`${ROUTES.who}/${qid}`}>{profile.label}</Link> · Claim
      </p>
      <h1>{copy.title(profile.label)}</h1>
      {!mine && !taken && !deceased && <p className={styles.dek}>{copy.what(profile.label)}</p>}

      <section className={styles.section}>
        {taken ? (
          <>
            <p>{copy.taken(profile.label)}</p>
            <p className={styles.meta}>
              <a
                href={
                  PROJECT_LINKS.challenge +
                  '&title=' +
                  encodeURIComponent(`Claim on profile: ${profile.label} (${qid})`)
                }
                target="_blank"
                rel="noreferrer"
              >
                {copy.takenWrong}
              </a>
            </p>
            <Link className="bb-button bb-button--secondary" href={`${ROUTES.who}/${qid}`}>
              {copy.toProfile}
            </Link>
          </>
        ) : deceased && !mine ? (
          <>
            <p>{copy.deceased(profile.label)}</p>
            <Link className="bb-button bb-button--secondary" href={`${ROUTES.who}/${qid}`}>
              {copy.toProfile}
            </Link>
          </>
        ) : !user ? (
          <>
            <p className={styles.note}>{copy.how}</p>
            <Link
              className="bb-button bb-button--primary"
              href={'/sign-in?next=' + encodeURIComponent(here)}
            >
              {copy.signIn}
            </Link>
          </>
        ) : (
          <ClaimFlow
            qid={qid}
            name={profile.label}
            addresses={addresses}
            initial={
              mine && {
                id: mine.id,
                state: mine.state,
                method: mine.method,
                address: mine.address,
                addressSource: mine.addressSource,
                code: mine.code,
                checkNote: mine.checkNote,
                proofUrl: mine.proofUrl,
              }
            }
          />
        )}
      </section>
    </main>
  );
}
