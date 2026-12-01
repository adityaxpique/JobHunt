#!/usr/bin/env node
// ie/resolve-ie-employers.mjs: resolve Irish employer candidates to scannable
// ATS boards and verify that each currently lists a posting in Ireland.
//
// career-ops-ie, fork-local. Zero LLM, zero auth, public ATS endpoints only,
// through the same providers/ layer scan.mjs uses (so the same user agent,
// SSRF guard, timeouts and response caps apply).
//
//   1. Look each candidate (and its aliases) up in the employer registry
//      (employers/boards/**.ndjson) and in templates/portals.example.yml.
//   2. Candidates with no known board go to discover-ats.mjs (slug probing,
//      preview mode, writes nothing) when --discover is passed.
//   3. Every board is fetched once via its provider; postings are classified
//      with ie/ie-locations.mjs. A board "verifies" when >= 1 posting is in
//      the Republic of Ireland.
//
// Politeness: at most --concurrency boards in flight (default 4), at most one
// request stream per ATS host at a time, a delay between boards on the same
// host, Workday capped at --workday-pages pages. A board that answers 429 or
// a block stops that host for the rest of the run.
//
// Output: ie/data/resolution.json (public facts only: names, board URLs,
// counts). Read by ie/build-portals.mjs and docs/IE_COVERAGE.md generation.
//
// Usage:
//   node ie/resolve-ie-employers.mjs [--discover] [--only "Name,Name"] [--concurrency 4]
//                                     [--workday-pages 15] [--out ie/data/resolution.json] [--merge]
//   --merge   replace only the companies probed in this run (used with --only)

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { isMainModule } from '../lib/is-main-module.mjs';
import { execFileSync } from 'child_process';
import { loadYaml } from '../lib/yaml-document.mjs';
import { loadProviders, resolveProvider } from '../providers/_registry.mjs';
import { makeHttpCtx } from '../providers/_http.mjs';
import { isIrishJob, classifyLocation } from './ie-locations.mjs';

const IE_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(IE_DIR);

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : dflt;
};
const CONCURRENCY = Number(opt('--concurrency', 4));
const WORKDAY_PAGES = Number(opt('--workday-pages', 15));
const OUT = join(ROOT, opt('--out', 'ie/data/resolution.json'));
const ONLY = opt('--only', '') ? new Set(opt('--only', '').split(',').map((s) => norm(s))) : null;
const CANDIDATES = join(ROOT, opt('--in', 'ie/employers-candidates.yml'));
const DISCOVER = flag('--discover');
const SAME_HOST_DELAY_MS = 750;

function norm(s) {
  return String(s || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\b(inc|ltd|limited|plc|llc|group|holdings|corp|corporation|co|company|the)\b\.?/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function loadRegistry() {
  const byName = new Map();
  const base = join(ROOT, 'employers', 'boards');
  for (const ats of readdirSync(base)) {
    const dir = join(base, ats);
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.ndjson')) continue;
      for (const line of readFileSync(join(dir, f), 'utf8').split('\n')) {
        if (!line.trim()) continue;
        let row;
        try { row = JSON.parse(line); } catch { continue; }
        if (row.retired) continue;
        const k = norm(row.name);
        if (!byName.has(k)) byName.set(k, []);
        byName.get(k).push(row);
      }
    }
  }
  return byName;
}

function loadExamplePortals() {
  const doc = loadYaml(readFileSync(join(ROOT, 'templates', 'portals.example.yml'), 'utf8')) || {};
  const byName = new Map();
  for (const e of doc.tracked_companies || []) {
    if (!e?.name || !e.careers_url) continue;
    if (e.scan_method === 'websearch') continue;
    const k = norm(e.name);
    if (!byName.has(k)) byName.set(k, []);
    byName.get(k).push(e);
  }
  return byName;
}

function hostOf(url) {
  try { return new URL(url).hostname; } catch { return 'unknown'; }
}

// One slot per API host, so two boards on boards-api.greenhouse.io never run
// at the same time and each waits SAME_HOST_DELAY_MS after the previous one.
const hostChains = new Map();
const blockedHosts = new Set();
function onHost(host, fn) {
  const prev = hostChains.get(host) || Promise.resolve();
  const next = prev.then(async () => {
    if (blockedHosts.has(host)) return { error: `host ${host} stopped for this run (earlier 429/block)` };
    const r = await fn();
    await new Promise((res) => setTimeout(res, SAME_HOST_DELAY_MS));
    return r;
  });
  hostChains.set(host, next.catch(() => {}));
  return next;
}

async function probeBoard(entry, providers) {
  const resolved = resolveProvider(entry, providers);
  if (!resolved || resolved.error || !resolved.provider) {
    return { error: resolved?.error || 'no provider claims this URL' };
  }
  const provider = resolved.provider;
  const apiHost = hostOf(resolved.url || entry.api || entry.careers_url);
  return onHost(apiHost, async () => {
    const ctx = { ...makeHttpCtx(), includeUndated: true };
    const e = provider.id === 'workday' ? { ...entry, max_pages: WORKDAY_PAGES } : entry;
    try {
      const jobs = await provider.fetch(e, ctx);
      const list = Array.isArray(jobs) ? jobs : [];
      let ie = 0, ni = 0, noLocation = 0;
      const ieSamples = [];
      for (const j of list) {
        const hasLoc = Boolean(j.location || (j.locations && j.locations.length) || j.country);
        if (!hasLoc) noLocation++;
        if (isIrishJob(j)) {
          ie++;
          if (ieSamples.length < 3) ieSamples.push({ title: j.title, location: j.location });
        } else if (classifyLocation([j.location, ...(j.locations || [])]).ni) ni++;
      }
      return { provider: provider.id, total: list.length, ie, ni, noLocation, ieSamples };
    } catch (err) {
      const status = err?.status;
      if (status === 429 || status === 403) blockedHosts.add(apiHost);
      return { provider: provider.id, error: String(err?.message || err).split('\n')[0].slice(0, 200), status };
    }
  });
}

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.max(1, n) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return out;
}

function runDiscover(names) {
  if (!names.length) return new Map();
  const tmp = join(IE_DIR, 'data', '.discover-input.yml');
  const yml = 'companies:\n' + names.map((c) =>
    `  - name: ${JSON.stringify(c.name)}${c.website ? `\n    website: ${JSON.stringify(c.website)}` : ''}`).join('\n') + '\n';
  writeFileSync(tmp, yml);
  let out = '';
  try {
    out = execFileSync(process.execPath, [join(ROOT, 'discover-ats.mjs'), '--in', tmp], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      // Point discover at a scratch portals file so its duplicate check never
      // reads (and --write is never passed, so it never writes) the live one.
      env: { ...process.env, CAREER_OPS_PORTALS: join(IE_DIR, 'data', '.discover-portals.yml') },
      timeout: 30 * 60 * 1000,
    });
  } catch (err) {
    out = String(err.stdout || '');
  }
  const map = new Map();
  try {
    const json = JSON.parse(out.slice(out.indexOf('{')));
    for (const r of json.resolved || json.pendingEntries || []) {
      const name = r.name || r.entry?.name;
      const url = r.careers_url || r.entry?.careers_url;
      if (name && url) map.set(norm(name), [{ careers_url: url, api: r.api || r.entry?.api, via: 'discover-ats' }]);
    }
  } catch { /* unparseable: every name stays unresolved */ }
  return map;
}

async function main() {
  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    // Usage = this file's header comment.
    const src = readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n');
    console.log(src.slice(1).filter((l) => l.startsWith('//')).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    process.exit(0);
  }
  mkdirSync(join(IE_DIR, 'data'), { recursive: true });
  const cand = loadYaml(readFileSync(CANDIDATES, 'utf8'));
  const seen = new Set();
  const companies = [];
  for (const c of cand.companies || []) {
    const k = norm(c.name);
    if (seen.has(k)) continue;
    seen.add(k);
    if (ONLY && !ONLY.has(k)) continue;
    companies.push(c);
  }
  const registry = loadRegistry();
  const example = loadExamplePortals();
  const providers = await loadProviders(join(ROOT, 'providers'));

  // Step 1: known boards.
  const boardsFor = new Map();
  for (const c of companies) {
    const keys = [c.name, ...(c.aliases || [])].map(norm);
    const boards = [];
    for (const h of c.boards || []) {
      const hint = typeof h === 'string' ? { careers_url: h } : h;
      if (hint?.careers_url) boards.push({ ...hint, via: 'hint' });
    }
    for (const k of keys) {
      for (const r of registry.get(k) || []) boards.push({ careers_url: r.careers_url, via: `registry:${r.ats}` });
      for (const e of example.get(k) || []) boards.push({ careers_url: e.careers_url, api: e.api, provider: e.provider, via: 'portals.example' });
    }
    const uniq = [];
    const urls = new Set();
    for (const b of boards) {
      if (urls.has(b.careers_url)) continue;
      urls.add(b.careers_url);
      uniq.push(b);
    }
    boardsFor.set(c.name, uniq);
  }

  // Step 2: discovery for the rest.
  if (DISCOVER) {
    const missing = companies.filter((c) => boardsFor.get(c.name).length === 0);
    console.error(`discover-ats: probing ${missing.length} companies with no known board…`);
    const found = runDiscover(missing);
    for (const c of missing) {
      const hit = found.get(norm(c.name));
      if (hit) boardsFor.set(c.name, hit);
    }
  }

  // Step 3: verify each board.
  const tasks = [];
  for (const c of companies) for (const b of boardsFor.get(c.name)) tasks.push({ c, b });
  console.error(`probing ${tasks.length} boards for ${companies.length} companies…`);
  let done = 0;
  const probes = await pool(tasks, CONCURRENCY, async ({ c, b }) => {
    const entry = { name: c.name, careers_url: b.careers_url, ...(b.api ? { api: b.api } : {}), ...(b.provider ? { provider: b.provider } : {}) };
    const r = await probeBoard(entry, providers);
    done++;
    if (done % 25 === 0) console.error(`  ${done}/${tasks.length}`);
    return { name: c.name, board: b, result: r };
  });

  const results = companies.map((c) => {
    const boards = probes.filter((p) => p.name === c.name).map((p) => ({ ...p.board, ...p.result }));
    const verified = boards.filter((b) => b.ie > 0);
    let status;
    if (verified.length) status = 'verified';
    else if (!boards.length) status = 'unresolved';
    else if (boards.every((b) => b.error)) status = 'error';
    else if (boards.some((b) => b.total > 0 && b.noLocation === b.total)) status = 'no-location-data';
    else if (boards.some((b) => b.total > 0)) status = 'no-irish-postings';
    else status = 'empty';
    return { name: c.name, sector: c.sector || 'other', website: c.website, status, boards };
  });

  let finalResults = results;
  if (flag('--merge') && existsSync(OUT)) {
    // Replace only the companies probed this run; keep every other row. A
    // re-probe never downgrades a row that was already verified.
    const prev = JSON.parse(readFileSync(OUT, 'utf8'));
    const byName = new Map(prev.results.map((r) => [r.name, r]));
    for (const r of results) {
      const old = byName.get(r.name);
      if (old && old.status === 'verified' && r.status !== 'verified') continue;
      byName.set(r.name, r);
    }
    finalResults = [...byName.values()];
  }
  // Keep a copy of the previous file: a bad run must never cost the last good one.
  if (existsSync(OUT)) writeFileSync(`${OUT}.bak`, readFileSync(OUT));
  const summary = finalResults.reduce((acc, r) => ((acc[r.status] = (acc[r.status] || 0) + 1), acc), {});
  writeFileSync(OUT, JSON.stringify({ generated: new Date().toISOString(), summary, results: finalResults }, null, 2) + '\n');
  console.log(JSON.stringify(summary));
}

if (isMainModule(import.meta.url)) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
