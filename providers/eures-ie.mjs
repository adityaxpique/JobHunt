// @ts-check
/** @typedef {import('./_types.js').Provider} Provider */

import { fetchJsonWithRetry, sleep } from './_http.mjs';
import { htmlToText } from './_html-to-text.mjs';
import { markTruncated } from '../lib/board-truncation.mjs';
import { safeEncodeURIComponent } from './_safe-url.mjs';

// career-ops-ie, fork-local (DECISIONS-IE.md D-003): not shipped by upstream.
//
// EURES, the European Commission's job-mobility portal (europa.eu/eures), for
// `job_boards:`. Its public search API (no account, no key) returns vacancies
// by country. Irish vacancies reach EURES from the Department of Social
// Protection's JobsIreland service and from EURES partners. Each record names
// its employer and carries the full description, so `description` is filled
// from the list payload itself (no per-posting request).
//
//   job_boards:
//     - name: EURES (Ireland)
//       provider: eures-ie
//       eures:
//         country: ie                 # ISO code, default ie
//         keywords: [software, data]  # optional; one search per keyword, results merged
//         max_pages: 10               # optional, 50 per page (default 10, cap 40)
//       enabled: true
//
// Explicit-only: detect() claims only an entry naming `provider: eures-ie`.
// One request at a time, a second apart.

const API = 'https://europa.eu/eures/api/jv-searchengine/public/jv-search/search';
const DETAIL = 'https://europa.eu/eures/portal/jv-se/jv-details/';
const PAGE_SIZE = 50;
const DEFAULT_MAX_PAGES = 10;
const MAX_PAGES_CAP = 40;
const DELAY_MS = 1000;

/** @param {any} entry */
export function resolveConfig(entry) {
  const cfg = entry?.eures && typeof entry.eures === 'object' ? entry.eures : {};
  const country = typeof cfg.country === 'string' && /^[a-z]{2}$/i.test(cfg.country) ? cfg.country.toLowerCase() : 'ie';
  const keywords = Array.isArray(cfg.keywords)
    ? cfg.keywords.filter((k) => typeof k === 'string' && k.trim() && k.length <= 80).map((k) => k.trim())
    : [];
  const mp = Number.isInteger(cfg.max_pages) && cfg.max_pages > 0 ? cfg.max_pages
    : Number.isInteger(entry?.max_pages) && entry.max_pages > 0 ? entry.max_pages : DEFAULT_MAX_PAGES;
  return { country, keywords, maxPages: Math.min(mp, MAX_PAGES_CAP) };
}

/** The POST body the public search page itself sends. */
export function buildBody({ country, keyword, page }) {
  return {
    resultsPerPage: PAGE_SIZE,
    page,
    sortSearch: 'MOST_RECENT',
    keywords: keyword ? [{ keyword, specificSearchCode: 'EVERYWHERE' }] : [],
    publicationPeriod: null,
    occupationUris: [],
    skillUris: [],
    requiredExperienceCodes: [],
    positionScheduleCodes: [],
    sectorCodes: [],
    educationAndQualificationLevelCodes: [],
    positionOfferingCodes: [],
    locationCodes: [country],
    euresFlagCodes: [],
    otherBenefitsCodes: [],
    requiredLanguages: [],
    minNumberPost: null,
    sessionId: 'career-ops',
  };
}

const SCHEDULE = { fulltime: 'full_time', parttime: 'part_time' };

/**
 * Map one EURES record to a Job. Exported for tests.
 * @param {any} jv
 * @param {string} country
 */
export function mapRecord(jv, country) {
  if (!jv || typeof jv !== 'object') return null;
  const id = typeof jv.id === 'string' && /^[A-Za-z0-9_=-]{4,200}$/.test(jv.id) ? jv.id : null;
  const en = jv.translations?.en || {};
  const title = String(en.title || jv.title || '').replace(/\s+/g, ' ').trim();
  if (!id || !title) return null;
  const rawDesc = String(en.description || jv.description || '');
  const description = rawDesc ? htmlToText(rawDesc).trim() : '';
  const codes = jv.locationMap && typeof jv.locationMap === 'object' ? Object.keys(jv.locationMap) : [];
  const cc = (codes[0] || country).toUpperCase();
  /** @type {any} */
  const job = {
    title,
    url: `${DETAIL}${safeEncodeURIComponent(id)}?lang=en`,
    company: String(jv.employer?.name || '').trim(),
    location: cc === 'IE' ? 'Ireland' : cc,
    country: cc,
    listingIdentity: { ats_provider: 'eures-ie', board_slug: country, posting_id: id },
  };
  if (description) job.description = description;
  if (Number.isFinite(jv.creationDate)) job.postedAt = jv.creationDate;
  const sched = Array.isArray(jv.positionScheduleCodes) ? SCHEDULE[jv.positionScheduleCodes[0]] : undefined;
  if (sched) job.employmentType = sched;
  return job;
}

/** @type {Provider} */
export default {
  id: 'eures-ie',

  detect(entry) {
    return entry?.provider === 'eures-ie' ? { url: API } : null;
  },

  async fetch(entry, ctx) {
    const { country, keywords, maxPages } = resolveConfig(entry);
    const ctxMax = Number(ctx?.maxPages);
    const pages = ctxMax > 0 ? Math.min(maxPages, ctxMax) : maxPages;
    const searches = keywords.length ? keywords : [null];
    const jobs = [];
    const seen = new Set();
    let truncated = false;
    let first = true;
    for (const keyword of searches) {
      for (let page = 1; page <= pages; page++) {
        if (!first) await sleep(DELAY_MS, ctx);
        first = false;
        const json = await fetchJsonWithRetry(ctx, API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(buildBody({ country, keyword, page })),
          redirect: 'error',
          timeoutMs: 20_000,
        });
        if (!json || !Array.isArray(json.jvs)) throw new Error('eures-ie: response has no jvs array (API changed?)');
        for (const jv of json.jvs) {
          const job = mapRecord(jv, country);
          if (!job || seen.has(job.url)) continue;
          seen.add(job.url);
          jobs.push(job);
        }
        const total = Number(json.numberRecords) || 0;
        if (json.jvs.length < PAGE_SIZE || page * PAGE_SIZE >= total) break;
        if (page === pages && !(ctxMax > 0)) truncated = true;
      }
    }
    if (truncated) {
      console.warn(`eures-ie: ${entry.name}: stopped at ${pages} pages per search; raise eures.max_pages for more`);
      markTruncated(jobs, 'page-cap', { fetched: jobs.length });
    }
    return jobs;
  },
};
