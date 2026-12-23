import type { Metadata } from 'next';
import Link from 'next/link';

import { getSession } from '@/lib/auth';
import { getAuthorByAccount } from '@/lib/authors/store';
import { featureEnabled } from '@/lib/config/features';
import { settingsCopy } from '@/lib/config/settings-copy';
import { db } from '@/lib/db/client';
import { readerInterests } from '@/lib/follows/store';
import { uiLocale } from '@/lib/i18n/ui-locale';

import { AccountTabs } from '../_components/AccountTabs';
import { AuthorProfileEditor } from '../_components/author/AuthorProfileEditor';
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
  // FEATURE_AUTHOR_PROFILE: while it is off, settings show nothing of it.
  const authorProfile = featureEnabled('authorProfile');
  const author =
    authorProfile && user ? await getAuthorByAccount(db, user.id).catch(() => null) : null;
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
      {authorProfile && (
        <div id="author-profile" className={styles.groups}>
          <AuthorProfileEditor
            language={language}
            signedIn={!!user}
            initial={
              author && {
                handle: author.handle,
                displayName: author.displayName,
                bio: author.bio,
                portrait: author.portrait,
                links: author.links,
              }
            }
          />
        </div>
      )}
      <div id="own-model" className={styles.groups}>
        <OwnModelSettings language={language} />
      </div>
      <p className={styles.meta}>
        {t.security} <Link href="/account">{t.securityLink}</Link>.
      </p>
    </main>
  );
}
