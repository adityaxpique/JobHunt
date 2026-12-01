// tests/providers/eures-ie.test.mjs: career-ops-ie EURES provider.
// Fork-local (DECISIONS-IE.md D-003). Synthetic payloads only, no network.
import { pass, fail, ROOT } from '../helpers.mjs';
import { join } from 'path';
import { pathToFileURL } from 'url';

console.log('\nProvider — eures-ie');
const check = (cond, msg) => (cond ? pass : fail)(`eures-ie: ${msg}`);

const rec = (n, extra = {}) => ({
  id: `SYNTH${String(n).padStart(4, '0')}`,
  title: `Synthetic Role ${n}`,
  description: `<p>Example Ltd is hiring role ${n} in Dublin.&nbsp;Apply on our site.</p>`,
  creationDate: Date.UTC(2026, 10, 20),
  locationMap: { IE: [null] },
  positionScheduleCodes: ['fulltime'],
  employer: { name: 'Example Ltd' },
  translations: { en: { title: `Synthetic Role ${n}`, description: `<p>Example Ltd is hiring role ${n} in Dublin.&nbsp;Apply on our site.</p>` } },
  ...extra,
});

try {
  const mod = await import(pathToFileURL(join(ROOT, 'providers/eures-ie.mjs')).href);
  const provider = mod.default;
  const { resolveConfig, buildBody, mapRecord } = mod;

  check(provider.id === 'eures-ie', 'id');
  check(provider.detect({ name: 'x', careers_url: 'https://europa.eu/eures' }) === null, 'explicit-only: a bare URL is not claimed');
  check(provider.detect({ provider: 'eures-ie' })?.url?.startsWith('https://europa.eu/eures/api/'), 'claims provider: eures-ie');

  const cfg = resolveConfig({ eures: { keywords: ['software', '', 7], max_pages: 999 } });
  check(cfg.country === 'ie', 'country defaults to ie');
  check(cfg.keywords.length === 1 && cfg.keywords[0] === 'software', 'keeps only non-empty string keywords');
  check(cfg.maxPages === 40, 'caps max_pages at 40');
  check(resolveConfig({ eures: { country: 'IRL' } }).country === 'ie', 'refuses a non two-letter country');
  const body = buildBody({ country: 'ie', keyword: 'data', page: 2 });
  check(body.locationCodes[0] === 'ie' && body.page === 2 && body.keywords[0].keyword === 'data', 'POST body carries country, page and keyword');

  const j = mapRecord(rec(1), 'ie');
  check(j.title === 'Synthetic Role 1' && j.company === 'Example Ltd', 'title and employer');
  check(j.url === 'https://europa.eu/eures/portal/jv-se/jv-details/SYNTH0001?lang=en', 'canonical EURES detail URL');
  check(j.country === 'IE' && j.location === 'Ireland', 'country code and location');
  check(j.description.includes('Example Ltd is hiring role 1') && !j.description.includes('<p>'), 'description from the list payload, HTML stripped');
  check(j.employmentType === 'full_time', 'employment type from positionScheduleCodes');
  check(j.listingIdentity.posting_id === 'SYNTH0001', 'listingIdentity');
  check(mapRecord({ ...rec(2), id: 'bad id with spaces' }, 'ie') === null, 'refuses an unsafe id');
  check(mapRecord({ ...rec(3), title: '', translations: {} }, 'ie') === null, 'refuses an untitled record');

  // fetch(): pagination stops at numberRecords, dedups, one search per keyword.
  const bodies = [];
  const ctx = {
    fetchJson: async (url, opts) => {
      const b = JSON.parse(opts.body);
      bodies.push(b);
      const kw = b.keywords[0]?.keyword;
      if (kw === 'software') {
        const page = b.page === 1 ? Array.from({ length: 50 }, (_, i) => rec(i + 1)) : [rec(51), rec(1)];
        return { numberRecords: 52, jvs: page };
      }
      return { numberRecords: 1, jvs: [rec(1)] };
    },
    fetchText: async () => { throw new Error('unused'); },
  };
  const jobs = await provider.fetch({ name: 'EURES', provider: 'eures-ie', eures: { keywords: ['software', 'data'] } }, ctx);
  check(bodies.length === 3, `two pages for "software", one for "data" (got ${bodies.length})`);
  check(jobs.length === 51, `dedups across pages and keywords (got ${jobs.length})`);
  check(bodies.every((b) => b.locationCodes[0] === 'ie'), 'every request is scoped to Ireland');
  let threw = false;
  try { await provider.fetch({ name: 'E', provider: 'eures-ie' }, { fetchJson: async () => ({ unexpected: true }) }); } catch { threw = true; }
  check(threw, 'a response without jvs throws (never reads as an empty board)');
} catch (err) {
  fail(`eures-ie suite threw: ${err.stack || err.message}`);
}
