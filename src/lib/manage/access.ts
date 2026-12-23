/**
 * Who runs BiasLens (fleet AGENTS.md, "The back office"): the role on the
 * account. The rules are accountkit's; the first admin is the owner the
 * deployment names (OWNER_EMAILS or OWNER_ACTOR_IDS), and only while there is
 * no admin. Everybody after that is invited from the People screen.
 */
import { createManagers, isNamedOwner, type Run } from '@bitbaum/accountkit/auth/managers';

import { getSession } from '@/lib/auth';
import { db } from '@/lib/db/client';

type User = NonNullable<Awaited<ReturnType<typeof getSession>>>['user'];

/** accountkit's statements on the app's one pool. */
export const run: Run = async (text, params) => (await db.$client.query(text, [...params])).rows;

export const access = createManagers<User>({
  run,
  isBootstrapAdmin: (user) => isNamedOwner(user),
});

/** The signed-in account, or null; null too when accounts cannot be read. */
export async function signedIn(): Promise<User | null> {
  if (!process.env.DATABASE_URL) return null;
  return (await getSession().catch(() => null))?.user ?? null;
}

/** The signed-in person as a manager, or null. Read again in every action. */
export async function caller() {
  return access.managerOf(await signedIn());
}
