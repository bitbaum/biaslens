import Link from 'next/link';

import { deskCopy } from '@/lib/config/desk-copy';
import { settingsCopy } from '@/lib/config/settings-copy';
import { uiLocale } from '@/lib/i18n/ui-locale';

import styles from './AccountTabs.module.css';

type Tab = '/desk' | '/settings' | '/account';

/** One place for everything that is yours: desk, settings, account, in the reader's language. */
export async function AccountTabs({ current }: { current: Tab }) {
  const language = await uiLocale();
  const desk = deskCopy(language);
  const settings = settingsCopy(language);
  const tabs: { href: Tab; label: string }[] = [
    { href: '/desk', label: desk.title },
    { href: '/settings', label: settings.title },
    { href: '/account', label: settings.securityLink },
  ];
  return (
    <nav className={styles.tabs} aria-label={settings.kicker}>
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t.href === current ? 'page' : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
