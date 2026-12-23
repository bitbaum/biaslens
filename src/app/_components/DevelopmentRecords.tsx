import Link from 'next/link';

import { loadDevelopmentProfile } from '@bitbaum/bip-kit';
import { DevelopmentPage } from '@bitbaum/bip-kit/react';
import { pagesCopy } from '@/lib/config/pages-copy';
import { PROJECT_LINKS, ROUTES } from '@/lib/config/routes';
import { liveHealth } from '@/lib/health/live';
import { uiLocale } from '@/lib/i18n/ui-locale';

import styles from './editorial/record.module.css';

export async function DevelopmentRecords({ section }: { section: 'roadmap' | 'changelog' }) {
  const locale = await uiLocale();
  const copy = pagesCopy(locale).status;
  const commit = liveHealth().commit;
  const profile = await loadDevelopmentProfile(
    'https://loki.orangecat.ch/api/fleet/map',
    'biaslens',
  );
  return (
    <>
      <main id="main-content" className="journalTheme">
        {section === 'changelog' && (
          <p className={styles.deployed}>
            {commit ? copy.commit(commit) : copy.commitUnknown}
            <Link href={ROUTES.status}>{copy.title}</Link>
          </p>
        )}
        <DevelopmentPage profile={profile} section={section} profileHref={PROJECT_LINKS.profile} />
      </main>
    </>
  );
}
