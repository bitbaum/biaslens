import type { Metadata } from 'next';
import Link from 'next/link';

import { VoiceName } from '@/app/_components/voices/VoiceName';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';

import { CommonsImage } from '@/app/_components/profile/CommonsImage';
import { ShareBar } from '@/app/_components/share/ShareBar';
import { getSession } from '@/lib/auth';
import { claimOf, verifiedClaim } from '@/lib/claims/store';
import { claimCopy } from '@/lib/config/claim-copy';
import { profileCopy } from '@/lib/config/profile-copy';
import { PROJECT_LINKS, ROUTES } from '@/lib/config/routes';
import { db } from '@/lib/db/client';
import { inArray } from 'drizzle-orm';

import { profiles } from '@/lib/db/schema';
import { FollowButton } from '@/app/_components/follow/FollowButton';
import { loadFreshProfile } from '@/lib/entities/attach';
import { aliasOf } from '@/lib/entities/own';
import { listArticlesByAuthor } from '@/lib/writing/store';
import { isFollowing } from '@/lib/follows/store';
import type { ProfileKind } from '@/lib/entities/profile';
import { PROFILE_ID, profileMaterial } from '@/lib/entities/store';
import type { Work } from '@/lib/entities/works';
import { zurichTime } from '@/lib/format-time';

import styles from '../who.module.css';
import { BRAND } from '@/lib/config/brand';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ qid: string }> };

const load = cache(async (qid: string) =>
  process.env.DATABASE_URL && PROFILE_ID.test(qid) ? loadFreshProfile(db, qid) : null,
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const profile = await load((await params).qid);
  if (!profile) return { title: 'Profile not found' };
  return {
    title: profile.label,
    description: `${profile.label}${profile.description ? ', ' + profile.description : ''}: public record, own work, and what ${BRAND.name} holds.`,
    // People are named here next to AI text in their voice; kept out of search until reviewed.
    robots: { index: false },
    openGraph: { title: profile.label, type: 'profile' },
    twitter: { card: 'summary_large_image' },
  };
}

/** Facts whose values are people, outlets, organisations or countries: those link. */
const LINKED = new Set([
  'P108',
  'P102',
  'P463',
  'P27',
  'P127',
  'P123',
  'P5769',
  'P17',
  'P112',
  'P169',
  'P488',
  'P35',
  'P6',
]);

const KIND_LABEL: Record<ProfileKind, string> = {
  person: 'Person',
  outlet: 'Outlet',
  organisation: 'Organisation',
  country: 'Country',
};

const KIND: Record<Work['kind'], string> = {
  book: 'Book',
  lecture: 'Lecture',
  article: 'Article',
  video: 'Video',
  audio: 'Audio',
  work: 'Work',
};

function WorkList({ works }: { works: Work[] }) {
  return (
    <ul className={styles.list}>
      {works.map((work) => (
        <li key={work.url + work.title} className={styles.item}>
          <a href={work.url} target="_blank" rel="noreferrer">
            {work.title}
          </a>
          <p className={styles.meta}>
            {[KIND[work.kind], work.year, work.by ? 'published by ' + work.by : null]
              .filter(Boolean)
              .join(' · ')}{' '}
            ·{' '}
            <a href={work.source.url} target="_blank" rel="noreferrer">
              source: {work.source.name}
            </a>
          </p>
        </li>
      ))}
    </ul>
  );
}

export default async function ProfilePage({ params }: Props) {
  const { qid } = await params;
  const profile = await load(qid);
  if (!profile) {
    // A profile merged into another (a local one that found its Wikidata item) leads there.
    const moved = process.env.DATABASE_URL ? await aliasOf(db, qid).catch(() => null) : null;
    if (moved) redirect(`${ROUTES.who}/${moved}`);
    notFound();
  }
  const { readings, simulations, answers } = await profileMaterial(db, qid);
  const self = profile.origin === 'self';
  const started = profile.origin === 'reader';
  // What a profile made by its holder has written here.
  const written =
    self && profile.createdBy
      ? (await listArticlesByAuthor(db, profile.createdBy).catch(() => [])).filter(
          (article) => article.status === 'published',
        )
      : [];
  const copy = profileCopy('en');
  const claims = claimCopy('en');
  const user = (await getSession().catch(() => null))?.user ?? null;
  const following = user ? await isFollowing(db, user.id, qid).catch(() => false) : false;
  const [holder, mine] = await Promise.all([
    verifiedClaim(db, qid),
    user ? claimOf(db, qid, user.id) : null,
  ]);
  const claimHref = `${ROUTES.who}/${profile.qid}/claim`;
  const { record, works } = profile;
  // Names in the record that can have a profile link to it, or to a search for it.
  const linkedQids = (record?.facts ?? [])
    .filter((fact) => LINKED.has(fact.property))
    .flatMap((fact) => fact.values.map((value) => value.qid))
    .filter((id): id is string => !!id);
  const withPage = new Set(
    linkedQids.length
      ? (
          await db
            .select({ qid: profiles.qid })
            .from(profiles)
            .where(inArray(profiles.qid, linkedQids))
            .catch(() => [])
        ).map((row) => row.qid)
      : [],
  );
  const person = profile.kind === 'person';
  // People and outlets write and are simulated; organisations and countries are written about.
  const speaks = (person || profile.kind === 'outlet') && profile.origin === 'wikidata';
  const country = profile.kind === 'country';
  const report =
    PROJECT_LINKS.challenge +
    '&title=' +
    encodeURIComponent(`Profile: ${profile.label} (${profile.qid})`);

  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <p className={styles.kicker}>
        <Link href={ROUTES.who}>Who is speaking</Link> · {KIND_LABEL[profile.kind]}
      </p>
      {record?.image && (
        <CommonsImage
          src={record.image.src}
          alt={
            person
              ? `Portrait of ${profile.label}`
              : country
                ? `Flag of ${profile.label}`
                : `Logo of ${profile.label}`
          }
          width={240}
          eager
          credit={{ page: record.image.page, className: styles.portrait }}
        />
      )}
      <h1>{profile.label}</h1>
      {profile.description && <p className={styles.dek}>{profile.description}</p>}
      {started && (
        <p className={styles.simulation}>
          Started by a reader from the sources below. Not verified, and not written or approved by{' '}
          {profile.label}. It says only what those sources were read to say.
        </p>
      )}
      <ShareBar
        path={`${ROUTES.who}/${profile.qid}`}
        imagePath={`${ROUTES.who}/${profile.qid}/opengraph-image`}
        title={profile.label}
        text={
          speaks
            ? `${profile.label} on ${BRAND.name}: public record, own work with sources, and AI text in ${person ? 'their' : 'its'} voice kept apart.`
            : `${profile.label} on ${BRAND.name}: the public record, each fact with its source.`
        }
        language="en"
      />
      <FollowButton qid={profile.qid} name={profile.label} signedIn={!!user} initial={following} />

      {/* Who holds the profile. Written by code from the stored proof, never by a model. */}
      {!country && (
        <p className={styles.claim}>
          {holder ? (
            <>
              <span className={styles.held}>
                {holder.method === 'account' || !holder.address
                  ? `Made by ${profile.label}’s own account for itself, ${zurichTime(holder.verifiedAt.toISOString())}. The name is theirs to choose: ${BRAND.name} has not checked who is behind it.`
                  : claims.publicVerified(
                      profile.label,
                      holder.address,
                      zurichTime(holder.verifiedAt.toISOString()),
                    )}
              </span>{' '}
              {holder.proofUrl && (
                <a href={holder.proofUrl} target="_blank" rel="noreferrer">
                  ({claims.publicProof})
                </a>
              )}{' '}
              {holder.accountId === user?.id && (
                <Link href={`${ROUTES.who}/${profile.qid}/voice`}>{claims.publicYours}</Link>
              )}
            </>
          ) : mine ? (
            <Link href={claimHref}>{claims.publicPending}</Link>
          ) : started ? (
            <>
              Is this you? Write to <a href={`mailto:${BRAND.contact}`}>{BRAND.contact}</a> to hold
              this profile or to have it removed. A request to remove it is followed without
              argument.
            </>
          ) : (
            <>
              {claims.publicUnclaimed(profile.label)}{' '}
              <Link href={claimHref}>{claims.claimLink}</Link>
            </>
          )}
        </p>
      )}

      {profile.origin !== 'wikidata' && (
        <section className={styles.section}>
          <h2>{self ? 'Their links' : 'Sources'}</h2>
          <p className={styles.note}>
            {self
              ? `Links ${profile.label} gave for themselves. ${BRAND.name} has not checked them.`
              : `Each was opened when the profile was started and names ${profile.label} in full.`}
          </p>
          {profile.sources.length ? (
            <ul className={styles.list}>
              {profile.sources.map((source) => (
                <li key={source.url} className={styles.item}>
                  <a href={source.url} target="_blank" rel="noopener noreferrer">
                    {source.title || source.url}
                  </a>
                  {source.readAt && <p className={styles.meta}>Read {zurichTime(source.readAt)}</p>}
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.meta}>No links given yet.</p>
          )}
        </section>
      )}
      {self && (
        <section className={styles.section}>
          <h2>Written here</h2>
          {written.length ? (
            <ul className={styles.list}>
              {written.map((article) => (
                <li key={article.id} className={styles.item}>
                  <Link href={`/articles/${article.id}`}>{article.title}</Link>
                  {article.publishedAt && (
                    <p className={styles.meta}>{zurichTime(article.publishedAt.toISOString())}</p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.meta}>Nothing published here yet.</p>
          )}
        </section>
      )}
      {profile.origin === 'wikidata' && (
        <>
          <section className={styles.section}>
            <h2>Public record</h2>
            <p className={styles.note}>{copy.intro}</p>
            {record ? (
              <>
                <dl className={styles.facts}>
                  {record.facts.map((fact) => (
                    <div key={fact.property}>
                      <dt>{copy.properties[fact.property]}</dt>
                      <dd>
                        {fact.values.map((value, index) => (
                          <span key={value.qid ?? value.label}>
                            {index > 0 ? ', ' : ''}
                            {value.qid && LINKED.has(fact.property) ? (
                              <Link
                                href={
                                  withPage.has(value.qid)
                                    ? `${ROUTES.who}/${value.qid}`
                                    : `${ROUTES.who}?find=${encodeURIComponent(value.label)}`
                                }
                              >
                                {value.label}
                              </Link>
                            ) : (
                              value.label
                            )}
                          </span>
                        ))}{' '}
                        <a href={fact.source} target="_blank" rel="noreferrer">
                          ({copy.source})
                        </a>
                      </dd>
                    </div>
                  ))}
                  {record.ownershipChain.length > 0 && (
                    <div>
                      <dt>{copy.ownedVia}</dt>
                      <dd>{record.ownershipChain.map((owner) => owner.label).join(' → ')}</dd>
                    </div>
                  )}
                </dl>
                {record.wikipedia?.extract && (
                  <blockquote className={styles.wikipedia}>
                    <p>{record.wikipedia.extract}</p>
                    <a href={record.wikipedia.url} target="_blank" rel="noreferrer">
                      {copy.fromWikipedia}
                    </a>
                  </blockquote>
                )}
                <a href={record.wikidataUrl} target="_blank" rel="noreferrer">
                  {copy.wikidata} →
                </a>
              </>
            ) : (
              <p>{copy.failed}</p>
            )}
          </section>

          {answers.length > 0 && (
            <section className={styles.section}>
              <h2>Answers {profile.label} wrote here</h2>
              <p className={styles.note}>
                Written by {profile.label} on {BRAND.name}, from the account that holds this profile
                with proof. Not written by AI.
              </p>
              <ul className={styles.list}>
                {answers.map((answer) => (
                  <li key={answer.rewriteId} className={styles.item}>
                    <Link href={`${ROUTES.who}/${profile.qid}/as/${answer.rewriteId}`}>
                      {answer.title || 'Untitled'}
                    </Link>
                    <p className={styles.meta}>
                      Answering «{answer.about.title}» ·{' '}
                      {zurichTime(answer.createdAt.toISOString())}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {!country && profile.origin === 'wikidata' && (
        <section className={styles.section}>
          <h2>{person ? 'In their own words' : 'What it publishes'}</h2>
          <p className={styles.note}>
            Works that a public catalogue lists under {person ? 'their' : 'its'} name, each with the
            record that says so. No catalogue is complete: interviews, columns and podcasts that no
            open catalogue attributes to {person ? 'them' : 'it'} are not here yet.
          </p>
          {works?.written.length ? (
            <WorkList works={works.written} />
          ) : (
            <p className={styles.meta}>
              {works
                ? 'No open catalogue lists a work under this name yet.'
                : 'The catalogues could not be reached right now.'}
            </p>
          )}
          {works && works.channels.length > 0 && (
            <>
              <p className={styles.note}>
                Where {person ? 'they publish and are recorded' : 'it publishes'}, from{' '}
                {person ? 'their' : 'its'} Wikidata record:
              </p>
              <ul className={styles.channels}>
                {works.channels.map((channel) => (
                  <li key={channel.url}>
                    <a href={channel.url} target="_blank" rel="noreferrer">
                      {channel.name}
                    </a>{' '}
                    <a
                      className={styles.meta}
                      href={channel.source}
                      target="_blank"
                      rel="noreferrer"
                    >
                      ({copy.source})
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
          {works && works.failed.length > 0 && (
            <p className={styles.meta}>Not reached this time: {works.failed.join(', ')}.</p>
          )}
        </section>
      )}

      {works && works.recordings.length > 0 && (
        <section className={styles.section}>
          <h2>Talks and interviews, found by title</h2>
          <p className={styles.note}>
            Videos and audio on the Internet Archive whose title names {profile.label} as the
            speaker. Found by title and not checked by a person; each publisher speaks for itself.
          </p>
          <WorkList works={works.recordings} />
        </section>
      )}

      {speaks && (
        <section className={styles.section}>
          <h2>
            {person ? 'Articles by them, examined here' : 'Articles it published, examined here'}
          </h2>
          {readings.length ? (
            <ul className={styles.list}>
              {readings.map((reading) => (
                <li key={reading.relation + reading.reportId} className={styles.item}>
                  <Link href={`/r/${reading.reportId}`}>{reading.title}</Link>
                  <p className={styles.meta}>
                    {BRAND.name} reading · {zurichTime(reading.createdAt.toISOString())}
                    {reading.url && (
                      <>
                        {' · '}
                        <a href={reading.url} target="_blank" rel="noreferrer">
                          original
                        </a>
                      </>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.meta}>
              None yet. Examine one of {person ? 'their' : 'its'} articles from its link and it
              appears here.
            </p>
          )}
          <Link className="bb-button bb-button--secondary" href={ROUTES.analyze}>
            Examine an article
          </Link>
        </section>
      )}

      {speaks && (
        <section className={styles.section}>
          <h2>
            <VoiceName name={profile.label} language="en" />
          </h2>
          {simulations.length > 0 && (
            <p className={styles.simulation}>
              Simulations · written by AI, not by {profile.label}. Each was asked for or brought by
              a reader, named on it, who wanted to see how {profile.label} might answer or tell a
              story.
            </p>
          )}
          {simulations.length ? (
            <ul className={styles.list}>
              {simulations.map((simulation) => (
                <li key={simulation.rewriteId} className={styles.item}>
                  <span className={simulation.approved ? styles.tagDone : styles.tag}>
                    {simulation.approved
                      ? `AI simulation · approved by ${profile.label}`
                      : 'AI simulation'}
                  </span>
                  <Link href={`${ROUTES.who}/${profile.qid}/as/${simulation.rewriteId}`}>
                    {simulation.title || 'Untitled'}
                  </Link>
                  <p className={styles.meta}>
                    {simulation.form === 'response' ? 'A response to' : 'A retelling of'} «
                    {simulation.about.title}» ·{' '}
                    {simulation.supplied ? 'brought by' : 'asked for by'}{' '}
                    {simulation.authorName ?? 'a reader who was not signed in'} ·{' '}
                    {zurichTime(simulation.createdAt.toISOString())}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.meta}>
              None yet. Examine an article, then ask in its rewrite studio how {profile.label} would
              answer it; the labelled text is kept here, apart from {person ? 'their' : 'its'} own
              work.
            </p>
          )}
        </section>
      )}

      <p className={styles.meta}>
        <a href={report} target="_blank" rel="noreferrer">
          {copy.wrong}
        </a>
        {profile.fetchedAt &&
          ` · Public sources read ${zurichTime(profile.fetchedAt.toISOString())}`}
      </p>
    </main>
  );
}
