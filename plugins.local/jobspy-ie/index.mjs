// @ts-check
// plugins.local/jobspy-ie: personal, opt-in, low-volume aggregator search for Ireland.
// career-ops-ie, fork-local. OFF by default; see README.md for risks and setup.
//
// Runs the Python helper (jobspy_ie.py) inside this plugin's own venv
// (.venv), reads its JSON lines, maps them to career-ops Jobs and RETURNS them;
// the engine applies the scanner's filters, scan-history dedup and the
// pipeline writer. Network egress happens in the helper (python-jobspy), not
// through ctx.fetch, so manifest.allowedHosts is empty: this plugin runs with
// the owner's own trust like anything in plugins.local/ (plugins/README.md).
//
// Never: a login, a cookie, a proxy, a retry against a block. One run per day
// by default (settings.runs_per_day, max 3).

import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadYaml } from '../../lib/yaml-document.mjs';
import { getProfilePath } from '../../path-resolver.mjs';
import { resolveSettings, mapRecord, employerKeysFromScanHistory, dedupePreferEmployer, checkRunGate } from './_helpers.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const STATE_FILE = join('data', 'jobspy-ie-state.json');

function venvPython() {
  const win = join(HERE, '.venv', 'Scripts', 'python.exe');
  const nix = join(HERE, '.venv', 'bin', 'python');
  return existsSync(win) ? win : existsSync(nix) ? nix : null;
}

function readText(p) {
  try { return readFileSync(p, 'utf8'); } catch { return ''; }
}

/** @param {any} settings @param {(m: string) => void} log */
function runHelper(settings, log) {
  const py = venvPython();
  if (!py) throw new Error('jobspy-ie: no venv found. Run: python -m venv plugins.local/jobspy-ie/.venv && plugins.local/jobspy-ie/.venv/Scripts/pip install -r plugins.local/jobspy-ie/requirements.txt (see README.md)');
  return new Promise((resolve, reject) => {
    const child = spawn(py, ['-I', join(HERE, 'jobspy_ie.py')], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    const records = [];
    let buf = '';
    child.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line) continue;
        try {
          const rec = JSON.parse(line);
          if (rec.type === 'job') records.push(rec);
          else if (rec.type === 'site_stopped') log(`jobspy-ie: ${rec.site} stopped for this run (${rec.reason})`);
          else if (rec.type === 'search_done') log(`jobspy-ie: ${rec.site} "${rec.term}" @ ${rec.location}: ${rec.count}`);
          else if (rec.type === 'search_error') log(`jobspy-ie: ${rec.site} "${rec.term}" error: ${rec.reason}`);
          else if (rec.type === 'fatal') log(`jobspy-ie: ${rec.reason}`);
        } catch { /* ignore non-JSON noise */ }
      }
    });
    let err = '';
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0 && !records.length) reject(new Error(`jobspy-ie helper exited ${code}: ${err.slice(-400)}`));
      else resolve(records);
    });
    child.stdin.end(JSON.stringify(settings));
  });
}

export default {
  async ingest(ctx) {
    const log = (m) => (typeof ctx?.log === 'function' ? ctx.log(m) : console.error(m));
    const dataRoot = ctx?.dataRoot || process.cwd();
    let profile = {};
    try { profile = loadYaml(readText(getProfilePath(dataRoot))) || {}; } catch { profile = {}; }
    const settings = resolveSettings(ctx?.settings || {}, profile);
    if (!settings.search_terms.length) {
      throw new Error('jobspy-ie: no search terms. Set target_roles.primary in config/profile.yml or search_terms in config/plugins.yml');
    }
    const statePath = join(dataRoot, STATE_FILE);
    let state = {};
    try { state = JSON.parse(readText(statePath) || '{}'); } catch { state = {}; }
    const today = new Date().toISOString().slice(0, 10);
    const gate = checkRunGate(state, settings.runs_per_day, today);
    if (!gate.allowed && !ctx?.settings?.force) {
      log(`jobspy-ie: already ran ${settings.runs_per_day}x today; skipping (settings.runs_per_day)`);
      return [];
    }
    log(`jobspy-ie: ${settings.sites.join(', ')} × ${settings.search_terms.length} terms × ${settings.locations.length} locations, ${settings.results_wanted} results each, last ${settings.hours_old}h`);
    if (ctx?.dryRun) return [];
    const records = await runHelper(settings, log);
    if (!ctx?.dryRun) {
      mkdirSync(dirname(statePath), { recursive: true });
      writeFileSync(statePath, JSON.stringify(gate.state));
    }
    const employerKeys = employerKeysFromScanHistory(readText(join(dataRoot, 'data', 'scan-history.tsv')));
    const { jobs, droppedForEmployer } = dedupePreferEmployer(records.map(mapRecord), employerKeys);
    log(`jobspy-ie: ${records.length} results → ${jobs.length} new (${droppedForEmployer} already on an employer board)`);
    return jobs.map(({ aggregatorUrl, ...job }) => job);
  },
};
