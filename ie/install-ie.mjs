#!/usr/bin/env node
// ie/install-ie.mjs: copy the career-ops-ie templates into the user layer.
//
// Never overwrites an existing file unless --force names it (--force=all for
// every file). Personal data is never written: the templates hold only Ireland
// defaults and TODO(owner) placeholders. Paths resolve through career-ops'
// data root (path-resolver.mjs), so a split data directory works too.
//
//   node ie/install-ie.mjs                 # install whatever is missing
//   node ie/install-ie.mjs --dry-run       # show what would be written
//   node ie/install-ie.mjs --force=portals # regenerate portals.yml only
//
// portals.yml is produced by ie/build-portals.mjs (location toggles from
// config/profile.yml), not copied verbatim.

import { existsSync, copyFileSync, mkdirSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';
import { getCareerOpsRoot } from '../path-resolver.mjs';

const IE_DIR = dirname(fileURLToPath(import.meta.url));
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1).filter((l) => l.startsWith('//')).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(0);
}
const CODE_ROOT = dirname(IE_DIR);
const DATA_ROOT = getCareerOpsRoot();
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const forceArg = (args.find((a) => a.startsWith('--force=')) || '').slice('--force='.length);
const forced = (key) => forceArg === 'all' || forceArg.split(',').includes(key);

const COPIES = [
  { key: 'profile', from: 'templates/profile.ie.yml', to: 'config/profile.yml' },
  { key: 'custom', from: 'templates/_custom.ie.md', to: 'modes/_custom.md' },
  { key: 'cv-facts', from: 'templates/cv-facts.ie.json', to: 'config/cv-facts.json' },
];

const report = { written: [], kept: [] };
for (const c of COPIES) {
  const dest = join(DATA_ROOT, c.to);
  if (existsSync(dest) && !forced(c.key)) { report.kept.push(c.to); continue; }
  if (!dryRun) {
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(IE_DIR, c.from), dest);
  }
  report.written.push(c.to);
}

const portals = join(DATA_ROOT, 'portals.yml');
if (existsSync(portals) && !forced('portals')) {
  report.kept.push('portals.yml');
} else {
  if (!dryRun) {
    execFileSync(process.execPath, [join(IE_DIR, 'build-portals.mjs'), '--force'], { cwd: CODE_ROOT, stdio: 'inherit' });
  }
  report.written.push('portals.yml');
}

console.log(JSON.stringify({ dryRun, dataRoot: DATA_ROOT, ...report }, null, 2));
