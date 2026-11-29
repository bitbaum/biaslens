import { readdir, readFile } from 'node:fs/promises';

import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';

import * as schema from '@/lib/db/schema';
import type { Db } from '@/lib/reports/store';

import { count, usageSummary } from './store';

const pg = new PGlite();
const db = drizzle(pg, { schema }) as unknown as Db;
beforeAll(async () => {
  const directory = new URL('../../../drizzle/', import.meta.url);
  for (const name of (await readdir(directory)).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort())
    await pg.exec(await readFile(new URL(name, directory), 'utf8'));
}, 30_000);
afterAll(() => pg.close());

it('counts per day and event, keeps nothing else, and never throws', async () => {
  const today = new Date('2026-11-29T10:00:00Z');
  const yesterday = new Date('2026-11-28T23:59:00Z');
  await count(db, 'reading', today);
  await count(db, 'reading', today);
  await count(db, 'simulation', today);
  await count(db, 'reading', yesterday);
  await count(db, 'reading', new Date('2026-09-01T00:00:00Z'));
  const summary = await usageSummary(db, 30, today);
  expect(summary.since).toBe('2026-10-31');
  expect(summary.totals).toMatchObject({ reading: 3, simulation: 1, reply: 0 });
  expect(summary.days).toEqual([
    { day: '2026-11-29', counts: { reading: 2, simulation: 1 } },
    { day: '2026-11-28', counts: { reading: 1 } },
  ]);
  const columns = await pg.query<{ column_name: string }>(
    `select column_name from information_schema.columns where table_name = 'UsageDay' order by 1`,
  );
  expect(columns.rows.map((row) => row.column_name)).toEqual(['count', 'day', 'event']);
  await expect(count({} as Db, 'reading')).resolves.toBeUndefined();
});
