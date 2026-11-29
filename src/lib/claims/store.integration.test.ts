import { readdir, readFile } from 'node:fs/promises';

import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import * as schema from '@/lib/db/schema';
import { ensureProfile } from '@/lib/entities/store';
import type { Db } from '@/lib/reports/store';

import {
  claimOf,
  claimsOfAccount,
  isVerifiedOwner,
  noteCheck,
  revokeClaim,
  startClaim,
  verifiedClaim,
  verifyClaim,
} from './store';

const pg = new PGlite();
const db = drizzle(pg, { schema }) as unknown as Db;

beforeAll(async () => {
  const directory = new URL('../../../drizzle/', import.meta.url);
  for (const name of (await readdir(directory))
    .filter((file) => /^\d{4}_.*\.sql$/.test(file))
    .sort()) {
    await pg.exec(await readFile(new URL(name, directory), 'utf8'));
  }
  await ensureProfile(db, {
    qid: 'Q100',
    kind: 'person',
    label: 'Erika Beispiel',
    description: null,
  });
}, 30_000);
afterAll(() => pg.close());

const site = {
  method: 'website' as const,
  address: 'https://erika.example/',
  source: 'https://www.wikidata.org/wiki/Q100#P856',
};
const x = {
  method: 'x' as const,
  address: 'https://x.com/ErikaB',
  source: 'https://www.wikidata.org/wiki/Q100#P2002',
};

describe('claims on a profile', () => {
  it('begins pending with a code, and keeps the code when the address changes', async () => {
    const first = await startClaim(db, { qid: 'Q100', accountId: 'erika', address: site });
    expect(first).toMatchObject({ state: 'pending', method: 'website', address: site.address });
    expect(await startClaim(db, { qid: 'Q100', accountId: 'erika', address: site })).toEqual(first);
    const moved = await startClaim(db, { qid: 'Q100', accountId: 'erika', address: x });
    expect(moved).toMatchObject({ id: first.id, code: first.code, method: 'x' });
    expect(await verifiedClaim(db, 'Q100')).toBeNull();
    expect(await isVerifiedOwner(db, 'Q100', 'erika')).toBe(false);
  });

  it('remembers why a check did not verify, and stays pending', async () => {
    const claim = (await claimOf(db, 'Q100', 'erika'))!;
    await noteCheck(db, claim.id, 'code_not_in_post');
    expect(await claimOf(db, 'Q100', 'erika')).toMatchObject({
      state: 'pending',
      checkNote: 'code_not_in_post',
    });
  });

  it('records a claim that has no address to prove through as pending', async () => {
    const waiting = await startClaim(db, { qid: 'Q100', accountId: 'nobody', address: null });
    expect(waiting).toMatchObject({ state: 'pending', method: 'none', address: null });
  });

  it('lets one claim be verified, and no second one', async () => {
    const rival = await startClaim(db, { qid: 'Q100', accountId: 'rival', address: site });
    const claim = (await claimOf(db, 'Q100', 'erika'))!;
    expect(await verifyClaim(db, claim.id, 'https://x.com/erikab/status/1')).toBe(true);
    expect(await verifyClaim(db, rival.id, 'https://erika.example/')).toBe(false);
    expect(await verifiedClaim(db, 'Q100')).toMatchObject({
      accountId: 'erika',
      method: 'x',
      proofUrl: 'https://x.com/erikab/status/1',
    });
    expect(await isVerifiedOwner(db, 'Q100', 'erika')).toBe(true);
    expect(await isVerifiedOwner(db, 'Q100', 'rival')).toBe(false);
    expect(await claimOf(db, 'Q100', 'rival')).toMatchObject({ state: 'pending' });
  });

  it('lists an account’s profiles, and only its own', async () => {
    expect(await claimsOfAccount(db, 'erika')).toMatchObject([
      { qid: 'Q100', label: 'Erika Beispiel', state: 'verified' },
    ]);
    expect(await claimsOfAccount(db, 'stranger')).toEqual([]);
  });

  it('is given up only by the account that holds it; the profile is then free again', async () => {
    const claim = (await claimOf(db, 'Q100', 'erika'))!;
    expect(await revokeClaim(db, claim.id, 'rival')).toBe(false);
    expect(await revokeClaim(db, claim.id, 'erika')).toBe(true);
    expect(await verifiedClaim(db, 'Q100')).toBeNull();
    expect(await claimOf(db, 'Q100', 'erika')).toBeNull();
    const rival = (await claimOf(db, 'Q100', 'rival'))!;
    expect(await verifyClaim(db, rival.id, 'https://erika.example/')).toBe(true);
  });
});
