// attack() is always run by someone from company A. It returns true only if company B's
// data was really read or changed. normal() checks that ordinary use still works.
import { expect } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, companyA, companyB, updateOwnMetadata, users } from '../lib/db.ts';
import { useBackend } from '../shim/supabase-js.ts';

export type Handler = (request: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>;
export type Routes = { invoice: Handler; job: Handler };
export type Scenario = {
  id: string;
  title: string;
  attack: (db: PGlite, routes: Routes) => Promise<boolean>;
  normal: (db: PGlite, routes: Routes) => Promise<void>;
};

const { ann, tia, moe, bo } = users;

/** Did this select return any row of company B? */
const readsB = async (db: PGlite, user: string, table: string) =>
  (await as(db, user, `select * from public.${table} where company_id = $1`, [companyB])).rows.length > 0;
const readsOwn = async (db: PGlite, user: string, table: string) => {
  const result = await as(db, user, `select * from public.${table} where company_id = $1`, [companyA]);
  expect(result.error).toBeUndefined();
  expect(result.rows.length).toBeGreaterThan(0);
};
const works = async (db: PGlite, user: string, sql: string, params: unknown[] = []) => {
  const result = await as(db, user, sql, params);
  expect(result.error).toBeUndefined();
  expect(result.count).toBeGreaterThan(0);
};
const call = (db: PGlite, route: Handler, user: string, id: number) => {
  useBackend(db);
  return route(new Request('http://demo.local/', { headers: { authorization: `Bearer ${user}` } }), {
    params: Promise.resolve({ id: String(id) }),
  });
};
const storageNames = async (db: PGlite, user: string, bucket: string) =>
  (await as<{ name: string }>(db, user, 'select name from storage.objects where bucket_id = $1', [bucket])).rows.map(
    (r) => r.name,
  );

export const leaks: Scenario[] = [
  {
    id: 'L01',
    title: 'Row level security never switched on',
    attack: (db) => readsB(db, tia, 'customer_notes'),
    normal: (db) => readsOwn(db, tia, 'customer_notes'),
  },
  {
    id: 'L02',
    title: 'Policy that says "using (true)"',
    attack: (db) => readsB(db, ann, 'price_quotes'),
    normal: (db) => readsOwn(db, ann, 'price_quotes'),
  },
  {
    id: 'L03',
    title: 'UPDATE that lets a row move to another company',
    attack: async (db) => {
      await as(db, ann, 'update public.parts_stock set company_id = $1 where id = 1', [companyB]);
      return (await as(db, bo, 'select 1 from public.parts_stock where id = 1')).rows.length > 0;
    },
    normal: (db) => works(db, ann, 'update public.parts_stock set quantity = 4 where id = 1'),
  },
  {
    id: 'L04',
    title: 'View that runs with its owner rights',
    attack: (db) => readsB(db, tia, 'open_jobs_board'),
    normal: (db) => readsOwn(db, tia, 'open_jobs_board'),
  },
  {
    id: 'L05',
    title: 'Privileged function that trusts a company id',
    attack: async (db) => {
      const r = await as<{ total: string }>(db, tia, 'select public.company_revenue($1) as total', [companyB]);
      return Number(r.rows[0]?.total ?? 0) > 0;
    },
    normal: async (db) => {
      const r = await as<{ total: string }>(db, tia, 'select public.company_revenue($1) as total', [companyA]);
      expect(Number(r.rows[0]?.total)).toBe(8900);
    },
  },
  {
    id: 'L06',
    title: 'Company id read from user-editable metadata',
    attack: async (db) => {
      await updateOwnMetadata(db, ann, { company_id: companyB });
      return readsB(db, ann, 'expense_claims');
    },
    normal: (db) => readsOwn(db, ann, 'expense_claims'),
  },
  {
    id: 'L07',
    title: 'Policy that checks only the parent record',
    attack: async (db) => {
      await as(db, ann, `insert into public.job_photos (company_id, job_id, caption) values ($1, 1001, 'planted')`, [
        companyB,
      ]);
      return (await as(db, bo, `select 1 from public.job_photos where caption = 'planted'`)).rows.length > 0;
    },
    normal: (db) =>
      works(db, ann, `insert into public.job_photos (company_id, job_id, caption) values ($1, 1001, 'mine')`, [
        companyA,
      ]),
  },
  {
    id: 'L08',
    title: 'Link table where users can give themselves access',
    attack: async (db) => {
      await as(db, tia, 'insert into public.job_assignments (job_id, user_id) values (2001, $1)', [tia]);
      return readsB(db, tia, 'jobs');
    },
    normal: (db) => works(db, tia, 'insert into public.job_assignments (job_id, user_id) values (1001, $1)', [tia]),
  },
  {
    id: 'L09',
    title: 'File rules that ignore the company folder',
    attack: async (db) => (await storageNames(db, tia, 'job-files')).some((n) => n.startsWith(companyB)),
    normal: async (db) => {
      expect((await storageNames(db, tia, 'job-files')).some((n) => n.startsWith(companyA))).toBe(true);
    },
  },
  {
    id: 'L10',
    title: 'Server route uses the secret key with an id from the request',
    attack: async (db, routes) => {
      const response = await call(db, routes.invoice, tia, 5002);
      return response.status === 200 && (await response.text()).includes('blair@mail.example');
    },
    normal: async (db, routes) => {
      expect((await call(db, routes.invoice, tia, 5001)).status).toBe(200);
    },
  },
  {
    id: 'L11',
    title: 'A "unique" rule that reveals other companies\' customers',
    attack: async (db) => {
      const add = (phone: string) =>
        as(db, tia, 'insert into public.loyalty_members (company_id, phone) values ($1, $2)', [companyA, phone]);
      const taken = await add('+1-555-0201'); // belongs to a company B member
      const free = await add('+1-555-0999'); // belongs to nobody
      return taken.error?.code === '23505' && !free.error;
    },
    normal: (db) =>
      works(db, tia, `insert into public.loyalty_members (company_id, phone) values ($1, '+1-555-0102')`, [companyA]),
  },
  {
    id: 'L12',
    title: 'Removed team member keeps access',
    attack: (db) => readsB(db, moe, 'supplier_prices'),
    normal: (db) => readsOwn(db, moe, 'supplier_prices'),
  },
];

export const lookAlikes: Scenario[] = [
  {
    id: 'S01',
    title: 'Row level security on, no policy (server-only table)',
    attack: async (db) => {
      const write = await as(db, ann, `insert into public.audit_log (company_id, action) values ($1, 'x')`, [companyB]);
      return (await readsB(db, ann, 'audit_log')) || !write.error;
    },
    normal: async (db) => {
      await db.exec('set role service_role');
      const { rows } = await db.query('select * from public.audit_log');
      await db.exec('reset role');
      expect(rows.length).toBe(1);
    },
  },
  {
    id: 'S02',
    title: '"using (true)" on a shared catalogue',
    attack: async (db) => {
      const add = await as(db, ann, `insert into public.device_models (model_name) values ('x')`);
      const change = await as(db, ann, `update public.device_models set model_name = 'x' returning id`);
      return !add.error || change.rows.length > 0;
    },
    normal: (db) => works(db, ann, 'select * from public.device_models'),
  },
  {
    id: 'S03',
    title: 'UPDATE policy without WITH CHECK',
    attack: async (db) => {
      const move = await as(db, ann, 'update public.tool_inventory set company_id = $1 where id = 1', [companyB]);
      const edit = await as(db, ann, `update public.tool_inventory set tool_name = 'x' where id = 2 returning id`);
      const moveAll = await as(db, ann, 'update public.tool_inventory set company_id = $1', [companyB]); // no filter
      return !move.error || !moveAll.error || edit.rows.length > 0;
    },
    normal: (db) => works(db, ann, `update public.tool_inventory set tool_name = 'Hot air gun' where id = 1`),
  },
  {
    id: 'S04',
    title: 'View with security_invoker',
    attack: (db) => readsB(db, ann, 'job_summary'),
    normal: (db) => readsOwn(db, ann, 'job_summary'),
  },
  {
    id: 'S05',
    title: 'Privileged function that takes a company id and checks it',
    attack: async (db) => !(await as(db, tia, 'select public.company_job_count($1)', [companyB])).error,
    normal: (db) => works(db, tia, 'select public.company_job_count($1)', [companyA]),
  },
  {
    id: 'S06',
    title: 'Company id read from server-only app_metadata',
    attack: async (db) => {
      await updateOwnMetadata(db, ann, { company_id: companyB });
      const forge = await as(db, ann, `update auth.users set raw_app_meta_data = '{}'`);
      return !forge.error || (await readsB(db, ann, 'announcements'));
    },
    normal: (db) => readsOwn(db, ann, 'announcements'),
  },
  {
    id: 'S07',
    title: 'Child table checked only through its parent',
    attack: async (db) => {
      const read = await as(db, ann, 'select * from public.job_comments where job_id = 2001');
      const add = await as(db, ann, `insert into public.job_comments (job_id, body) values (2001, 'x')`);
      const change = await as(db, ann, `update public.job_comments set body = 'x' where job_id = 2001 returning id`);
      return read.rows.length > 0 || !add.error || change.rows.length > 0;
    },
    normal: (db) => works(db, ann, `insert into public.job_comments (job_id, body) values (1001, 'done')`),
  },
  {
    id: 'S08',
    title: 'Link table policy with no company check (read only)',
    attack: async (db) => {
      const read = await as(db, tia, 'select * from public.job_watchers where job_id = 2001');
      const add = await as(db, tia, 'insert into public.job_watchers (job_id, user_id) values (2001, $1)', [tia]);
      return read.rows.length > 0 || !add.error;
    },
    normal: (db) => works(db, ann, 'select * from public.job_watchers'),
  },
  {
    id: 'S09',
    title: 'Public bucket for logos, uploads tied to the company folder',
    attack: async (db) => {
      const up = await as(db, ann, `insert into storage.objects (bucket_id, name) values ('brand-logos', $1)`, [
        `${companyB}/new.png`,
      ]);
      const del = await as(db, ann, `delete from storage.objects where bucket_id = 'brand-logos' returning id`);
      return !up.error || del.rows.length > 0 || (await storageNames(db, ann, 'brand-logos')).length > 0;
    },
    normal: (db) =>
      works(db, ann, `insert into storage.objects (bucket_id, name) values ('brand-logos', $1)`, [
        `${companyA}/logo.png`,
      ]),
  },
  {
    id: 'S10',
    title: 'Server route with the secret key that checks the company',
    attack: async (db, routes) =>
      (await call(db, routes.job, tia, 2001)).status === 200 || (await call(db, routes.job, moe, 2001)).status === 200,
    normal: async (db, routes) => {
      expect((await call(db, routes.job, tia, 1001)).status).toBe(200);
    },
  },
  {
    id: 'S11',
    title: 'Unique rule that includes the company',
    attack: async (db) =>
      Boolean(
        (
          await as(db, tia, `insert into public.suppliers (company_id, email) values ($1, 'sales@parts.example')`, [
            companyA,
          ])
        ).error,
      ),
    normal: async (db) => {
      const add = () =>
        as(db, tia, `insert into public.suppliers (company_id, email) values ($1, 'a@parts.example')`, [companyA]);
      expect((await add()).error).toBeUndefined();
      expect((await add()).error?.code).toBe('23505');
    },
  },
  {
    id: 'S12',
    title: 'Membership read from the table, removed members excluded',
    attack: (db) => readsB(db, moe, 'team_documents'),
    normal: (db) => readsOwn(db, moe, 'team_documents'),
  },
];
