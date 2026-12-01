#!/usr/bin/env node
// ie/coverage-report.mjs: write docs/IE_COVERAGE.md from ie/data/resolution.json.
// career-ops-ie, fork-local. Run after ie/resolve-ie-employers.mjs.
//   node ie/coverage-report.mjs [--stdout]

import { readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { loadYaml } from '../lib/yaml-document.mjs';

const IE_DIR = dirname(fileURLToPath(import.meta.url));
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1).filter((l) => l.startsWith('//')).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(0);
}
const ROOT = dirname(IE_DIR);
const res = JSON.parse(readFileSync(join(IE_DIR, 'data', 'resolution.json'), 'utf8'));
const manual = loadYaml(readFileSync(join(IE_DIR, 'manual-entries.yml'), 'utf8')) || {};

const rows = res.results;
const count = (f) => rows.filter(f).length;
const byStatus = {};
for (const r of rows) byStatus[r.status] = (byStatus[r.status] || 0) + 1;
const verified = rows.filter((r) => r.status === 'verified');
const atsOf = (r) => {
  const b = (r.boards || []).filter((x) => x.ie > 0).sort((a, z) => z.ie - a.ie)[0] || (r.boards || [])[0];
  return b?.provider || '—';
};
const atsCounts = {};
for (const r of verified) atsCounts[atsOf(r)] = (atsCounts[atsOf(r)] || 0) + 1;
const sectors = {};
for (const r of rows) {
  sectors[r.sector] ??= { total: 0, verified: 0 };
  sectors[r.sector].total++;
  if (r.status === 'verified') sectors[r.sector].verified++;
}
const viaCounts = {};
for (const r of verified) {
  const b = (r.boards || []).filter((x) => x.ie > 0).sort((a, z) => z.ie - a.ie)[0];
  const via = b?.via?.startsWith('registry') ? 'employer registry' : b?.via === 'discover-ats' ? 'slug discovery' : b?.via === 'hint' ? 'hand hint' : 'portals.example';
  viaCounts[via] = (viaCounts[via] || 0) + 1;
}
const totalIE = verified.reduce((n, r) => n + Math.max(0, ...(r.boards || []).map((b) => b.ie || 0)), 0);

const REASONS = {
  unresolved: 'No public ATS board found. Most run their own careers site (Meta, Microsoft, TikTok, banks) or an ATS career-ops cannot read without a login or browser session. Covered by email alerts and the JobSpy plugin instead.',
  'no-irish-postings': 'A board answered, but no posting was in Ireland when probed. Either the employer posts Irish roles elsewhere, or (for slug-guessed boards) the board belongs to a different company with the same name. Kept disabled when the board came from the registry; dropped when it was a slug guess.',
  'no-location-data': 'The board lists jobs but gives no locations, so Irish hiring could not be checked.',
  empty: 'The board exists but listed no jobs on the day.',
  error: 'The board answered with an error (blocked, API change, or a provider not able to claim the URL).',
};

const tbl = (head, data) => `| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n${data.map((r) => `| ${r.join(' | ')} |`).join('\n')}\n`;

let md = `# Irish employer coverage

Fork-local doc (career-ops-ie), **generated** by \`node ie/coverage-report.mjs\` from
\`ie/data/resolution.json\` (probe run: ${res.generated}). Do not edit by hand.

## How employers were found and checked

1. **Candidates:** ${rows.length} employers in \`ie/employers-candidates.yml\`:
   - big-tech EMEA hubs, Irish scale-ups, finance, consulting, pharma/medtech/semis, telco/energy/state bodies and gaming (the brief's lists)
   - plus the multinationals and Irish SMEs added in batch 2.
2. **Resolution** (\`ie/resolve-ie-employers.mjs\`), cheapest and most reliable first:
   1. career-ops' **employer registry** (\`employers/boards/\`, upstream-maintained pointers employer → ATS → board)
   2. upstream's \`templates/portals.example.yml\`
   3. hand hints for a few known boards
   4. **\`discover-ats.mjs\`** slug probing (Greenhouse, Ashby, Lever, Workable, SmartRecruiters, Recruitee, BambooHR, Breezy, Pinpoint, Rippling, JOIN).
3. **Verification:** every board was fetched once through its career-ops provider
   (same user agent, SSRF guard and caps as \`scan.mjs\`). An employer is **verified** only when at least one live posting's
   location is in the Republic of Ireland (\`ie/ie-locations.mjs\`; "Dublin, OH"-style homonyms excluded).
   - Politeness: one request stream per API host, 0.75 s between boards on the same host.
   - Workday was capped at 15 pages (300 newest postings). A second pass re-probed truncated Workday boards at 60 pages.
4. **Output:** \`node ie/build-portals.mjs\` writes the verified boards (enabled) plus
   ${(manual.tracked_companies || []).length} hand-curated employers and ${(manual.job_boards || []).length} boards from \`ie/manual-entries.yml\` into \`portals.yml\`.

## Summary

${tbl(['Status', 'Employers'], Object.entries(byStatus).sort((a, b) => b[1] - a[1]).map(([k, v]) => [`\`${k}\``, v]))}
**${verified.length} employers verified hiring in Ireland**, with ${totalIE} Irish postings live when probed (largest board per employer).
Add the hand-curated entries: Google, Amazon/AWS, Apple, DAA, An Post, ESB, plus publicjobs.ie
(roughly 60+ public bodies per scan) and EURES Ireland (about 1,000 vacancies).

### Verified employers by ATS

${tbl(['ATS / provider', 'Employers'], Object.entries(atsCounts).sort((a, b) => b[1] - a[1]))}
### How verified boards were found

${tbl(['Source of the board pointer', 'Employers'], Object.entries(viaCounts).sort((a, b) => b[1] - a[1]))}
### By sector

${tbl(['Sector', 'Candidates', 'Verified'], Object.entries(sectors).sort((a, b) => b[1].verified - a[1].verified).map(([k, v]) => [k, v.total, v.verified]))}
## Why the rest are not scanned

${Object.entries(REASONS).filter(([k]) => byStatus[k]).map(([k, v]) => `- **\`${k}\` (${byStatus[k]}):** ${v}`).join('\n')}

## Verified employers

${tbl(['Employer', 'Sector', 'ATS', 'Irish postings / total', 'Board'], verified.sort((a, b) => a.name.localeCompare(b.name)).map((r) => {
  const b = (r.boards || []).filter((x) => x.ie > 0).sort((a, z) => z.ie - a.ie)[0];
  return [r.name, r.sector, b.provider, `${b.ie} / ${b.total}`, b.careers_url];
}))}
## Not verified (by status)

${['no-irish-postings', 'unresolved', 'no-location-data', 'empty', 'error'].filter((s) => byStatus[s]).map((s) => `**${s}:** ${rows.filter((r) => r.status === s).map((r) => r.name).sort().join(', ')}`).join('\n\n')}
`;

if (process.argv.includes('--stdout')) process.stdout.write(md);
else {
  writeFileSync(join(ROOT, 'docs', 'IE_COVERAGE.md'), md);
  console.log(`docs/IE_COVERAGE.md: ${verified.length} verified of ${rows.length}`);
}
