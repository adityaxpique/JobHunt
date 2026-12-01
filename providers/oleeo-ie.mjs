// @ts-check
/** @typedef {import('./_types.js').Provider} Provider */

import { decodeEntities } from './_html-entities.mjs';
import { fetchTextWithRetry, sleep } from './_http.mjs';
import { markTruncated } from '../lib/board-truncation.mjs';

// career-ops-ie, fork-local (DECISIONS-IE.md D-003): not shipped by upstream.
//
// Oleeo (tal.net) public job boards. Irish public-sector recruitment runs on
// it: publicjobs.ie (the Public Appointments Service) lists every civil and
// public service competition at publicjobs.tal.net, server-rendered, no login.
// One entry = one board, under `job_boards:` (a board lists many public bodies;
// `company` is each tile's "Department/Organisation").
//
//   job_boards:
//     - name: publicjobs.ie
//       provider: oleeo-ie
//       careers_url: https://publicjobs.tal.net/vx/lang-en-GB/mobile-0/appcentre-ext/brand-4/xf-423dd989250d/candidate/jobboard/vacancy/3/adv/
//       enabled: true
//
// Explicit-only (detect() claims only `provider: oleeo-ie`): an upstream Oleeo provider may arrive one day,
// and this fork module must never claim an entry the user did not point at it.
//
// Each posting is an `<li class="... opp-container" data-oppid="N">` tile with
// an `<a class="subject" href=".../opp/N-Slug/en-GB">Title</a>` and labelled
// fields (`<span class="candidate-opp-field-label">Location:</span> ...`).
// Fields are read by their label, not by the numbered class, which differs
// between tenants. The list pages with `?start=N` (50 per page by default).
// The closing date (a hard deadline in Irish public-sector competitions) is
// returned as `closesAt` ("YYYY-MM-DD"), which scan.mjs records in the
// scan-history `closes_at` column (lib/posting-close.mjs).

const DEFAULT_MAX_PAGES = 20;
const MAX_PAGES_CAP = 60;
const INTER_PAGE_DELAY_MS = 1000; // one request at a time, a second apart

/** @param {import('./_types.js').PortalEntry} entry */
function resolveMaxPages(entry) {
  const v = entry?.max_pages;
  if (Number.isInteger(v) && v > 0) return Math.min(v, MAX_PAGES_CAP);
  return DEFAULT_MAX_PAGES;
}

/**
 * The board URL, validated: https, a *.tal.net host, a /candidate/jobboard/ path.
 * @param {import('./_types.js').PortalEntry} entry
 * @returns {URL | null}
 */
export function resolveBoard(entry) {
  const raw = typeof entry?.careers_url === 'string' ? entry.careers_url.trim() : '';
  if (!raw) return null;
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== 'https:') return null;
  if (!/^[a-z0-9-]{1,63}\.tal\.net$/i.test(u.hostname)) return null;
  if (!/\/candidate\/jobboard\/vacancy\/\d+\/adv\/?$/i.test(u.pathname)) return null;
  // `/xf-<hex>/` is a per-session token the site links with and then 302s
  // away from; the canonical board path has none.
  u.pathname = u.pathname.replace(/\/xf-[0-9a-f]+(?=\/)/i, '');
  u.search = '';
  u.hash = '';
  return u;
}

/** @param {URL} board @param {number} start */
function pageUrl(board, start) {
  const u = new URL(board.href);
  if (start > 0) u.searchParams.set('start', String(start));
  return u.href;
}

/** @type {Provider} */
export default {
  id: 'oleeo-ie',

  // Shape 2 of providers/ADDING_A_PROVIDER.md: explicit-only. Claims an entry
  // only when it names `provider: oleeo-ie`, never by URL pattern.
  detect(entry) {
    if (entry?.provider !== 'oleeo-ie') return null;
    const board = resolveBoard(entry);
    return board ? { url: board.href } : null;
  },

  async fetch(entry, ctx) {
    const board = resolveBoard(entry);
    if (!board) throw new Error(`oleeo-ie: ${entry.name}: careers_url must be an https://<tenant>.tal.net/.../candidate/jobboard/vacancy/<n>/adv/ board`);
    const ctxMax = Number(ctx?.maxPages);
    const ceiling = resolveMaxPages(entry);
    const pagesToFetch = ctxMax > 0 ? Math.min(ceiling, ctxMax) : ceiling;

    const jobs = [];
    const seen = new Set();
    let start = 0;
    let pages = 0;
    let more = false;
    for (let page = 0; page < pagesToFetch; page++) {
      if (page > 0) await sleep(INTER_PAGE_DELAY_MS, ctx);
      const html = await fetchTextWithRetry(ctx, pageUrl(board, start), { redirect: 'error', timeoutMs: 20_000 });
      pages++;
      const { jobs: found, hasNext } = parseOleeoPage(html, board);
      let fresh = 0;
      for (const job of found) {
        if (seen.has(job.url)) continue;
        seen.add(job.url);
        jobs.push(job);
        fresh++;
      }
      more = hasNext && fresh > 0;
      if (!more) break;
      start += found.length;
    }
    if (more && pages >= ceiling && !(ctxMax > 0)) {
      console.warn(`oleeo-ie: ${entry.name}: stopped at ${ceiling} pages; raise max_pages on this entry`);
      markTruncated(jobs, 'page-cap', { fetched: jobs.length });
    }
    return jobs;
  },
};

/** @param {string} s */
const text = (s) => decodeEntities(String(s).replace(/<[^>]*(>?)/g, (tag, close) => (close ? ' ' : tag))).replace(/\s+/g, ' ').trim();

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

/** "26 Nov 2026" → epoch ms (UTC midnight), else undefined. */
export function parseOleeoDate(s) {
  const m = String(s || '').match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})$/);
  if (!m) return undefined;
  const mo = MONTHS[m[2].toLowerCase()];
  if (mo === undefined) return undefined;
  const t = Date.UTC(+m[3], mo, +m[1]);
  const d = new Date(t);
  return d.getUTCDate() === +m[1] ? t : undefined;
}

/**
 * Parse one board page. Exported for unit tests.
 * - blank body → no jobs
 * - a page with neither tiles nor the search-results container → throws, so a
 *   changed or blocked page cannot read as an empty board forever
 * @param {string} html
 * @param {URL} board
 */
export function parseOleeoPage(html, board) {
  if (typeof html !== 'string' || !html.trim()) return { jobs: [], hasNext: false };
  const tiles = html.split(/<li\b[^>]*\bdata-oppid="/i).slice(1);
  if (!tiles.length) {
    if (/SOLR_SEARCH|search[_-]results|no\s+(vacancies|results|jobs)/i.test(html)) return { jobs: [], hasNext: false };
    throw new Error('oleeo-ie: response is not an Oleeo job board page (no vacancy tiles, no search results container)');
  }
  const jobs = [];
  for (const tile of tiles) {
    const oppid = (tile.match(/^(\d+)"/) || [])[1];
    const link = tile.match(/<a\b[^>]*class="subject"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i)
      || tile.match(/<a\b[^>]*href="([^"]+)"[^>]*class="subject"[^>]*>([\s\S]*?)<\/a>/i);
    if (!oppid || !link) continue;
    const title = text(link[2]);
    let url;
    try {
      const u = new URL(decodeEntities(link[1]), board.origin);
      if (u.origin !== board.origin || !/\/opp\/\d+/.test(u.pathname)) continue;
      u.hash = '';
      url = u.href;
    } catch { continue; }
    if (!title) continue;
    const field = (label) => {
      const re = new RegExp(`<span[^>]*candidate-opp-field-label[^>]*>\\s*${label}\\s*:?\\s*</span>([\\s\\S]*?)</div>`, 'i');
      const m = tile.match(re);
      return m ? text(m[1]) : '';
    };
    const company = field('Department\\/Organisation') || field('Organisation') || field('Department') || field('Employer');
    const location = field('Location');
    const postedAt = parseOleeoDate(field('Advertising Date') || field('Date Advertised') || field('Posted'));
    const closesAt = parseOleeoDate(field('Closing Date'));
    const host = board.hostname.toLowerCase();
    /** @type {any} */
    const job = {
      title,
      url,
      company,
      location,
      listingIdentity: { ats_provider: 'oleeo-ie', board_slug: host, posting_id: oppid },
    };
    const locations = location ? location.split(/\s*,\s*/).filter(Boolean) : [];
    if (locations.length > 1) job.locations = locations;
    if (postedAt !== undefined) job.postedAt = postedAt;
    if (closesAt !== undefined) job.closesAt = new Date(closesAt).toISOString().slice(0, 10);
    jobs.push(job);
  }
  const hasNext = /\?start=\d+[^>]*>\s*Next\s+page/i.test(html) || /class="[^"]*next_links[^"]*"[\s\S]{0,400}\?start=\d+/i.test(html);
  return { jobs, hasNext };
}
