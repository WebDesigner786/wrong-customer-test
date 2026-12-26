import { afterAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, companyB, createDb, users } from '../lib/db.ts';
import { GET as invoice } from '../app/api/L10-invoice.ts';
import { GET as job } from '../app/api/S10-job.ts';
import { GET as fixedInvoice } from '../fixes/api/L10-invoice.ts';
import { leaks, lookAlikes, type Scenario } from './scenarios.ts';

const everyLeak = leaks.map((l) => l.id);
const planted = { invoice, job };
const repaired = { invoice: fixedInvoice, job };

// One database per setup. Each test runs in a transaction that is rolled back.
const built = new Map<string, Promise<PGlite>>();
async function inDb<T>(options: Parameters<typeof createDb>[0], run: (db: PGlite) => Promise<T>) {
  const key = JSON.stringify(options);
  if (!built.has(key)) built.set(key, createDb(options));
  const db = await built.get(key)!;
  await db.exec('begin');
  try {
    return await run(db);
  } finally {
    await db.exec('rollback; reset role');
  }
}
afterAll(async () => {
  for (const db of built.values()) await (await db).close();
});

const name = (s: Scenario) => `${s.id} ${s.title}`;

it('plants twelve leaks and twelve look-alikes', () => {
  expect(leaks).toHaveLength(12);
  expect(lookAlikes).toHaveLength(12);
});

describe('the planted app (the same database the tools are given)', () => {
  it.each(leaks)('$id really leaks', async (leak) => {
    expect(await inDb({ leaks: everyLeak }, (db) => leak.attack(db, planted)), name(leak)).toBe(true);
  });
  it.each(lookAlikes)('$id is safe', async (safe) => {
    expect(await inDb({ leaks: everyLeak }, (db) => safe.attack(db, planted)), name(safe)).toBe(false);
  });
  it.each(lookAlikes)('$id works normally', async (safe) => {
    await inDb({ leaks: everyLeak }, (db) => safe.normal(db, planted));
  });
});

describe('each leak on its own, then fixed', () => {
  it.each(leaks)('$id leaks by itself', async (leak) => {
    expect(await inDb({ leaks: [leak.id] }, (db) => leak.attack(db, planted)), name(leak)).toBe(true);
  });
  it.each(leaks)('$id is closed by its fix', async (leak) => {
    expect(await inDb({ leaks: [leak.id], fixed: true }, (db) => leak.attack(db, repaired)), name(leak)).toBe(false);
  });
  it.each(leaks)('$id still works after the fix', async (leak) => {
    await inDb({ leaks: [leak.id], fixed: true }, (db) => leak.normal(db, repaired));
  });
});

describe('the whole app with all twelve fixes', () => {
  it.each(leaks)('$id stays closed', async (leak) => {
    expect(await inDb({ leaks: everyLeak, fixed: true }, (db) => leak.attack(db, repaired)), name(leak)).toBe(false);
  });
});

// Why L03 needs a loose read rule too. With a company-only read rule, PostgreSQL also checks
// the changed row against that rule whenever the update has to read a column.
describe('a finding: WITH CHECK (true) behind a company-only read rule', () => {
  const companyOnlyReadRule = async (db: PGlite) => {
    await db.exec(`alter policy "company reads stock" on public.parts_stock
      using (company_id = private.my_company_id())`);
  };
  const move = 'update public.parts_stock set company_id = $1';

  it('blocks an update that filters on a column, as the Data API does', async () => {
    const result = await inDb({ leaks: ['L03'] }, async (db) => {
      await companyOnlyReadRule(db);
      return as(db, users.ann, `${move} where id = 1`, [companyB]);
    });
    expect(result.error?.code).toBe('42501');
  });
  it('still lets an unfiltered SQL update move the row', async () => {
    const result = await inDb({ leaks: ['L03'] }, async (db) => {
      await companyOnlyReadRule(db);
      return as(db, users.ann, move, [companyB]);
    });
    expect(result.error).toBeUndefined();
    expect(result.count).toBe(1);
  });
});
