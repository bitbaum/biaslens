/**
 * How much model work one person may ask for. Counted from the `Job` table,
 * so it holds across processes and restarts: per account when signed in, per
 * address otherwise. The address is stored only as a hash that changes every
 * day, so it cannot follow anyone from one day to the next.
 */
import { createHash } from 'node:crypto';

import type { Db } from '@/lib/reports/store';

import { usage } from './store';

const DAY = 24 * 60 * 60_000;

/** Simulations and rewrites per trailing day. A signed-in account is one person; an address may be a whole class. */
export const ALLOWANCE = {
  account: { limit: 40, windowMs: DAY },
  address: { limit: 10, windowMs: DAY },
} as const;

export function requesterKey(
  input: { accountId: string | null; address: string },
  now = new Date(),
): string {
  if (input.accountId) return 'account:' + input.accountId;
  const day = now.toISOString().slice(0, 10);
  return (
    'address:' +
    createHash('sha256')
      .update(day + '|' + input.address)
      .digest('hex')
      .slice(0, 32)
  );
}

export type AllowanceResult =
  | { allowed: true; remaining: number }
  | { allowed: false; retryAfterSeconds: number; signedIn: boolean };

export async function checkAllowance(
  db: Db,
  requester: string,
  now = new Date(),
): Promise<AllowanceResult> {
  const signedIn = requester.startsWith('account:');
  const rule = signedIn ? ALLOWANCE.account : ALLOWANCE.address;
  const { used, oldest } = await usage(db, requester, rule.windowMs, now);
  if (used < rule.limit) return { allowed: true, remaining: rule.limit - used - 1 };
  const reopens = (oldest?.getTime() ?? now.getTime()) + rule.windowMs;
  return {
    allowed: false,
    retryAfterSeconds: Math.max(60, Math.ceil((reopens - now.getTime()) / 1000)),
    signedIn,
  };
}
