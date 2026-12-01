#!/usr/bin/env node
// ie/build-portals.mjs: generate portals.yml for Ireland.
//
// career-ops-ie, fork-local. Inputs:
//   ie/data/resolution.json   employers verified by ie/resolve-ie-employers.mjs
//   ie/manual-entries.yml     hand-curated entries (special providers, public sector, boards)
//   config/profile.yml        toggles: location.include_northern_ireland,
//                             location.include_remote_emea, target_roles.primary (titles)
// Outputs:
//   --template  → ie/templates/portals.ie.yml (committed; default toggles, broad titles)
//   default     → {DATA_ROOT}/portals.yml (user layer; refuses to overwrite without --force)
//
//   node ie/build-portals.mjs [--force] [--template] [--titles "A,B"] [--ni] [--emea] [--stdout]
//
// Only employers with status "verified" (>= 1 live posting in Ireland when
// probed) are enabled. A board that answered but showed no Irish posting is
// written disabled, so the owner can switch it on without re-resolving.

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { isMainModule } from '../lib/is-main-module.mjs';
import * as yaml from 'js-yaml';
import { loadYaml } from '../lib/yaml-document.mjs';
import { getCareerOpsRoot, getProfilePath } from '../path-resolver.mjs';
import { renameSyncWithRetry } from '../lib/rename-retry.mjs';
import { IE_CITIES, IE_COUNTIES, IE_BARE_COUNTIES, NI_PLACES } from './ie-locations.mjs';

const IE_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(IE_DIR);
const DATA_ROOT = getCareerOpsRoot();
const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };

// Broad default title keywords: a starting point only. The owner narrows them
// to their target roles (onboarding, or --titles). Not a guess about the owner.
export const DEFAULT_TITLES = [
  'Engineer', 'Developer', 'Software', 'Data', 'Analyst', 'Scientist', 'Architect',
  'DevOps', 'SRE', 'Cloud', 'Security', 'Machine Learning', 'AI', 'ML', 'QA',
  'Test', 'Product', 'Programme', 'Program', 'Consultant', 'Graduate', 'Intern',
];

function readProfile() {
  const p = getProfilePath(DATA_ROOT);
  if (!existsSync(p)) return {};
  try { return loadYaml(readFileSync(p, 'utf8')) || {}; } catch { return {}; }
}

function profileTitles(profile) {
  const list = profile?.target_roles?.primary;
  if (!Array.isArray(list)) return null;
  const real = list.filter((t) => typeof t === 'string' && t.trim() && !/todo/i.test(t));
  return real.length ? real : null;
}

export function locationFilter({ ni = false, emea = false } = {}) {
  const cities = [...new Set([...IE_CITIES, ...IE_COUNTIES, ...IE_BARE_COUNTIES])];
  const allow = ['Ireland', 'Republic of Ireland', 'IRL', 'Remote - Ireland', 'Remote, Ireland', ...cities];
  const block = [];
  if (ni) allow.push(...NI_PLACES);
  else block.push(...NI_PLACES);
  if (emea) allow.push('EMEA', 'Europe', 'European Union', 'Remote - EMEA', 'Remote - Europe');
  return {
    // Irish places rescue a multi-location posting ("London; Dublin") from block.
    always_allow: cities,
    allow,
    block,
    // Same-name places abroad. block_hard beats always_allow.
    block_hard: ['Dublin, OH', 'Dublin, Ohio', 'Dublin, CA', 'Dublin, California', 'Dublin, GA', 'Dublin, Georgia', 'Dublin, VA', 'Dublin, PA', 'Dublin, TX', 'Limerick, PA', 'Waterford, MI', 'Waterford, CT', 'Shannon, GA', 'Ohio', 'California'],
    // A "Remote" title must not rescue a posting located elsewhere.
    remote_title_fallback: false,
  };
}

function loadExampleByUrl() {
  try {
    const doc = loadYaml(readFileSync(join(ROOT, 'templates', 'portals.example.yml'), 'utf8')) || {};
    return new Map((doc.tracked_companies || []).filter((e) => e?.careers_url).map((e) => [e.careers_url, e]));
  } catch { return new Map(); }
}

function fill(value, ctx) {
  if (value === '{{titles}}') return ctx.titles;
  if (value === '{{titles5}}') return ctx.titles.slice(0, 5);
  if (value === '{{remote_emea}}') return ctx.emea;
  if (Array.isArray(value)) return value.map((v) => fill(v, ctx));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v, ctx)]));
  }
  return value;
}

export function buildPortals({ resolution, manual, titles, ni, emea, exampleByUrl = loadExampleByUrl() }) {
  const ctx = { titles, emea };
  const tracked = [];
  const urls = new Set();
  for (const e of manual.tracked_companies || []) {
    const entry = fill(e, ctx);
    tracked.push(entry);
    if (entry.careers_url) urls.add(entry.careers_url);
  }
  const manualNames = new Set((manual.tracked_companies || []).map((e) => e.name.toLowerCase()));
  const resolved = [];
  for (const r of resolution?.results || []) {
    if (manualNames.has(r.name.toLowerCase())) continue;
    // A slug guessed by discover-ats that shows no Irish posting is as likely
    // to be another company with the same name (seen: "Google" → a 1-job
    // Breezy board), so only verified guesses are written.
    const goodBoards = (r.boards || []).filter((b) => !b.error && b.total > 0 && (b.ie > 0 || b.via !== 'discover-ats'));
    if (!goodBoards.length) continue;
    // Prefer the board with the most Irish postings; keep one board per employer
    // unless two different boards both list Irish roles.
    // One board reached through two URLs (a branded careers page and the ATS
    // board URL) answers with the same counts: keep one, preferring the
    // branded page (templates/portals.example.yml convention).
    const byBoard = new Map();
    for (const b of goodBoards) {
      const key = `${b.provider}:${b.total}:${b.ie}`;
      const prev = byBoard.get(key);
      if (!prev || (prev.via !== 'portals.example' && b.via === 'portals.example')) byBoard.set(key, b);
    }
    const sorted = [...byBoard.values()].sort((a, b) => (b.ie || 0) - (a.ie || 0));
    const keep = sorted.filter((b, i) => i === 0 || b.ie > 0);
    for (const b of keep) {
      if (urls.has(b.careers_url)) continue;
      urls.add(b.careers_url);
      const verified = b.ie > 0;
      const entry = { name: keep.length > 1 ? `${r.name} (${b.provider})` : r.name, careers_url: b.careers_url };
      // A board taken from templates/portals.example.yml keeps that entry's own
      // provider settings (explicit provider, phenom/amazon/… blocks, api).
      const ex = exampleByUrl?.get(b.careers_url);
      if (ex) {
        for (const [k, v] of Object.entries(ex)) {
          if (!['name', 'notes', 'enabled', 'careers_url'].includes(k)) entry[k] = v;
        }
      }
      if (b.api) entry.api = b.api;
      // Big Lever boards return one JSON body over the 10 MB default cap.
      if (b.provider === 'lever' && b.total > 500) entry.max_response_mb = 30;
      if (b.provider === 'workday') entry.max_pages = 60;
      const how = b.via?.startsWith('registry') ? 'employer registry' : b.via === 'discover-ats' ? 'slug discovery' : 'portals.example';
      entry.notes = verified
        ? `career-ops-ie: ${r.sector}. Verified ${resolution.generated.slice(0, 10)}: ${b.ie} of ${b.total} postings in Ireland (${b.provider}, via ${how}).`
        : `career-ops-ie: ${r.sector}. Board answered (${b.total} postings, ${b.provider}) but none in Ireland when probed ${resolution.generated.slice(0, 10)}${b.noLocation === b.total ? ' — board exposes no locations' : ''}.`;
      entry.enabled = verified;
      resolved.push({ entry, verified, sector: r.sector });
    }
  }
  resolved.sort((a, b) => (a.sector + a.entry.name).localeCompare(b.sector + b.entry.name));
  let lastSector = null;
  const trackedOut = [...tracked];
  for (const { entry, sector } of resolved) {
    if (sector !== lastSector) { entry.__section = sector; lastSector = sector; }
    trackedOut.push(entry);
  }
  return {
    title_filter: { positive: titles, negative: [] },
    location_filter: locationFilter({ ni, emea }),
    tracked_companies: trackedOut,
    job_boards: (manual.job_boards || []).map((e) => fill(e, ctx)),
    stats: {
      manual: tracked.length,
      verified: resolved.filter((r) => r.verified).length,
      disabled: resolved.filter((r) => !r.verified).length,
    },
  };
}

function render(p, { titlesFrom, ni, emea, generated }) {
  const header = `# portals.yml: career-ops-ie (Ireland). GENERATED by ie/build-portals.mjs.
#
# Regenerate after changing toggles or titles:
#   node ie/build-portals.mjs --force [--titles "Role A,Role B"] [--ni] [--emea]
# Hand edits survive only until the next --force. Add your own companies to
# ie/manual-entries.yml (fork-local) or below the generated list.
#
# Employer data: ${generated}. ${p.stats.verified} employers verified hiring in Ireland,
# ${p.stats.manual} hand-curated entries, ${p.stats.disabled} boards kept disabled (no Irish
# posting when probed). Northern Ireland: ${ni ? 'ON' : 'off'}. Remote-EMEA: ${emea ? 'ON' : 'off'}.
# Title keywords from: ${titlesFrom}.
# Schema and every option: templates/portals.example.yml.
`;
  const titleNote = titlesFrom.startsWith('built-in')
    ? '# TODO(owner): narrow title_filter.positive to your target roles (or set\n# target_roles.primary in config/profile.yml and rerun with --force).\n'
    : '';
  const dump = (obj) => yaml.dump(obj, { lineWidth: 120, noRefs: true, quotingType: '"' });
  let out = header + '\n' + titleNote + dump({ title_filter: p.title_filter }) + '\n';
  out += '# Irish places pass; NI and Remote-EMEA follow the toggles above.\n' + dump({ location_filter: p.location_filter }) + '\n';
  out += 'tracked_companies:\n';
  for (const e of p.tracked_companies) {
    const { __section, ...entry } = e;
    if (__section) out += `\n  # ── ${__section} ──\n`;
    out += dump([entry]).replace(/^/gm, '  ').replace(/\s+$/, '') + '\n';
  }
  out += '\n' + dump({ job_boards: p.job_boards });
  return out;
}

async function main() {
  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    // Usage = this file's header comment.
    const src = readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n');
    console.log(src.slice(1).filter((l) => l.startsWith('//')).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    process.exit(0);
  }
  const resolutionPath = join(IE_DIR, 'data', 'resolution.json');
  const resolution = existsSync(resolutionPath) ? JSON.parse(readFileSync(resolutionPath, 'utf8')) : { results: [], generated: 'never' };
  const manual = loadYaml(readFileSync(join(IE_DIR, 'manual-entries.yml'), 'utf8')) || {};
  const template = has('--template');
  const profile = template ? {} : readProfile();
  const loc = profile.location || {};
  const ni = has('--ni') || (!template && loc.include_northern_ireland === true);
  const emea = has('--emea') || (!template && loc.include_remote_emea === true);
  let titles;
  let titlesFrom;
  if (opt('--titles')) { titles = opt('--titles').split(',').map((s) => s.trim()).filter(Boolean); titlesFrom = '--titles flag'; }
  else if (profileTitles(profile)) { titles = profileTitles(profile); titlesFrom = 'config/profile.yml target_roles.primary'; }
  else { titles = DEFAULT_TITLES; titlesFrom = 'built-in broad defaults'; }
  const p = buildPortals({ resolution, manual, titles, ni, emea });
  const text = render(p, { titlesFrom, ni, emea, generated: resolution.generated });
  if (has('--stdout')) { process.stdout.write(text); return; }
  const dest = template ? join(IE_DIR, 'templates', 'portals.ie.yml') : join(DATA_ROOT, 'portals.yml');
  if (!template && existsSync(dest) && !has('--force')) {
    console.error(`portals.yml exists; pass --force to regenerate it (${dest})`);
    process.exit(2);
  }
  writeFileSync(`${dest}.tmp`, text);
  renameSyncWithRetry(`${dest}.tmp`, dest);
  console.log(JSON.stringify({ written: dest, ...p.stats, titlesFrom, ni, emea }));
}

if (isMainModule(import.meta.url)) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
