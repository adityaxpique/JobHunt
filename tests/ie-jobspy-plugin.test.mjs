// tests/ie-jobspy-plugin.test.mjs: career-ops-ie jobspy-ie plugin helpers.
// Fork-local. Never starts Python, never touches the network: only the pure
// helpers in plugins.local/jobspy-ie/_helpers.mjs and the manifest are tested.
import { pass, fail, ROOT } from './helpers.mjs';
import { join } from 'node:path';
import { readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const check = (cond, msg) => (cond ? pass : fail)(`jobspy-ie: ${msg}`);
const dir = join(ROOT, 'plugins.local', 'jobspy-ie');

if (!existsSync(join(dir, '_helpers.mjs'))) {
  pass('jobspy-ie: plugin not present in this checkout (skipped)');
} else {
  const h = await import(pathToFileURL(join(dir, '_helpers.mjs')).href);
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));

  check(manifest.id === 'jobspy-ie' && manifest.humanInTheLoop === true, 'manifest id + humanInTheLoop');
  check(manifest.hooks.length === 1 && manifest.hooks[0] === 'ingest', 'ingest hook only (no submit hook exists)');
  check(manifest.jobPostings === true, 'jobPostings: results pass the scanner filters');
  check(Array.isArray(manifest.requiredEnv) && manifest.requiredEnv.length === 0, 'no secrets / no login');

  // settings: defaults, clamps, profile terms, never TODO placeholders
  const s = h.resolveSettings({}, { target_roles: { primary: ['Data Engineer', 'TODO(owner)'] } });
  check(s.results_wanted === 25 && s.hours_old === 72 && s.runs_per_day === 1, 'polite defaults (25 / 72h / once a day)');
  check(s.search_terms.length === 1 && s.search_terms[0] === 'Data Engineer', 'terms from profile, TODO placeholders ignored');
  check(s.sites.join() === 'indeed,linkedin,glassdoor,google', 'all four sites by default');
  const c = h.resolveSettings({ results_wanted: 500, runs_per_day: 24, delay_seconds: [1, 1], sites: ['indeed', 'monster'] }, {});
  check(c.results_wanted === 50 && c.runs_per_day === 3, 'clamps volume knobs');
  check(c.delay_seconds[0] >= 5, 'minimum delay between searches');
  check(c.sites.join() === 'indeed', 'unknown sites dropped');
  check(h.resolveSettings({}, {}).search_terms.length === 0, 'no terms without profile or settings (ingest then refuses to run)');

  // mapping: the employer URL wins over the aggregator page
  const rec = (extra) => ({ type: 'job', title: 'Backend Engineer', company: 'Example Ltd', location: 'Dublin, County Dublin, Ireland', job_url: 'https://ie.indeed.com/viewjob?jk=abcdef1234567890', ...extra });
  const direct = h.mapRecord(rec({ job_url_direct: 'https://boards.greenhouse.io/example/jobs/1234567' }));
  check(direct.url === 'https://boards.greenhouse.io/example/jobs/1234567', 'job_url_direct (employer ATS) becomes the URL');
  check(h.mapRecord(rec({ job_url_direct: 'https://www.linkedin.com/jobs/view/4000001' })).url.startsWith('https://ie.indeed.com/'), 'an aggregator "direct" link is not treated as the employer');
  check(h.mapRecord(rec({ job_url_direct: 'http://example.com/job' })).url.startsWith('https://ie.indeed.com/'), 'non-https direct link ignored');
  check(h.mapRecord(rec({ title: '' })) === null, 'untitled → dropped');
  check(h.mapRecord({ type: 'search_done' }) === null, 'non-job events ignored');
  check(h.mapRecord(rec({ date_posted: '2026-11-28' })).postedAt === Date.parse('2026-11-28'), 'postedAt from date_posted');

  // dedup: prefer employer postings already scanned
  const tsv = [
    'url\tfirst_seen\tportal\ttitle\tcompany\tstatus',
    'https://job-boards.greenhouse.io/example/jobs/999\t2026-11-29\tgreenhouse-api\tBackend Engineer\tExample\tadded',
    'https://ie.indeed.com/viewjob?jk=1111111111111111\t2026-11-29\tjobspy\tData Analyst\tOther Co\tadded',
  ].join('\n');
  const keys = h.employerKeysFromScanHistory(tsv);
  check(keys.has(h.normKey('Example', 'Backend Engineer')), 'employer rows become keys');
  check(!keys.has(h.normKey('Other Co', 'Data Analyst')), 'aggregator rows are not employer keys');
  check(h.normKey('Example Ltd', 'Backend Engineer') === h.normKey('Example', 'backend engineer!'), 'company suffixes and case folded');
  const agg = h.mapRecord(rec({}));
  const other = h.mapRecord(rec({ title: 'Data Engineer', job_url: 'https://www.linkedin.com/jobs/view/4000002' }));
  const otherDirect = h.mapRecord(rec({ title: 'Data Engineer', job_url: 'https://ie.indeed.com/viewjob?jk=9999999999999999', job_url_direct: 'https://jobs.lever.co/example/abc' }));
  const r = h.dedupePreferEmployer([agg, other, otherDirect, other], keys);
  check(r.droppedForEmployer === 1, 'aggregator copy of an already-scanned employer role dropped');
  check(r.jobs.length === 1 && r.jobs[0].url === 'https://jobs.lever.co/example/abc', 'within-run duplicate keeps the employer URL');

  // daily gate
  const g1 = h.checkRunGate({}, 1, '2026-11-30');
  check(g1.allowed && g1.state.runs['2026-11-30'] === 1, 'first run today allowed');
  check(!h.checkRunGate(g1.state, 1, '2026-11-30').allowed, 'second run today refused at runs_per_day: 1');
  check(h.checkRunGate(g1.state, 1, '2026-12-01').allowed, 'next day allowed again');
}
