import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: { '@supabase/supabase-js': fileURLToPath(new URL('./shim/supabase-js.ts', import.meta.url)) },
  },
  test: {
    env: { SUPABASE_URL: 'http://demo.local', SUPABASE_SERVICE_ROLE_KEY: 'not-a-real-key' },
    maxWorkers: 1,
    minWorkers: 1,
    testTimeout: 30_000,
  },
});
