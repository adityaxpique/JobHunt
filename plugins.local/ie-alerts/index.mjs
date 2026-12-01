// @ts-check
// plugins.local/ie-alerts: ingest saved Irish job-alert emails. career-ops-ie, fork-local.
//
// Drop alert emails as .eml files into {DATA_ROOT}/data/alerts-inbox/ (Gmail:
// ⋮ → "Download message"; Outlook: drag the email to the folder). Then:
//   node plugins.mjs run ie-alerts [--dry-run]
// Each file is parsed by ie/alerts/parse-alerts.mjs (sender-specific), the
// leads are RETURNED to the engine (filters, dedup, pipeline writer), and the
// file moves to data/alerts-inbox/processed/. No network, no account.
// For alerts that arrive by Gmail label instead, the bundled `gmail` plugin
// works unchanged; see docs/IE_ALERTS.md.

import { readdirSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { renameSyncWithRetry } from '../../lib/rename-retry.mjs';
import { join } from 'node:path';
import { parseEml, parseAlert } from '../../ie/alerts/parse-alerts.mjs';

export default {
  async ingest(ctx) {
    const log = (m) => (typeof ctx?.log === 'function' ? ctx.log(m) : console.error(m));
    const inbox = join(ctx?.dataRoot || process.cwd(), 'data', 'alerts-inbox');
    if (!existsSync(inbox)) {
      mkdirSync(inbox, { recursive: true });
      log(`ie-alerts: created ${inbox}; save alert emails there as .eml files`);
      return [];
    }
    const files = readdirSync(inbox).filter((f) => f.toLowerCase().endsWith('.eml'));
    const jobs = [];
    const done = join(inbox, 'processed');
    for (const f of files) {
      const { source, jobs: found } = parseAlert(parseEml(readFileSync(join(inbox, f), 'utf8')));
      log(`ie-alerts: ${f} [${source}] → ${found.length} lead(s)`);
      for (const j of found) jobs.push({ title: j.title, url: j.url, company: j.company, location: j.location });
      if (!ctx?.dryRun) {
        mkdirSync(done, { recursive: true });
        renameSyncWithRetry(join(inbox, f), join(done, f));
      }
    }
    return jobs;
  },
};
