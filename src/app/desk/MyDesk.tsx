'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { DeleteDraft } from '@/app/_components/writing/DeleteDraft';
import { follows, myInvestigationIds } from '@/lib/client/local';
import { deskCopy } from '@/lib/config/desk-copy';
import type { OutputLanguage } from '@/lib/config/languages';
import type { Investigation } from '@/lib/domain/investigation';
import { zurichTime } from '@/lib/format-time';
import type { WrittenArticleSummary } from '@/lib/writing/store';

import styles from './desk.module.css';

interface Row {
  id: string;
  mine: boolean;
  question: string;
  updatedAt: string;
  versions: number;
  candidate: number;
  flags: number;
}

const summarise = (
  id: string,
  mine: boolean,
  data: { updatedAt: string; investigation: Investigation },
): Row => {
  const inv = data.investigation;
  return {
    id,
    mine,
    question: inv.question,
    updatedAt: data.updatedAt,
    versions: inv.drafts?.length ?? 0,
    candidate: inv.links.filter((l) => l.review === 'candidate').length,
    flags: inv.drafts?.at(-1)?.flags?.length ?? 0,
  };
};

type Written = Omit<
  WrittenArticleSummary,
  | 'createdAt'
  | 'updatedAt'
  | 'publishedAt'
  | 'seriesSlug'
  | 'seriesTitle'
  | 'seriesOrder'
  | 'canonicalUrl'
  | 'crosspost'
> & {
  updatedAt: string;
  publishedAt: string | null;
};
/** Read on the server by the page, so it never waits on the browser. */
export type WrittenState = { kind: 'unavailable' } | { kind: 'ok'; list: Written[] };

/** An investigation that does not answer in time is left out, never waited on. */
const INVESTIGATION_TIMEOUT_MS = 10_000;

/** The writing panel: drafts and published pieces, each with its next step. */
export function Writing({
  written,
  language,
}: {
  written: WrittenState;
  language: OutputLanguage;
}) {
  const copy = deskCopy(language).writing;
  const router = useRouter();
  const [gone, setGone] = useState<string[]>([]);
  if (written.kind === 'unavailable') return <p className={styles.meta}>{copy.unavailable}</p>;
  const articles = written.list.filter((a) => !gone.includes(a.id));
  if (!articles.length)
    return (
      <div className={styles.emptyPanel}>
        <p>{copy.empty}</p>
        <Link className={styles.textLink} href="/write">
          {copy.write} →
        </Link>
      </div>
    );
  return (
    <>
      <ul className={styles.list}>
        {articles.map((a) => (
          <li key={a.id} className={styles.item}>
            <Link href={'/articles/' + a.id}>{a.title}</Link>
            <p className={styles.meta}>
              {a.status === 'draft' ? copy.draft : copy.published} ·{' '}
              {copy.updated(zurichTime(a.updatedAt))}
              {a.respondToId ? ` · ${copy.response}` : ''}
            </p>
            <div className={styles.chips}>
              <Link className={styles.chip} href={'/articles/' + a.id + '/edit'}>
                {copy.edit}
              </Link>
              {a.status === 'published' && (
                <Link className={styles.chip} href={'/analyze?article=' + a.id}>
                  {copy.examineIt}
                </Link>
              )}
              {a.status === 'draft' && (
                <DeleteDraft
                  id={a.id}
                  label={copy.remove.label}
                  labels={copy.remove}
                  language={language}
                  onDeleted={() => {
                    setGone((current) => [...current, a.id]);
                    router.refresh();
                  }}
                />
              )}
            </div>
          </li>
        ))}
      </ul>
      <Link className={styles.textLink} href="/write">
        {copy.write} →
      </Link>
    </>
  );
}

/**
 * Investigations this browser holds (yours and the ones you follow). Nothing
 * at all when there are none: a first visit is not shown a row of zeros.
 */
export function Investigations({ language }: { language: OutputLanguage }) {
  const copy = deskCopy(language).investigations;
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    queueMicrotask(async () => {
      const mine = myInvestigationIds();
      const followed = follows().filter((id) => !mine.includes(id));
      const pairs = [
        ...mine.map((id) => [id, true] as const),
        ...followed.map((id) => [id, false] as const),
      ];
      const all = await Promise.all(
        pairs.map(async ([id, isMine]) => {
          const r = await fetch('/api/investigations/' + id, {
            signal: AbortSignal.timeout(INVESTIGATION_TIMEOUT_MS),
          }).catch(() => null);
          const body = r && r.ok ? await r.json().catch(() => null) : null;
          return body?.ok ? summarise(id, isMine, body) : null;
        }),
      );
      setRows(
        all
          .filter((x): x is Row => x !== null)
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      );
    });
  }, []);
  if (!rows || rows.length === 0) return null;
  return (
    <section className={styles.panel} aria-labelledby="investigations-heading">
      <h2 id="investigations-heading">{copy.title}</h2>
      <ul className={styles.list}>
        {rows.map((r) => (
          <li key={r.id} className={styles.item}>
            <Link href={'/investigations/' + r.id}>{r.question}</Link>
            <p className={styles.meta}>
              {r.mine ? '' : `${copy.following} · `}
              {copy.versions(r.versions)} · {zurichTime(r.updatedAt)}
            </p>
            {r.mine && (
              <div className={styles.chips}>
                {r.candidate > 0 && (
                  <Link className={styles.chip} href={'/investigations/' + r.id + '#evidence'}>
                    {copy.review(r.candidate)}
                  </Link>
                )}
                {r.flags > 0 && (
                  <Link className={styles.chip} href={'/investigations/' + r.id + '#gaps-heading'}>
                    {copy.flags(r.flags)}
                  </Link>
                )}
                <Link className={styles.chip} href={'/investigations/' + r.id + '#gaps-heading'}>
                  {copy.next} →
                </Link>
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className={styles.meta}>{copy.note}</p>
    </section>
  );
}
