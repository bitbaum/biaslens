import { readdir, readFile } from 'node:fs/promises';

import { PGlite } from '@electric-sql/pglite';
import { createManagers, isNamedOwner } from '@bitbaum/accountkit/auth/managers';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';

import * as schema from '@/lib/db/schema';
import type { Db } from '@/lib/reports/store';

import { count, USAGE_EVENTS, utcDay } from '@/lib/usage/store';

import { usageFacts } from './usage';
import { decideSuggestion, suggestions, workLastDay } from './data';

const pg = new PGlite();
const db = drizzle(pg, { schema }) as unknown as Db;

beforeAll(async () => {
  const directory = new URL('../../../drizzle/', import.meta.url);
  for (const name of (await readdir(directory)).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()) {
    await pg.exec(await readFile(new URL(name, directory), 'utf8'));
  }
}, 30_000);
afterAll(() => pg.close());

const suggest = (id: string, state: string) =>
  db.insert(schema.profileSuggestions).values({
    id,
    accountId: 'a1',
    name: id,
    about: 'A translator',
    sources: [],
    state,
  });

it('what waits comes first, published ones are not listed, and a decision can be taken back', async () => {
  await suggest('waits', 'received');
  await suggest('was-declined', 'declined');
  await suggest('is-public', 'published');
  expect((await suggestions(db)).map((row) => row.id)).toEqual(['waits', 'was-declined']);
  expect(await decideSuggestion(db, 'waits', true)).toBe(true);
  expect(await decideSuggestion(db, 'waits', true)).toBe(false);
  expect(await decideSuggestion(db, 'waits', false)).toBe(true);
  expect(await decideSuggestion(db, 'is-public', true)).toBe(false);
  expect(await decideSuggestion(db, 'nobody', true)).toBe(false);
});

it('counts how the last day’s work ended', async () => {
  const job = (id: string, state: string, createdAt = new Date()) =>
    db
      .insert(schema.jobs)
      .values({ id, kind: 'rewrite', state, requester: 'r', input: {}, createdAt });
  await job('1', 'done');
  await job('2', 'failed');
  await job('3', 'queued');
  await job('4', 'failed', new Date(Date.now() - 48 * 60 * 60_000));
  expect(await workLastDay(db)).toEqual({ done: 1, failed: 1 });
});

it('the migrations carry the back office: the owner becomes the admin once, by a confirmed address', async () => {
  const access = createManagers<{ id: string; email: string; emailVerified: boolean }>({
    run: async (text, params) => (await pg.query<Record<string, unknown>>(text, [...params])).rows,
    isBootstrapAdmin: (who) => isNamedOwner(who, { OWNER_EMAILS: 'owner@example.org' }),
  });
  await pg.query(
    `insert into users (id, name, email) values ('o', 'O', 'owner@example.org'), ('p', 'P', 'p@example.org')`,
  );
  const owner = { id: 'o', email: 'owner@example.org', emailVerified: false };
  expect(await access.claimFirstAdmin(owner)).toBe(false);
  expect(await access.claimFirstAdmin({ ...owner, emailVerified: true })).toBe(true);
  const token = await access.invite({ userId: 'o', role: 'admin' }, 'staff');
  expect(await access.accept(token, 'p')).toBe('staff');
  expect((await access.managers()).map((m) => [m.userId, m.role])).toEqual([
    ['o', 'admin'],
    ['p', 'staff'],
  ]);
});

it('the Numbers screen: everybody with an account, and acts that name nobody', async () => {
  await pg.exec(`insert into users (id, name, email, role) values
    ('n1', 'Ada', 'numbers@example.org', 'customer')`);
  await count(db, 'reading');
  await count(db, 'reading');
  const facts = await usageFacts(
    db,
    async (text, params) => (await pg.query<Record<string, unknown>>(text, [...params])).rows,
  );
  expect(facts.people.find((p) => p.id === 'n1')).toMatchObject({ via: 'Email link', name: 'Ada' });
  expect(facts.use).toContainEqual({
    actor: null,
    day: utcDay(),
    what: USAGE_EVENTS.reading,
    times: 2,
  });
});
