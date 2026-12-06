'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AccountMenu } from '@bitbaum/accountkit';
import { authClient } from '@/lib/auth-client';

export function AccountControl() {
  const { data: session, isPending } = authClient.useSession();
  const path = usePathname();
  const router = useRouter();
  // Until the client knows the session, show nothing: never a false "Sign in" to a signed-in person.
  if (isPending && !session) return <span aria-hidden="true" style={{ minWidth: '4.5rem' }} />;
  if (!session && ['/sign-in', '/sign-up'].includes(path)) return null;
  if (!session)
    return (
      <Link
        href={
          '/sign-in?next=' +
          encodeURIComponent(['/sign-in', '/sign-up', '/account'].includes(path) ? '/desk' : path)
        }
      >
        Sign in
      </Link>
    );
  return (
    <AccountMenu
      user={session.user}
      groups={[
        {
          id: 'account',
          items: [
            { id: 'write', label: 'Write an article', href: '/write' },
            { id: 'desk', label: 'Your articles & desk', href: '/desk' },
            { id: 'settings', label: 'Profile & security', href: '/account' },
            { id: 'research', label: 'Your notebook', href: '/explore' },
          ],
        },
      ]}
      renderLink={(props) => <Link {...props} />}
      onSignOut={async () => {
        const result = await authClient.signOut();
        if (result.error) throw new Error('Sign-out could not be completed');
        router.replace('/');
        router.refresh();
      }}
    />
  );
}
