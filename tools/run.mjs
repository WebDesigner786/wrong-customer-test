// Runs each tool once on the planted app and once on the fixed app, and saves what it printed.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createDb } from '../lib/db.ts';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const { semgrep } = JSON.parse(readFileSync('tools/versions.json', 'utf8'));
const everyLeak = JSON.parse(readFileSync('tools/expected.json', 'utf8'))
  .items.filter((i) => i.kind === 'leak')
  .map((i) => i.id);
const save = (name, data) => writeFileSync(`results/raw/${name}.json`, `${JSON.stringify(data, null, 2)}\n`);
mkdirSync('results/raw', { recursive: true });

async function splinter(name, fixed) {
  const db = await createDb({ leaks: everyLeak, fixed });
  const results = await db.exec(`begin;\n${readFileSync('.tools/splinter/splinter.sql', 'utf8')};\ncommit;`);
  const table = results.find((r) => r.fields.some((f) => f.name === 'cache_key'));
  if (!table) throw new Error('splinter returned no result table');
  save(name, table.rows);
  await db.close();
  console.log(name, table.rows.length, 'findings');
}

const brief = ({ check_id, path, start, extra }) => ({ check_id, path, line: start.line, severity: extra.severity });

function scan(name, target) {
  const bin = process.platform === 'win32' ? '.venv/Scripts/semgrep.exe' : '.venv/bin/semgrep';
  const args = ['scan', '--json', '--quiet', '--metrics=off', '--disable-version-check', '--no-rewrite-rule-ids', '--jobs=1'];
  for (const pack of semgrep.packs) args.push('--config', `.tools/rules/${pack.replace('p/', '')}.yml`);
  const out = execFileSync(bin, [...args, target], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, PYTHONUTF8: '1' },
  });
  const { version, results, errors, paths } = JSON.parse(out);
  // The control only proves that the rules work, so it keeps no rule texts (Semgrep's rules have their own licence).
  const kept = name === 'semgrep-control' ? results.map(brief) : results;
  save(name, { version, results: kept, errors, scanned: paths.scanned });
  console.log(name, results.length, 'findings,', paths.scanned.length, 'files,', errors.length, 'errors');
}

// Control: prove Semgrep and its rules really work here before trusting a quiet result.
scan('semgrep-control', 'tools/canary.ts');
if (!JSON.parse(readFileSync('results/raw/semgrep-control.json', 'utf8')).results.length) {
  throw new Error('Semgrep reported nothing on the unsafe control file');
}

await splinter('splinter-planted', false);
await splinter('splinter-fixed', true);

rmSync('.tools/fixed', { recursive: true, force: true });
cpSync('app', '.tools/fixed/app', { recursive: true });
cpSync('fixes/api', '.tools/fixed/app/api', { recursive: true });
scan('semgrep-planted', 'app');
// .tools is ignored by git, and Semgrep skips ignored files, so the fixed copy is scanned by path.
cpSync('.tools/fixed/app', 'results/fixed-app', { recursive: true });
try {
  scan('semgrep-fixed', 'results/fixed-app');
} finally {
  rmSync('results/fixed-app', { recursive: true, force: true });
}
