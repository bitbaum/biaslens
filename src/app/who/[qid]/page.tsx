import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { inArray } from 'drizzle-orm';

import { FollowButton } from '@/app/_components/follow/FollowButton';
import { CommonsImage } from '@/app/_components/profile/CommonsImage';
import { ShareBar } from '@/app/_components/share/ShareBar';
import { VoiceName } from '@/app/_components/voices/VoiceName';
import { getSession } from '@/lib/auth';
import { claimOf, verifiedClaim } from '@/lib/claims/store';
import { citedPositions } from '@/lib/claims/voice';
import { BRAND } from '@/lib/config/brand';
import { claimCopy } from '@/lib/config/claim-copy';
import { OUTPUT_LANGUAGES } from '@/lib/config/languages';
import { profileCopy } from '@/lib/config/profile-copy';
import { PROJECT_LINKS, ROUTES } from '@/lib/config/routes';
import { whoCopy, type WhoCopy } from '@/lib/config/who-copy';
import { db } from '@/lib/db/client';
import { profiles } from '@/lib/db/schema';
import { techniqueName } from '@/lib/domain/techniques';
import { loadFreshProfile } from '@/lib/entities/attach';
import { aliasOf } from '@/lib/entities/own';
import { PROFILE_ID, profileMaterial, profileTrackRecord } from '@/lib/entities/store';
import type { Work } from '@/lib/entities/works';
import { isFollowing } from '@/lib/follows/store';
import { zurichTime } from '@/lib/format-time';
import { uiLocale } from '@/lib/i18n/ui-locale';
import { listArticlesByAuthor } from '@/lib/writing/store';

import styles from '../who.module.css';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ qid: string }> };

const load = cache(async (qid: string) =>
  process.env.DATABASE_URL && PROFILE_ID.test(qid) ? loadFreshProfile(db, qid) : null,
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [profile, language] = await Promise.all([load((await params).qid), uiLocale()]);
  const detail = whoCopy(language).detail;
  if (!profile) return { title: detail.notFound };
  return {
    title: profile.label,
    description: detail.metaDescription(profile.label, profile.description),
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

function WorkList({ works, detail }: { works: Work[]; detail: WhoCopy['detail'] }) {
  return (
    <ul className={styles.list}>
      {works.map((work) => (
        <li key={work.url + work.title} className={styles.item}>
          <a href={work.url} target="_blank" rel="noreferrer">
            {work.title}
          </a>
          <p className={styles.meta}>
            {[detail.workKind[work.kind], work.year, work.by ? detail.publishedBy(work.by) : null]
              .filter(Boolean)
              .join(' · ')}{' '}
            ·{' '}
            <a href={work.source.url} target="_blank" rel="noreferrer">
              {detail.workSource(work.source.name)}
            </a>
          </p>
        </li>
      ))}
    </ul>
  );
}

export default async function ProfilePage({ params }: Props) {
  const { qid } = await params;
  const [profile, language] = await Promise.all([load(qid), uiLocale()]);
  if (!profile) {
    // A profile merged into another (a local one that found its Wikidata item) leads there.
    const moved = process.env.DATABASE_URL ? await aliasOf(db, qid).catch(() => null) : null;
    if (moved) redirect(`${ROUTES.who}/${moved}`);
    notFound();
  }
  const [{ readings, simulations, answers }, trackRecord, cited] = await Promise.all([
    profileMaterial(db, qid),
    profileTrackRecord(db, qid).catch(() => null),
    citedPositions(db, qid).catch(() => []),
  ]);
  const self = profile.origin === 'self';
  const started = profile.origin === 'reader';
  // What a profile made by its holder has written here.
  const written =
    self && profile.createdBy
      ? (await listArticlesByAuthor(db, profile.createdBy).catch(() => [])).filter(
          (article) => article.status === 'published',
        )
      : [];
  const who = whoCopy(language);
  const detail = who.detail;
  const copy = profileCopy(language);
  const claims = claimCopy(language);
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
    <main
      id="main-content"
      className={`bb-frame ${styles.page}`}
      lang={OUTPUT_LANGUAGES[language].html}
    >
      <p className={styles.kicker}>
        <Link href={ROUTES.who}>{detail.kicker}</Link> · {who.kind[profile.kind]}
      </p>
      {record?.image && (
        <CommonsImage
          src={record.image.src}
          alt={
            person
              ? detail.portraitAlt(profile.label)
              : country
                ? detail.flagAlt(profile.label)
                : detail.logoAlt(profile.label)
          }
          width={240}
          eager
          credit={{ page: record.image.page, className: styles.portrait }}
        />
      )}
      <h1>{profile.label}</h1>
      {profile.description && <p className={styles.dek}>{profile.description}</p>}
      {started && <p className={styles.simulation}>{detail.startedNotice(profile.label)}</p>}
      <ShareBar
        path={`${ROUTES.who}/${profile.qid}`}
        imagePath={`${ROUTES.who}/${profile.qid}/opengraph-image`}
        title={profile.label}
        text={
          speaks
            ? person
              ? detail.sharePerson(profile.label)
              : detail.shareOutlet(profile.label)
            : detail.shareRecord(profile.label)
        }
        language={language}
      />
      <FollowButton qid={profile.qid} name={profile.label} signedIn={!!user} initial={following} />

      {/* Who holds the profile. Written by code from the stored proof, never by a model. */}
      {!country && (
        <p className={styles.claim}>
          {holder ? (
            <>
              <span className={styles.held}>
                {holder.method === 'account' || !holder.address
                  ? detail.selfClaim(profile.label, zurichTime(holder.verifiedAt.toISOString()))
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
              {detail.startedContact(BRAND.contact)} (
              <a href={`mailto:${BRAND.contact}`}>{BRAND.contact}</a>)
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
          <h2>{self ? detail.theirLinks : detail.sourcesTitle}</h2>
          <p className={styles.note}>
            {self ? detail.selfLinksIntro(profile.label) : detail.readerSourcesIntro(profile.label)}
          </p>
          {profile.sources.length ? (
            <ul className={styles.list}>
              {profile.sources.map((source) => (
                <li key={source.url} className={styles.item}>
                  <a href={source.url} target="_blank" rel="noopener noreferrer">
                    {source.title || source.url}
                  </a>
                  {source.readAt && (
                    <p className={styles.meta}>{detail.readAt(zurichTime(source.readAt))}</p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.meta}>{detail.noLinks}</p>
          )}
        </section>
      )}
      {self && (
        <section className={styles.section}>
          <h2>{detail.writtenHereTitle}</h2>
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
            <p className={styles.meta}>{detail.nothingPublished}</p>
          )}
        </section>
      )}
      {profile.origin === 'wikidata' && (
        <>
          <section className={styles.section}>
            <h2>{detail.publicRecordTitle}</h2>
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
              <h2>{detail.answersTitle(profile.label)}</h2>
              <p className={styles.note}>{detail.answersIntro(profile.label)}</p>
              <ul className={styles.list}>
                {answers.map((answer) => (
                  <li key={answer.rewriteId} className={styles.item}>
                    <Link href={`${ROUTES.who}/${profile.qid}/as/${answer.rewriteId}`}>
                      {answer.title || detail.untitled}
                    </Link>
                    <p className={styles.meta}>
                      {detail.answeringPrefix(answer.about.title)} ·{' '}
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
          <h2>{person ? detail.wordsTitlePerson : detail.wordsTitleOutlet}</h2>
          <p className={styles.note}>
            {person ? detail.wordsIntroPerson : detail.wordsIntroOutlet}
          </p>
          {works?.written.length ? (
            <WorkList works={works.written} detail={detail} />
          ) : (
            <p className={styles.meta}>{works ? detail.noWorks : detail.cataloguesDown}</p>
          )}
          {works && works.channels.length > 0 && (
            <>
              <p className={styles.note}>
                {person ? detail.channelsPerson : detail.channelsOutlet}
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
            <p className={styles.meta}>{detail.notReached(works.failed.join(', '))}</p>
          )}
        </section>
      )}

      {works && works.recordings.length > 0 && (
        <section className={styles.section}>
          <h2>{detail.recordingsTitle}</h2>
          <p className={styles.note}>{detail.recordingsIntro(profile.label)}</p>
          <WorkList works={works.recordings} detail={detail} />
        </section>
      )}

      {speaks && trackRecord && (
        <section className={styles.section}>
          <h2>{detail.trackTitle}</h2>
          <p className={styles.note}>{detail.trackIntro(trackRecord.readings)}</p>
          <ul className={styles.list}>
            <li className={styles.item}>
              <p className={styles.meta}>
                {detail.trackClaims(
                  trackRecord.claims,
                  trackRecord.claimsBySupport.data,
                  trackRecord.claimsBySupport.citation,
                  trackRecord.claimsBySupport.quoted_view,
                  trackRecord.claimsBySupport.none,
                )}
              </p>
            </li>
            {trackRecord.figures > 0 && (
              <li className={styles.item}>
                <p className={styles.meta}>
                  {detail.trackFigures(
                    trackRecord.figures,
                    trackRecord.figuresWithoutSource,
                    trackRecord.pollsWithoutSample,
                  )}
                </p>
              </li>
            )}
            {trackRecord.oneSided > 0 && (
              <li className={styles.item}>
                <p className={styles.meta}>{detail.trackOneSided(trackRecord.oneSided)}</p>
              </li>
            )}
            {trackRecord.missingResponse > 0 && (
              <li className={styles.item}>
                <p className={styles.meta}>
                  {detail.trackMissingResponse(trackRecord.missingResponse)}
                </p>
              </li>
            )}
          </ul>
          {trackRecord.topTechniques.length > 0 && (
            <>
              <h3>{detail.trackTechniquesTitle}</h3>
              <ul className={styles.channels}>
                {trackRecord.topTechniques.map((item) => (
                  <li key={item.technique} className={styles.meta}>
                    {techniqueName(item.technique, language)} ({item.count})
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {speaks && (
        <section className={styles.section}>
          <h2>{person ? detail.readingsTitlePerson : detail.readingsTitleOutlet}</h2>
          {readings.length ? (
            <ul className={styles.list}>
              {readings.map((reading) => (
                <li key={reading.relation + reading.reportId} className={styles.item}>
                  <Link href={`/r/${reading.reportId}`}>{reading.title}</Link>
                  <p className={styles.meta}>
                    {detail.readingSource} · {zurichTime(reading.createdAt.toISOString())}
                    {reading.url && (
                      <>
                        {' · '}
                        <a href={reading.url} target="_blank" rel="noreferrer">
                          {detail.originalLink}
                        </a>
                      </>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.meta}>
              {person ? detail.noReadingsPerson : detail.noReadingsOutlet}
            </p>
          )}
          <Link className="bb-button bb-button--secondary" href={ROUTES.analyze}>
            {detail.examineAction}
          </Link>
        </section>
      )}

      {cited.length > 0 && (
        <section className={styles.section}>
          <h2>{detail.citedTitle}</h2>
          <p className={styles.note}>{detail.citedIntro}</p>
          <ul className={styles.list}>
            {cited.map((item) => (
              <li key={item.id} className={styles.item}>
                <p>{item.text}</p>
                {(item.sourceTitle || item.sourceUrl) && (
                  <p className={styles.meta}>
                    {item.sourceUrl ? (
                      <a href={item.sourceUrl} target="_blank" rel="noreferrer">
                        {item.sourceTitle ?? detail.citedSource}
                      </a>
                    ) : (
                      item.sourceTitle
                    )}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {speaks && (
        <section className={styles.section}>
          <h2>
            <VoiceName name={profile.label} language={language} />
          </h2>
          {simulations.length > 0 && (
            <p className={styles.simulation}>{detail.simulationsIntro(profile.label)}</p>
          )}
          {simulations.length ? (
            <ul className={styles.list}>
              {simulations.map((simulation) => (
                <li key={simulation.rewriteId} className={styles.item}>
                  <span className={simulation.approved ? styles.tagDone : styles.tag}>
                    {simulation.approved ? detail.approvedTag(profile.label) : detail.simulationTag}
                  </span>
                  <Link href={`${ROUTES.who}/${profile.qid}/as/${simulation.rewriteId}`}>
                    {simulation.title || detail.untitled}
                  </Link>
                  <p className={styles.meta}>
                    {simulation.form === 'response' ? detail.responseTo : detail.retellingOf} «
                    {simulation.about.title}» ·{' '}
                    {simulation.supplied ? detail.broughtBy : detail.askedBy}{' '}
                    {simulation.authorName ?? detail.anonReader} ·{' '}
                    {zurichTime(simulation.createdAt.toISOString())}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.meta}>
              {person
                ? detail.noSimulationsPerson(profile.label)
                : detail.noSimulationsOutlet(profile.label)}
            </p>
          )}
        </section>
      )}

      <p className={styles.meta}>
        <a href={report} target="_blank" rel="noreferrer">
          {copy.wrong}
        </a>
        {profile.fetchedAt &&
          ` · ${detail.sourcesReadAt(zurichTime(profile.fetchedAt.toISOString()))}`}
      </p>
    </main>
  );
}
