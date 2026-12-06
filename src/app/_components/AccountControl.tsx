'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AccountControl as SharedAccountControl } from '@bitbaum/accountkit';
import { authClient } from '@/lib/auth-client';
import type { OutputLanguage } from '@/lib/config/languages';
import { siteCopy } from '@/lib/config/site-copy';

/** The header's account corner: accountkit's one control, in all three states, in the reader's language. */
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
          ],
        },
      ]}
      renderLink={(props) => <Link {...props} />}
      onSignOut={async () => {
        const result = await authClient.signOut();
        if (result.error) throw new Error(copy.signOutFailed);
        router.replace('/');
        router.refresh();
      }}
    />
  );
}
