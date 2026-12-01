# Irish job alerts: what to subscribe to and how they reach the pipeline

Fork-local doc (career-ops-ie). Some Irish sources cannot be read directly:

- IrishJobs.ie and Jobs.ie reset non-browser connections;
- Indeed and Glassdoor sit behind Cloudflare or CAPTCHA;
- LinkedIn is login- and CAPTCHA-gated;
- UCD, UCC and University of Galway use CoreHR's stateful forms;
- HSE renders its jobs client-side.

All of these send **email alerts**. Subscribe once, and the alerts feed career-ops
without anything logging in to those sites. (See `docs/IE_SOURCES.md` for the probes behind each verdict.)

## 1. Subscribe (once, by hand, in your browser)

Use the same keywords you put in `config/profile.yml` → `target_roles.primary`, and
pick **daily** emails where the site offers a frequency.

| Site | Where | Suggested settings |
|---|---|---|
| **IrishJobs.ie** | Search your title → "Create job alert" (needs a free IrishJobs account) | Keywords: each target title separately. Location: Ireland (or your county). Daily |
| **Jobs.ie** | Search → "Email me jobs like these" | Same as IrishJobs |
| **Indeed Ireland** (ie.indeed.com) | Search → "Get new jobs for this search by email" | `what`: title. `where`: Ireland, or Dublin / Cork / Galway / Limerick. Daily |
| **LinkedIn** | Jobs search → "Set alert" (signed in, in your own browser) | Location: Ireland. Date posted: past 24 hours. Daily |
| **publicjobs.ie** | Candidate portal → "Job alerts" (publicjobs.ie/en/new-recruitment-platform/job-alerts) | Job categories you want (e.g. ICT, Administrative). Already scanned directly by `oleeo-ie`; alerts are a safety net |
| **HSE** | about.hse.ie/jobs → job alerts | Your discipline + region |
| **Universities (CoreHR)** | UCD / UCC / University of Galway vacancy pages → "Register" → job alerts | Staff category (e.g. Technical, Research, Administrative) |
| **localgovernmentjobs.ie** | Register → alerts | Category + county |
| **Agencies** (Morgan McKinley, Hays, Sigmar, Cpl, Robert Walters, Harvey Nash, Collins McNicholas, Brightwater…) | Each agency's "job alerts" | Your title + Ireland |

Agency alerts are useful, but agency posts often hide the employer.
`ie-signals.mjs` flags them as `agency`, and the evaluation looks for the same role on the
employer's own board first (AGENTS.md → "Confirm at the Employer").

## 2. Get the emails into career-ops (pick one route per site)

### Route A: save alerts as files (no account, no API key) — recommended

1. Save each alert email as an **`.eml`** file:
   - Gmail: open the email → ⋮ → "Download message"
   - Outlook: drag the email into the folder
2. Put the files in the folder for that site:

   | Alerts from | Folder | Then run |
   |---|---|---|
   | IrishJobs.ie, Jobs.ie, Indeed, publicjobs.ie, others | `data/alerts-inbox/` | `node plugins.mjs run ie-alerts` (enable `ie-alerts` in `config/plugins.yml` first) |
   | LinkedIn | `data/linkedin-alerts/` | `node linkedin-watch.mjs` (upstream; see `docs/LINKEDIN_ALERTS.md`) |

3. Each job lands in `data/pipeline.md` after the scanner's title, location and blacklist filters and its dedup.
   Processed files move to `…/processed/` (ie-alerts) or `…/imported/` (LinkedIn).

`ie-alerts` uses sender-specific parsers (`ie/alerts/parse-alerts.mjs`):

- IrishJobs and Jobs.ie: tracking redirects are unwrapped and `utm_…` parameters dropped. The title, company, location and salary are read as written.
- Indeed: click links become the stable `ie.indeed.com/viewjob?jk=…` URL.
- publicjobs.ie: the competition link and its closing date as written.
- Any other sender: generic job-link extraction.

Try a file without writing anything:

```bash
node ie/alerts/parse-alerts.mjs data/alerts-inbox/some-alert.eml
```

### Route B: Gmail label (bundled `gmail` plugin)

1. In Gmail, create a filter that applies a label to alert senders:
   - Label: `Job Alerts IE`
   - Filter: `from:(irishjobs.ie OR jobs.ie OR indeed.com OR publicjobs.ie OR tal.net OR linkedin.com)`
2. Create a Google OAuth client and put `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET` and `GMAIL_REFRESH_TOKEN` in `.env` (see `plugins/gmail/skill.md`).
3. Enable it in `config/plugins.yml`:
   ```yaml
   plugins:
     gmail:
       enabled: true
       label: "Job Alerts IE"
       days_back: 7
   ```
4. Run `node plugins.mjs run gmail`.

The bundled Gmail plugin extracts posting URLs generically: it does not use the
Irish parsers, so titles come from the email subject. Route A gives cleaner leads.
Both routes dedup against the pipeline and the tracker, so using both is safe.

## 3. After ingestion

Alert links point at the board's copy (IrishJobs, Indeed, LinkedIn…), and career-ops
treats those as **unconfirmed**. `/career-ops pipeline` finds the same role on the employer's
own board (`confirm-at-employer.mjs`) and uses that URL, then evaluates it with the Irish
flags in `modes/regional/ie.md`. You still apply by hand on the employer's page.

## Tests

`tests/ie-alerts.test.mjs` runs the parsers against **synthetic** emails in
`tests/fixtures/ie-alerts/`, written for the test and never taken from a real inbox.
If a site changes its email layout, save one of your own alerts locally, run the
parser on it, and adjust `ie/alerts/parse-alerts.mjs`. Never commit a real email:
`data/` is gitignored.
