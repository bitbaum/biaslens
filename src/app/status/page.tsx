import type { Metadata } from 'next';
import Link from 'next/link';

import { pagesCopy } from '@/lib/config/pages-copy';
import { ROUTES } from '@/lib/config/routes';
import { flagsOff, liveHealth } from '@/lib/health/live';
import { uiLocale } from '@/lib/i18n/ui-locale';

import { EditorialHead, NextStep, Numbered } from '../_components/editorial/Editorial';
import styles from '../_components/editorial/record.module.css';
import table from '../_components/editorial/table.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const copy = pagesCopy(await uiLocale()).status;
  return { title: copy.title, description: copy.dek };
}

/** What this build is, whether it is answering, and which built work is switched off. */
export default async function StatusPage() {
  const locale = await uiLocale();
  const copy = pagesCopy(locale).status;
  const health = liveHealth();
  const off = flagsOff();
  const commit = health.commit;
  return (
    <main id="main-content" className={`editorial bb-frame ${styles.page}`}>
      <EditorialHead locale={locale} eyebrow={copy.eyebrow} title={copy.title} dek={copy.dek} />

      <Numbered n={1} id="commit" title={copy.commitTitle}>
        <p>{copy.commitLead}</p>
        <p className={styles.commit}>
          <strong>{commit ? copy.commit(commit) : copy.commitUnknown}</strong>
        </p>
        <p>
          <Link href="/api/health">{copy.healthLink}</Link>
        </p>
      </Numbered>

      <Numbered n={2} id="health" title={copy.healthTitle}>
        <p>{health.note}</p>
        <div className={table.scroll}>
          <table className={table.table}>
            <tbody>
              <tr>
                <th scope="row">{copy.checkHttp}</th>
                <td>{health.checks.http === 'responding' ? copy.yes : copy.no}</td>
              </tr>
              <tr>
                <th scope="row">{copy.checkAi}</th>
                <td>
                  {health.checks.ai === 'credentials-present' ? copy.aiPresent : copy.aiMissing}
                </td>
              </tr>
              <tr>
                <th scope="row">{copy.checkAccounts}</th>
                <td>{health.accounts.ready ? copy.yes : copy.accountsMissing}</td>
              </tr>
              <tr>
                <th scope="row">{copy.checkPublicUrl}</th>
                <td>
                  {health.checks.publicUrl === 'configured' ? copy.yes : copy.publicUrlMissing}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Numbered>

      <Numbered n={3} id="flags" title={copy.flagsTitle}>
        <p>{copy.flagsLead}</p>
        {off.length === 0 ? (
          <p>{copy.flagsNone}</p>
        ) : (
          <ul>
            {off.map((flag) => (
              <li key={flag.name}>
                <code>{flag.name}</code>
                {' — '}
                {copy.flagOff}
              </li>
            ))}
          </ul>
        )}
      </Numbered>

      <Numbered n={4} id="records" title={copy.recordsTitle}>
        <p>{copy.recordsText}</p>
        <ul className={styles.inline}>
          <li>
            <Link href={ROUTES.changelog}>{copy.changelogLink}</Link>
          </li>
          <li>
            <Link href={ROUTES.roadmap}>{copy.roadmapLink}</Link>
          </li>
          <li>
            <Link href={ROUTES.open}>{copy.openLink}</Link>
          </li>
        </ul>
      </Numbered>

      <NextStep href={ROUTES.changelog} label={copy.next} />
    </main>
  );
}
