// Turns the saved tool output into the tables, using only the rules in tools/expected.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const { items, semgrepAccessWords } = json('tools/expected.json');
const accessWords = new RegExp(semgrepAccessWords, 'i');
const slash = (p) => p.replaceAll('\\', '/');

// One shape for both tools: which item it points at, its rule name, its level, and whether
// the rule is about the planted mistake.
function splinterFindings(rows) {
  return rows
    .filter((r) => r.categories.includes('SECURITY'))
    .map((r) => {
      const object = r.metadata?.name;
      const item = items.find((i) => i.objects.includes(object));
      return { item: item?.id, object, rule: r.name, level: r.level, right: item?.splinterRightReason?.includes(r.name) ?? false };
    });
}
function semgrepFindings({ results }) {
  return results
    .filter((r) => (r.extra.metadata?.category ?? 'security') === 'security')
    .map((r) => {
      const path = slash(r.path);
      const item = items.find((i) => path.endsWith(i.file.replace(/^app\//, '')));
      return { item: item?.id, object: path, rule: r.check_id, level: r.extra.severity, right: accessWords.test(`${r.check_id} ${r.extra.message}`) };
    });
}

const tools = [
  { key: 'splinter', name: 'splinter (Supabase)', reads: 'database', parse: splinterFindings },
  { key: 'semgrep', name: 'Semgrep CE', reads: 'server-code', parse: semgrepFindings },
].map((t) => ({
  ...t,
  planted: t.parse(json(`results/raw/${t.key}-planted.json`)),
  fixed: t.parse(json(`results/raw/${t.key}-fixed.json`)),
}));

function verdict(tool, item) {
  const found = tool.planted.filter((f) => f.item === item.id);
  if (item.kind === 'safe') {
    if (found.length) return `false alarm (${[...new Set(found.map((f) => f.level))].join(', ')})`;
    return item.input === tool.reads ? 'quiet' : 'out of scope';
  }
  if (found.some((f) => f.right)) return 'caught';
  if (found.length) return 'partly';
  return item.input === tool.reads ? 'missed' : 'out of scope';
}

const summary = {};
for (const tool of tools) {
  const count = (kind, test) => items.filter((i) => i.kind === kind && test(verdict(tool, i), i)).length;
  summary[tool.key] = {
    leaksInScope: items.filter((i) => i.kind === 'leak' && i.input === tool.reads).length,
    caught: count('leak', (v) => v === 'caught'),
    partly: count('leak', (v) => v === 'partly'),
    missed: count('leak', (v) => v === 'missed'),
    outOfScope: count('leak', (v) => v === 'out of scope'),
    safeInScope: items.filter((i) => i.kind === 'safe' && i.input === tool.reads).length,
    falseAlarms: count('safe', (v) => v.startsWith('false alarm')),
    stillReportedAfterFix: items.filter((i) => i.kind === 'leak' && tool.fixed.some((f) => f.item === i.id && f.right)).map((i) => i.id),
    otherFindings: tool.planted.filter((f) => !f.item).map((f) => `${f.rule} on ${f.object} (${f.level})`),
  };
}

const row = (cells) => `| ${cells.join(' | ')} |`;
const tableFor = (kind, heading) =>
  [
    row(['#', heading, ...tools.map((t) => t.name)]),
    row(['---', '---', ...tools.map(() => '---')]),
    ...items.filter((i) => i.kind === kind).map((i) => row([i.id, i.title, ...tools.map((t) => verdict(t, i))])),
  ].join('\n');
const rules = (tool, item) => [...new Set(tool.planted.filter((f) => f.item === item.id).map((f) => `\`${f.rule}\``))];

const totals = [
  row(['Tool', 'Caught', 'Partly', 'Missed', 'Out of scope', 'False alarms']),
  row(['---', '---', '---', '---', '---', '---']),
  ...tools.map((t) => {
    const s = summary[t.key];
    return row([t.name, `${s.caught} of ${s.leaksInScope} in scope`, s.partly, s.missed, s.outOfScope, `${s.falseAlarms} of ${s.safeInScope} in scope`]);
  }),
].join('\n');

const leakTable = tableFor('leak', 'Planted leak');
const safeTable = tableFor('safe', 'Safe look-alike');
const behind = [
  row(['#', ...tools.map((t) => `${t.name}: rules that fired`)]),
  row(['---', ...tools.map(() => '---')]),
  ...items
    .filter((i) => tools.some((t) => rules(t, i).length))
    .map((i) => row([i.id, ...tools.map((t) => rules(t, i).join(', ') || '-')])),
].join('\n');
const other = tools
  .map((t) => `- ${t.name}: still reports after the fix: ${summary[t.key].stillReportedAfterFix.join(', ') || 'none'}. Security findings on the correct base app: ${summary[t.key].otherFindings.join('; ') || 'none'}.`)
  .join('\n');

const blocks = {
  'results/table.md': [totals, leakTable, safeTable, behind, other].join('\n\n'),
  totals,
  leaks: leakTable,
  safe: safeTable,
  behind: `${behind}\n\n${other}`,
};
writeFileSync('results/table.md', `${blocks['results/table.md']}\n`);
writeFileSync('results/summary.json', `${JSON.stringify(summary, null, 2)}\n`);
for (const file of ['README.md', 'RESULTS.md']) {
  let text = readFileSync(file, 'utf8');
  for (const [name, body] of Object.entries(blocks)) {
    text = text.replace(new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(<!-- ${name}:end -->)`), (_, a, b) => `${a}\n${body}\n${b}`);
  }
  writeFileSync(file, text);
}
console.log(totals);
