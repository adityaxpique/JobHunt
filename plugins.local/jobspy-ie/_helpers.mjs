// plugins.local/jobspy-ie/_helpers.mjs: pure helpers for the jobspy-ie plugin.
// career-ops-ie, fork-local. No I/O except where a function takes text in.
// Tested by tests/ie-jobspy-plugin.test.mjs (no Python, no network).

import { isAggregatorUrl } from '../../url-key.mjs';

export const SITES = ['indeed', 'linkedin', 'glassdoor', 'google'];
export const DEFAULT_LOCATIONS = ['Dublin, Ireland', 'Cork, Ireland', 'Galway, Ireland', 'Limerick, Ireland', 'Ireland'];

/**
 * Resolve the run settings from the plugin's config/plugins.yml block and the
 * owner's profile. Clamps every knob to a polite range.
 * @param {any} settings
 * @param {any} profile
 */
export function resolveSettings(settings = {}, profile = {}) {
  const s = settings && typeof settings === 'object' ? settings : {};
  const clamp = (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : d);
  const sites = (Array.isArray(s.sites) ? s.sites : SITES).filter((x) => SITES.includes(x));
  const fromProfile = (profile?.target_roles?.primary || []).filter((t) => typeof t === 'string' && t.trim() && !/todo/i.test(t));
  const terms = (Array.isArray(s.search_terms) && s.search_terms.length ? s.search_terms : fromProfile)
    .filter((t) => typeof t === 'string' && t.trim()).slice(0, 6);
  const locations = (Array.isArray(s.locations) && s.locations.length ? s.locations : DEFAULT_LOCATIONS)
    .filter((t) => typeof t === 'string' && t.trim()).slice(0, 6);
  const delay = Array.isArray(s.delay_seconds) ? s.delay_seconds : [20, 45];
  return {
    sites,
    search_terms: terms,
    locations,
    results_wanted: clamp(s.results_wanted, 1, 50, 25),
    hours_old: clamp(s.hours_old, 1, 24 * 14, 72),
    delay_seconds: [clamp(delay[0], 5, 300, 20), clamp(delay[1], 5, 600, 45)].sort((a, b) => a - b),
    runs_per_day: clamp(s.runs_per_day, 1, 3, 1),
    linkedin_fetch_description: s.linkedin_fetch_description === true,
  };
}

/** Lower-case, accent-free, punctuation-free key for company+title matching. */
export function normKey(company, title) {
  const n = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/\b(ltd|limited|inc|plc|llc|ireland|dac|uc)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  return `${n(company)}|${n(title)}`;
}

function httpsUrl(u) {
  try {
    const p = new URL(String(u));
    return p.protocol === 'https:' ? p.href : null;
  } catch { return null; }
}

/**
 * Map one helper record to a career-ops Job. The employer's own link
 * (`job_url_direct`) wins over the aggregator page when it is an https URL
 * that is not itself an aggregator, per the Source Indexing Policy rule 2.
 * @param {any} rec
 * @returns {{title:string,url:string,company:string,location:string,description?:string,postedAt?:number,aggregatorUrl?:string}|null}
 */
export function mapRecord(rec) {
  if (!rec || rec.type !== 'job') return null;
  const title = String(rec.title || '').trim();
  const aggregator = httpsUrl(rec.job_url);
  const direct = httpsUrl(rec.job_url_direct);
  const employerDirect = direct && !isAggregatorUrl(direct) ? direct : null;
  const url = employerDirect || aggregator;
  if (!title || !url) return null;
  const job = {
    title,
    url,
    company: String(rec.company || '').trim(),
    location: String(rec.location || '').trim(),
  };
  if (employerDirect && aggregator) job.aggregatorUrl = aggregator;
  if (typeof rec.description === 'string' && rec.description.trim()) job.description = rec.description.trim().slice(0, 20000);
  const t = Date.parse(rec.date_posted);
  if (Number.isFinite(t)) job.postedAt = t;
  return job;
}

/**
 * Company+title keys of postings already captured from an employer board
 * (scan-history rows whose URL is not an aggregator).
 * @param {string} scanHistoryTsv
 */
export function employerKeysFromScanHistory(scanHistoryTsv) {
  const keys = new Set();
  const lines = String(scanHistoryTsv || '').split(/\r?\n/);
  if (!lines.length) return keys;
  const header = lines[0].split('\t');
  const iu = header.indexOf('url');
  const it = header.indexOf('title');
  const ic = header.indexOf('company');
  if (iu < 0 || it < 0 || ic < 0) return keys;
  for (const line of lines.slice(1)) {
    const cols = line.split('\t');
    if (!cols[iu] || isAggregatorUrl(cols[iu])) continue;
    keys.add(normKey(cols[ic], cols[it]));
  }
  return keys;
}

/**
 * Drop aggregator copies of roles already found on an employer board, and
 * duplicates within the run (same URL or same company+title).
 * @param {ReturnType<typeof mapRecord>[]} jobs
 * @param {Set<string>} employerKeys
 */
export function dedupePreferEmployer(jobs, employerKeys) {
  const out = [];
  const seenUrl = new Set();
  const seenKey = new Map();
  let droppedForEmployer = 0;
  for (const job of jobs) {
    if (!job) continue;
    const key = normKey(job.company, job.title);
    const isAgg = isAggregatorUrl(job.url);
    if (isAgg && employerKeys.has(key)) { droppedForEmployer++; continue; }
    if (seenUrl.has(job.url)) continue;
    const prev = seenKey.get(key);
    if (prev !== undefined) {
      // Keep the employer URL when one copy has it.
      if (isAggregatorUrl(out[prev].url) && !isAgg) out[prev] = job;
      continue;
    }
    seenUrl.add(job.url);
    seenKey.set(key, out.length);
    out.push(job);
  }
  return { jobs: out, droppedForEmployer };
}

/**
 * Daily run gate. state = { runs: { 'YYYY-MM-DD': n } }.
 * @returns {{ allowed: boolean, state: any }}
 */
export function checkRunGate(state, runsPerDay, today) {
  const s = state && typeof state === 'object' && state.runs && typeof state.runs === 'object' ? state : { runs: {} };
  const n = Number(s.runs[today] || 0);
  if (n >= runsPerDay) return { allowed: false, state: s };
  const runs = { [today]: n + 1 };
  return { allowed: true, state: { runs } };
}
