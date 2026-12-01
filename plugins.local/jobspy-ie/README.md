# jobspy-ie: personal, opt-in aggregator search for Ireland

A career-ops **local plugin** (fork-local, career-ops-ie). It searches **Indeed
Ireland, LinkedIn (guest search), Glassdoor Ireland and Google Jobs** with
[python-jobspy](https://github.com/speedyapply/JobSpy) and hands the results to
career-ops' pipeline. **It is off by default** and stays off until you enable it.

## Read this first: the risks

- **Personal, low-volume use only.** These sites are not eligible as career-ops
  core sources (aggregators, login walls, CAPTCHAs; see `docs/IE_SOURCES.md`).
  This plugin exists so *you* can see roles for *your own* job search. Never run
  it for anyone else, and never on a schedule tighter than once a day.
- **Sites may block it or change at any time.** Indeed and Glassdoor sit behind
  Cloudflare, and LinkedIn shows CAPTCHAs to automated clients. When that happens
  the plugin **stops that site for the run** and moves on. It never retries, rotates
  proxies, changes identity or tries to get around a block. Expect some runs to
  return nothing from some sites.
- **LinkedIn guest endpoints are unofficial.** No login is ever used: no
  account, no cookies, no session from your browser. Never paste a LinkedIn
  cookie or token anywhere in this plugin.
- **Results are aggregator copies.** career-ops treats them as UNCONFIRMED
  until the same role is found on the employer's own board (AGENTS.md → "Confirm at
  the Employer"). The plugin already prefers the employer's URL when JobSpy reports one,
  and drops a result whose company and title were already found on an employer board
  by `node scan.mjs`.
- Each site's terms of service apply to you. If a site's terms forbid this use
  for you, don't enable that site (`sites:` below).

## Setup (once)

```powershell
# from the repo root; Python 3.10+
python -m venv plugins.local/jobspy-ie/.venv
plugins.local/jobspy-ie/.venv/Scripts/python -m pip install -U -r plugins.local/jobspy-ie/requirements.txt
# macOS/Linux: plugins.local/jobspy-ie/.venv/bin/python -m pip install -U -r ...
```

Then enable it in **your** `config/plugins.yml` (copy the block from
`ie/templates/plugins.ie.example.yml`):

```yaml
plugins:
  jobspy-ie:
    enabled: true
    # sites: [indeed, linkedin, glassdoor, google]   # drop any you don't want
    # search_terms: ["software engineer"]           # default: target_roles.primary in config/profile.yml (max 6)
    # locations: ["Dublin, Ireland", "Cork, Ireland", "Galway, Ireland", "Limerick, Ireland", "Ireland"]
    # results_wanted: 25        # per site, per term, per location (max 50)
    # hours_old: 72             # only postings newer than this
    # delay_seconds: [20, 45]   # random pause between searches
    # runs_per_day: 1           # max 3
```

## Run

```bash
node plugins.mjs list                 # shows jobspy-ie and whether it is enabled
node plugins.mjs run jobspy-ie --dry-run   # prints the plan, makes no request
node plugins.mjs run jobspy-ie        # one polite run; results go to data/pipeline.md
```

A full run with defaults is `4 sites × terms × 5 locations` searches, one at a
time with a 20–45 s pause between them. With 2 terms that is 40 searches,
about 20–30 minutes. Trim `sites`, `search_terms` or `locations` to make it shorter.

## How results flow

1. `jobspy_ie.py` (in the venv) runs each search and prints JSON lines.
2. `index.mjs` maps each result to a Job:
   - **URL:** the employer's own link (`job_url_direct`) when it is an https,
     non-aggregator URL; otherwise the aggregator page.
   - It then drops results already captured from an employer board (scan-history
     rows with non-aggregator URLs, matched on company + title) and duplicates
     within the run.
3. The career-ops engine applies `title_filter`, `location_filter` and the
   blacklist, dedups against scan history, the pipeline and the tracker, and writes
   `data/pipeline.md`.
4. State: `data/jobspy-ie-state.json` (run count per day; no personal data).

Tests (`tests/ie-jobspy-plugin.test.mjs`) cover the mapping, the employer-URL
preference, the dedup and the daily gate. They never start Python or touch the network.
