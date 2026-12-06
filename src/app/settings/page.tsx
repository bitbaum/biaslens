import type { Metadata } from 'next';
import Link from 'next/link';

import { settingsCopy } from '@/lib/config/settings-copy';
import { uiLocale } from '@/lib/i18n/ui-locale';

import { AccountTabs } from '../_components/AccountTabs';
import { PlanSlot } from '../_components/PlanSlot';
import { OwnModelSettings } from './OwnModel';
import { SettingsForm } from './SettingsForm';
import styles from './settings.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = settingsCopy(await uiLocale());
  return { title: t.title, description: t.dek };
}

export default async function SettingsPage() {
  const language = await uiLocale();
  const t = settingsCopy(language);
  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <p className={styles.kicker}>{t.kicker}</p>
      <h1>{t.title}</h1>
      <AccountTabs current="/settings" />
      <PlanSlot where="settings" />
      <SettingsForm language={language} />
      <div id="own-model" className={styles.groups}>
        <OwnModelSettings language={language} />
      </div>
      <p className={styles.meta}>
        {t.security} <Link href="/account">{t.securityLink}</Link>.
      </p>
    </main>
  );
}
