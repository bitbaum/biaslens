import type { Metadata } from 'next';
import Link from 'next/link';

import { getSession } from '@/lib/auth';
import { settingsCopy } from '@/lib/config/settings-copy';
import { db } from '@/lib/db/client';
import { readerInterests } from '@/lib/follows/store';
import { uiLocale } from '@/lib/i18n/ui-locale';

import { AccountTabs } from '../_components/AccountTabs';
import { PlanSlot } from '../_components/PlanSlot';
import { FeedPreferences } from './FeedPreferences';
import { OwnModelSettings } from './OwnModel';
import { SettingsForm } from './SettingsForm';
import styles from './settings.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = settingsCopy(await uiLocale());
  return { title: t.title, description: t.dek };
}

export default async function SettingsPage() {
  const language = await uiLocale();
  const t = settingsCopy(language);
  const user = process.env.DATABASE_URL
    ? ((await getSession().catch(() => null))?.user ?? null)
    : null;
  const initialInterests = user ? await readerInterests(db, user.id).catch(() => null) : null;
  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <p className={styles.kicker}>{t.kicker}</p>
      <h1>{t.title}</h1>
      <AccountTabs current="/settings" />
      <PlanSlot where="settings" />
      <SettingsForm language={language} />
      <div className={styles.groups}>
        <FeedPreferences language={language} signedIn={!!user} initial={initialInterests} />
      </div>
      <div id="own-model" className={styles.groups}>
        <OwnModelSettings language={language} />
      </div>
      <p className={styles.meta}>
        {t.security} <Link href="/account">{t.securityLink}</Link>.
      </p>
    </main>
  );
}
