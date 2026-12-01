// tests/providers/oleeo-ie.test.mjs: career-ops-ie Oleeo (tal.net) provider.
// Fork-local (DECISIONS-IE.md D-003). Synthetic fixtures only, no network:
// tests/fixtures/oleeo-ie-page{1,2}.html mirror a public board's structure
// with invented values.
import { pass, fail, ROOT } from '../helpers.mjs';
import { join } from 'path';
import { readFileSync } from 'fs';
import { pathToFileURL } from 'url';

console.log('\nProvider — oleeo-ie');

const check = (cond, msg) => (cond ? pass : fail)(`oleeo-ie: ${msg}`);

try {
  const mod = await import(pathToFileURL(join(ROOT, 'providers/oleeo-ie.mjs')).href);
  const provider = mod.default;
  const { resolveBoard, parseOleeoPage, parseOleeoDate } = mod;
  const page1 = readFileSync(join(ROOT, 'tests/fixtures/oleeo-ie-page1.html'), 'utf8');
  const page2 = readFileSync(join(ROOT, 'tests/fixtures/oleeo-ie-page2.html'), 'utf8');
  const BOARD = 'https://example-board.tal.net/vx/lang-en-GB/mobile-0/appcentre-ext/brand-4/xf-0123abcd/candidate/jobboard/vacancy/3/adv/';

  check(provider.id === 'oleeo-ie', 'id');
  check(provider.detect({ careers_url: BOARD }) === null, 'explicit-only: a bare tal.net URL is not claimed');
  check(provider.detect({ provider: 'oleeo-ie', careers_url: BOARD })?.url?.includes('/candidate/jobboard/vacancy/3/adv/'), 'claims an entry naming provider: oleeo-ie');

  // ── board URL validation ──
  const b = resolveBoard({ careers_url: BOARD });
  check(b && !b.pathname.includes('/xf-'), 'strips the /xf-<token>/ session segment');
  check(b && b.hostname === 'example-board.tal.net', 'keeps the tenant host');
  for (const [label, url] of [
    ['http', BOARD.replace('https:', 'http:')],
    ['a non-tal.net host', 'https://example.com/vx/candidate/jobboard/vacancy/3/adv/'],
    ['a lookalike host', 'https://example-board.tal.net.evil.example/vx/candidate/jobboard/vacancy/3/adv/'],
    ['a non-jobboard path', 'https://example-board.tal.net/vx/candidate/login'],
    ['garbage', 'not a url'],
  ]) check(resolveBoard({ careers_url: url }) === null, `refuses ${label}`);

  // ── parser ──
  const r1 = parseOleeoPage(page1, b);
  check(r1.jobs.length === 2, 'page 1: two on-site tiles, the off-site link skipped');
  check(r1.hasNext, 'page 1: sees the Next page link');
  const [j1, j2] = r1.jobs;
  check(j1.title === 'Software Developer (Grade VII)', 'title');
  check(j1.company === 'Example Department of Digital Services', 'company = Department/Organisation');
  check(j1.location === 'Dublin', 'location');
  check(j1.url.startsWith('https://example-board.tal.net/') && j1.url.includes('/opp/9001-'), 'absolute posting URL on the board host');
  check(j1.postedAt === Date.UTC(2026, 10, 20), 'postedAt from Advertising Date');
  check(j1.closesAt === '2026-12-11', 'closesAt (ISO day, read by scan-history closes_at) from Closing Date');
  check(JSON.stringify(j1.listingIdentity) === JSON.stringify({ ats_provider: 'oleeo-ie', board_slug: 'example-board.tal.net', posting_id: '9001' }), 'listingIdentity');
  check(j2.title === 'Data Analyst & Insights Officer', 'decodes entities');
  check(Array.isArray(j2.locations) && j2.locations.length === 3, 'multi-location tile → locations[]');
  const r2 = parseOleeoPage(page2, b);
  check(!r2.hasNext, 'page 2: last page');
  check(r2.jobs[0].closesAt === undefined, 'impossible closing date (31 Feb) is dropped, not guessed');
  check(parseOleeoDate('4 Dec 2026') === Date.UTC(2026, 11, 4), 'parseOleeoDate single-digit day');
  check(parseOleeoDate('2026-12-04') === undefined, 'parseOleeoDate refuses other shapes');
  check(parseOleeoPage('', b).jobs.length === 0, 'blank body → no jobs');
  let threw = false;
  try { parseOleeoPage('<html><body>Access denied</body></html>', b); } catch { threw = true; }
  check(threw, 'a page that is not a board throws (never reads as empty)');

  // ── fetch(): pagination + dedup through a stub ctx ──
  const requested = [];
  const ctx = {
    fetchText: async (url) => { requested.push(url); return url.includes('start=') ? page2 : page1; },
    fetchJson: async () => { throw new Error('unused'); },
    sleep: async () => {},
  };
  const jobs = await provider.fetch({ name: 'Example board', provider: 'oleeo-ie', careers_url: BOARD }, ctx);
  check(requested.length === 2, `fetches two pages (got ${requested.length})`);
  check(!requested[0].includes('/xf-') && !requested[0].includes('start='), 'first request is the canonical board URL');
  check(requested[1].endsWith('?start=2'), `second request pages with ?start=N (got ${requested[1]})`);
  check(jobs.length === 3, `dedups the repeated tile across pages (got ${jobs.length})`);
  let bad = false;
  try { await provider.fetch({ name: 'Bad', provider: 'oleeo-ie', careers_url: 'https://example.com/' }, ctx); } catch { bad = true; }
  check(bad, 'fetch() refuses a non-Oleeo careers_url');
} catch (err) {
  fail(`oleeo-ie suite threw: ${err.stack || err.message}`);
}
