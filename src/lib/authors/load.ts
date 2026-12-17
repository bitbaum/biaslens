/**
 * Author profiles for server pages: nothing at all while FEATURE_AUTHOR_PROFILE
 * is off or no database is configured, so callers need no checks of their own.
 */
import { featureEnabled } from '@/lib/config/features';
import { db } from '@/lib/db/client';

import { bylinesFor } from './store';

export type Byline = { handle: string; displayName: string };

/**
 * The profile byline of each account that has one. Empty while the flag is
 * off: every byline then stays exactly as it was.
 */
export async function authorBylines(accountIds: string[]): Promise<Map<string, Byline>> {
  if (!featureEnabled('authorProfile') || !process.env.DATABASE_URL) return new Map();
  return bylinesFor(db, accountIds).catch(() => new Map<string, Byline>());
}
