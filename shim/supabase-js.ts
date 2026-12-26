// A very small stand-in for @supabase/supabase-js, enough for the two server routes.
// It imitates the service (secret) key: queries run as service_role, which skips row level security.
// The "token" is simply the user id. Real Supabase verifies a signed token instead.
import type { PGlite } from '@electric-sql/pglite';

let backend: PGlite;
export const useBackend = (db: PGlite) => {
  backend = db;
};

type Row = Record<string, unknown>;

class Query {
  private columns = '*';
  private filters: string[] = [];
  private values: unknown[] = [];
  private readonly table: string;

  constructor(table: string) {
    this.table = table;
  }
  select(columns: string) {
    this.columns = columns;
    return this;
  }
  eq(column: string, value: unknown) {
    this.values.push(value);
    this.filters.push(`${column} = $${this.values.length}`);
    return this;
  }
  is(column: string, _value: null) {
    this.filters.push(`${column} is null`);
    return this;
  }
  async maybeSingle(): Promise<{ data: Row | null }> {
    const where = this.filters.length ? ` where ${this.filters.join(' and ')}` : '';
    await backend.exec('set role service_role');
    try {
      const { rows } = await backend.query<Row>(`select ${this.columns} from public.${this.table}${where}`, this.values);
      return { data: rows[0] ?? null };
    } finally {
      await backend.exec('reset role');
    }
  }
}

export function createClient(_url: string, _serviceKey: string) {
  return {
    from: (table: string) => new Query(table),
    auth: {
      async getUser(token: string) {
        const { rows } = await backend.query<{ id: string }>('select id from auth.users where id::text = $1', [token]);
        return { data: { user: rows[0] ?? null } };
      },
    },
  };
}
