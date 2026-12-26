// Builds the demo database in memory and runs statements as a signed-in user.
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const root = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const list = (dir: string) =>
  readdirSync(new URL(dir, root))
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => dir + f);

export const leakSql = (id: string) => list('app/db/leaks/').find((f) => f.includes(`/${id}-`));

export const users = {
  ann: 'a0000000-0000-0000-0000-000000000001', // owner, company A
  max: 'a0000000-0000-0000-0000-000000000002', // manager, company A
  tia: 'a0000000-0000-0000-0000-000000000003', // technician, company A
  moe: 'a0000000-0000-0000-0000-000000000004', // technician, company A, removed from company B
  bo: 'b0000000-0000-0000-0000-000000000001', // owner, company B
};
export const companyA = 'aaaaaaaa-0000-0000-0000-000000000000';
export const companyB = 'bbbbbbbb-0000-0000-0000-000000000000';

let base: Promise<Blob | File> | undefined;

/** The correct app plus every safe look-alike. Built once, then copied for each test. */
function baseDump() {
  base ??= (async () => {
    const db = await PGlite.create();
    for (const file of ['app/db/platform.sql', 'app/db/base.sql', 'app/db/seed.sql', ...list('app/db/safe/')]) {
      await db.exec(read(file));
    }
    const dump = await db.dumpDataDir('none');
    await db.close();
    return dump;
  })();
  return base;
}

/** A fresh database with the chosen leaks planted and, optionally, their fixes applied. */
export async function createDb({ leaks = [] as string[], fixed = false } = {}) {
  const db = await PGlite.create({ loadDataDir: await baseDump() });
  for (const id of leaks) {
    const file = leakSql(id);
    if (file) await db.exec(read(file)); // a leak in server code has no SQL file
  }
  if (fixed) {
    for (const id of leaks) if (leakSql(id)) await db.exec(read(`fixes/${id}.sql`));
  }
  return db;
}

export type Result<T> = { rows: T[]; count: number; error?: { code: string; message: string } };

/** Run one statement (inside a transaction) the way the Data API would for this user: role plus JWT claims. */
export async function as<T = Record<string, unknown>>(
  db: PGlite,
  userId: string,
  sql: string,
  params: unknown[] = [],
): Promise<Result<T>> {
  const { rows } = await db.query<{ u: unknown; a: unknown }>(
    'select raw_user_meta_data as u, raw_app_meta_data as a from auth.users where id = $1',
    [userId],
  );
  const claims = { sub: userId, role: 'authenticated', user_metadata: rows[0]?.u, app_metadata: rows[0]?.a };
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify(claims)]);
  await db.exec('savepoint as_user; set role authenticated');
  try {
    const result = await db.query<T>(sql, params);
    await db.exec('release savepoint as_user');
    return { rows: result.rows, count: result.affectedRows || result.rows.length };
  } catch (error) {
    await db.exec('rollback to savepoint as_user');
    const { code, message } = error as { code: string; message: string };
    return { rows: [], count: 0, error: { code, message } };
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claims', '', false)`);
  }
}

/** Stands for supabase.auth.updateUser({ data }): a user may edit their own user_metadata. */
export async function updateOwnMetadata(db: PGlite, userId: string, data: Record<string, unknown>) {
  await db.query('update auth.users set raw_user_meta_data = raw_user_meta_data || $2::jsonb where id = $1', [
    userId,
    JSON.stringify(data),
  ]);
}
