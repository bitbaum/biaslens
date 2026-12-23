'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AccountControl as SharedAccountControl } from '@bitbaum/accountkit';
import { isStaff } from '@bitbaum/accountkit/auth/roles';
import { backOfficeLang, backOfficeWords } from '@bitbaum/adminkit';
import { authClient } from '@/lib/auth-client';
import type { OutputLanguage } from '@/lib/config/languages';
import { BRAND } from '@/lib/config/brand';
import { siteCopy } from '@/lib/config/site-copy';
import { PlanSlot } from './PlanSlot';
import styles from './Chrome.module.css';

/**
 * The header's account corner: a signed-in reader's desk, one tap away, then
 * accountkit's one control, in all three states, in the reader's language.
 */
export function AccountControl({ locale }: { locale: OutputLanguage }) {
  const site = siteCopy(locale);
  const copy = site.account;
  const label = site.nav.signIn;
  const { data: session, isPending } = authClient.useSession();
  const path = usePathname();
  const router = useRouter();
  if (!session && !isPending && ['/sign-in', '/sign-up'].includes(path)) return null;
  const back = ['/sign-in', '/sign-up', '/account'].includes(path) ? '/desk' : path;
  return (
    <>
      {session && (
        <Link
          className={styles.desk}
          href="/desk"
          aria-current={path === '/desk' ? 'page' : undefined}
        >
          {site.nav.desk}
        </Link>
      )}
      <SharedAccountControl
        state={isPending && !session ? 'loading' : (session?.user ?? null)}
        signIn={{ href: '/sign-in?next=' + encodeURIComponent(back), label }}
        labels={{
          signIn: label,
          trigger: copy.trigger('{name}'),
          menu: copy.menu,
          signOut: copy.signOut,
          signingOut: copy.signingOut,
          signOutFailed: copy.signOutFailed,
        }}
        groups={[
          {
            id: 'account',
            items: [
              { id: 'write', label: copy.write, href: '/write' },
              { id: 'desk', label: copy.desk, href: '/desk' },
              { id: 'settings', label: copy.settings, href: '/account' },
              { id: 'research', label: copy.notebook, href: '/explore' },
              ...(isStaff((session?.user as { role?: unknown } | undefined)?.role)
                ? [
                    {
                      id: 'manage',
                      label: backOfficeWords(backOfficeLang(locale), BRAND.name).eyebrow,
                      href: '/manage',
                    },
                  ]
                : []),
            ],
          },
        ]}
        extra={<PlanSlot where="menu" />}
        renderLink={(props) => <Link {...props} />}
        onSignOut={async () => {
          const result = await authClient.signOut();
          if (result.error) throw new Error(copy.signOutFailed);
          router.replace('/');
          router.refresh();
        }}
      />
    </>
  );
}
