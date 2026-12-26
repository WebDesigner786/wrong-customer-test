// Downloads the two tools into this folder only (.tools/ and .venv/). Nothing is installed system-wide.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const { splinter, semgrep } = JSON.parse(readFileSync('tools/versions.json', 'utf8'));
const run = (command, args) => execFileSync(command, args, { stdio: 'inherit' });

mkdirSync('.tools/rules', { recursive: true });
if (!existsSync('.tools/splinter')) run('git', ['clone', '--quiet', splinter.repo, '.tools/splinter']);
run('git', ['-C', '.tools/splinter', 'checkout', '--quiet', splinter.commit]);

const python = process.platform === 'win32' ? 'python' : 'python3';
const venvPython = process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python';
if (!existsSync(venvPython)) run(python, ['-m', 'venv', '.venv']);
run(venvPython, ['-m', 'pip', 'install', '--quiet', '--disable-pip-version-check', `semgrep==${semgrep.version}`]);

for (const pack of semgrep.packs) {
  const file = `.tools/rules/${pack.replace('p/', '')}.yml`;
  if (!existsSync(file)) {
    const response = await fetch(`https://semgrep.dev/c/${pack}`);
    if (!response.ok) throw new Error(`Could not download ${pack}: ${response.status}`);
    writeFileSync(file, await response.text());
  }
  console.log(pack, 'sha256', createHash('sha256').update(readFileSync(file)).digest('hex'));
}
