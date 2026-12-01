# career-ops-ie: progress log

(The morning summary goes at the top once the run is finished.)

## M0: clone, remotes, install, baseline

- **Repo layout.** The working directory already held an empty git repo with
  `origin` = the owner's private GitHub repo (`adityaxpique/JobHunt`, no commits).
  Upstream was added as `upstream` (`https://github.com/santifer/career-ops.git`,
  which redirects to `career-ops-hq/career-ops`) and local `main` was created from
  `upstream/main` at `81582e0c` (career-ops `1.40.0`). The local branch does not
  track upstream (`git branch --unset-upstream`), so a plain `git push` can never
  target it. Pushes go to `origin main`.
- **Toolchain.** Node v24.11.1 (engines `^22.13.0 || >=23.4.0`: OK), npm 9.5.1,
  Playwright Chromium + headless shell installed, Go 1.24.1 present,
  Python 3.11.3 present. MiKTeX is installed but has never been updated (affects one LaTeX test).
- **`node doctor.mjs` baseline:** 2 issues, both expected on a fresh clone with
  no owner data: `cv.md` and `config/profile.yml` missing (plus warnings for
  `modes/_profile.md` and `portals.yml`). Playwright MCP is not configured for Claude Code (a warning).
- **`node test-all.mjs` baseline (before any change):**
  **27,674 passed, 10 failed (in 7 places), 31 warnings.** 1,500 suites, 460 s.
  The failures are pre-existing and environmental on this Windows machine, so they were left alone:

  | Where | Failure | Likely cause |
  |---|---|---|
  | test-all.mjs inline | Dashboard build failed | Go build of `dashboard/` on Windows |
  | test-all.mjs inline | web pdf write-scope unit suites | `web/` dependencies are not installed (web is optional) |
  | tests/doctor-code-root-checks | relative `--target` not absolute (`c:\Users\ADITYA~1` vs `C:\...`) | 8.3 short path + drive-letter casing in `%TEMP%` |
  | tests/hermetic-git-env (2) | same doctor-code-root assertion | same |
  | tests/doctor-read-only | node:test suite exit 1 | same family (temp path) |
  | tests/employers-fold | killed after 240 s | timeout under 20-way parallel load |
  | tests/followups-lock-path-alias (2) | lock exclusion peak=2 | Windows file-lock timing |
  | tests/latex-compile | pdflatex: "you have not checked for MiKTeX updates" | local MiKTeX state |

  Rule for every later milestone: **no new failures beyond this list.**
- **Updater check.** `update-system.mjs` checks out only `SYSTEM_PATHS`
  (`lib/update-manifest.mjs`) from the release tag. Extra files the fork adds,
  even inside system directories, are not deleted by `apply`. Fork-local root files
  and `ie/` are declared in `config/local-paths.txt`, which is committed via a
  `.gitignore` negation (the route `config/local-paths.example.txt` documents).
  `node validate-system-paths-coverage.mjs` → OK. Details in README-IE.md → "Safe upstream updates".

## M1: plan
`docs/IE_PLAN.md`: how scan → evaluate → generate → track fit together, where each
Ireland change lives, and why updates stay safe.

## M2: owner profile scaffolding
- `documents/` held only upstream's README, so no intake was run (no owner documents to propose from).
- Templates under `ie/templates/` (installed by `node ie/install-ie.mjs`, which never overwrites):
  - `profile.ie.yml`: EUR, A4 (`page_format: a4`, `cv.max_pages: 2`), Irish target locations, NI/EMEA toggles, `regional_mode: ie`; every personal field `TODO(owner)`, including `location.work_authorisation`.
  - `_custom.ie.md`: house rules (TODO fields are asked for; route Irish JDs through `modes/regional/ie.md` + `ie-signals`; ISO closing dates in notes; agency and application-form flags; never apply or log in).
  - `cv-facts.ie.json`: upstream defaults plus generic Irish forbidden phrases (date of birth, marital status, PPS number) and warn phrases (US spellings, "résumé").
- Nothing personal was invented. The live `config/profile.yml` etc. are **not** installed in the repo's data root: the owner runs the installer in the morning (README-IE §1).

## M3: Irish mode, detection rules, A4
- `modes/regional/ie.md`: hard-filter table, market notes (permits/stamps verified at runtime), Irish CV and cover-letter conventions, public-sector specifics, agencies, NI/remote.
- `ie/ie-signals.mjs` (library + CLI) detects work authorisation (right to work IE/EU/EEA, no sponsorship, sponsorship available, Stamp 1G/4, CSEP, GEP, EU passport, security clearance / Garda vetting), compares it with `location.work_authorisation` (`unknown` while TODO), and also flags agency, application form, public sector, Irish-format closing date → ISO, and EUR salary as stated.
- `tests/ie-signals.test.mjs`: 64 checks on hand-written JD snippets (includes `ie-locations`).
- **A4 check:** example CV payload (fictional Alex Chen) → `build-cv-html.mjs` → `generate-pdf.mjs --format=a4 --max-pages=2` → 1 page, MediaBox 595×842 pt (A4). Must be run from a `C:\` (uppercase) working directory; see Blocked.

## M4: Irish employers
- **551 candidates** (`ie/employers-candidates.yml`): the brief's big-tech, Irish scale-up, finance, consulting, pharma/medtech/semis, telco/energy/state and gaming lists, plus a second batch.
- **Resolution** (`ie/resolve-ie-employers.mjs`): upstream employer registry → `portals.example.yml` → hand hints → `discover-ats.mjs` slug probing. Then every board was fetched once through its provider, and an employer is verified only when a live posting is located in the Republic of Ireland.
- **Result: 153 employers verified hiring in Ireland**, plus 6 hand-curated (Google, Amazon/AWS, Apple, DAA, An Post, ESB) and the publicjobs.ie and EURES boards. Not scanned: 150 boards with no Irish posting, 232 with no public board, 7 empty, 9 errors. Stats by ATS and sector: `docs/IE_COVERAGE.md` (generated by `ie/coverage-report.mjs`).
- `ie/templates/portals.ie.yml` (generated, committed): 148 verified boards enabled (some employers share a board), 136 registry boards kept disabled, the Irish location filter (NI/EMEA toggles), broad TODO(owner) title filter. `validate-portals.mjs`: 0 errors, 0 warnings.
- **`verify-portals.mjs` on the template: 153 live, 1 live-but-empty, 1 unresolved** (Veeva's Lever body exceeded 10 MB → now `max_response_mb: 30`) and 1 no-provider (Allianz lost its `provider: phenom` from the example entry → builder now carries example entry settings). Both fixed and the template rebuilt.

## M5: sources research
`docs/IE_SOURCES.md`: every listed source probed live (one request per URL, career-ops UA) with an access method, anti-bot notes and a verdict. The honest coverage table is at the top.

## M6: providers
- `providers/oleeo-ie.mjs`: publicjobs.ie (Oleeo/tal.net). Live: 150 competitions from 64 public bodies in 3 pages; closing dates go to scan-history `closes_at`. Tests: `tests/providers/oleeo-ie.test.mjs` (32, synthetic fixtures).
- `providers/eures-ie.mjs`: EURES public search API, Irish vacancies (~1,005 live), full description from the list payload. Tests: `tests/providers/eures-ie.test.mjs` (20, synthetic payloads).
- Semi-states added through upstream providers: DAA and An Post (Oracle Cloud), ESB (SuccessFactors). Google / Amazon / Apple single-company providers are scoped to Ireland. Live probe: Google 57, Amazon 209, Apple 21, DAA 21, ESB 12 Irish postings. An Post returned 0 jobs that day.
- Two upstream guards caught fork issues, now fixed: the explicit-only stanza rule (→ explicit-only `detect()`), and the quadratic tag-strip and bare `encodeURIComponent` lints.

## M7: jobspy-ie plugin
`plugins.local/jobspy-ie/` (off by default): Python helper (python-jobspy 1.5.0 in its own `.venv`), polite defaults (25 results, 72 h, 20–45 s random delay, once a day, a site is stopped on a 429/block, no proxies, no login), employer URL preferred (`job_url_direct`), aggregator copies of already-scanned employer roles dropped. README with the risks. `tests/ie-jobspy-plugin.test.mjs` (25) never starts Python.

## M8: email alerts
`ie/alerts/parse-alerts.mjs`: MIME (QP/base64) plus sender parsers for IrishJobs.ie, Jobs.ie, Indeed, publicjobs.ie and LinkedIn, with a generic fallback. `plugins.local/ie-alerts/` ingests `.eml` files from `data/alerts-inbox/`. `docs/IE_ALERTS.md` covers what to subscribe to and the two routes (files, or the Gmail label plugin). `tests/ie-alerts.test.mjs` (23) runs on synthetic emails.

## M9: smoke test (sample data only)

Run in an **isolated data root** (`CAREER_OPS_DATA_DIR=C:	mp\ie-smoke-data`) with
upstream's fictional `examples/cv-example.md` (Alex Chen) and the Irish profile
template, so nothing touched the repo's user layer. Outputs were deleted afterwards (below).

| Step | Result |
|---|---|
| 1. Scan, 16 portals (13 verified Irish employers on Greenhouse/Ashby/BambooHR + DAA on Oracle + publicjobs.ie `oleeo-ie` + EURES `eures-ie`, each board capped at 2 pages) | **47 new jobs** to the pipeline: 16 Greenhouse, 22 publicjobs.ie, 5 EURES, 2 DAA, 1 Ashby, 1 BambooHR. 1,155 filtered by title, 288 by location. 100 rows carry `closes_at` (publicjobs.ie). Found and fixed: bare county names ("Kerry County Council", "Louth, Meath") were rejected → added to the Irish place list. |
| 2. Liveness (`check-liveness.mjs`) | HubSpot (Greenhouse API) **active**; DAA (Oracle) **active**; publicjobs.ie **uncertain** ("no visible apply control": Oleeo puts Apply behind sign-in). Improvement listed below. |
| 3. Evaluate 3 Irish postings | No LLM ran inside this unattended run, so only the zero-token parts were done. `fetch-jd.mjs` (HubSpot) or a single page fetch (HIQA) / EURES payload (Adecco) → `posting-guard.mjs` → `ie/ie-signals.mjs`. HubSpot: no Irish flags. **HIQA:** public sector, application form required, closing date 2026-12-14. **Adecco (EURES):** agency, salary "€36,992 pa". The HIQA closing-date phrasing and the Adecco agency name were missed on the first try and fixed, with tests. The A–F scoring is the LLM part: `/career-ops pipeline` in the morning. |
| 4. Tailored CV + cover letter (HubSpot, Principal Software Engineer) | CV: payload from the example CV only → `build-cv-html.mjs` → `generate-pdf.mjs --format=a4` → **1 page A4**. Cover letter: `generate-cover-letter.mjs` → **1 page A4**, "Dear Hiring Manager … Yours faithfully". |
| 5. `verify-cv-facts.mjs` | CV **passed**. Cover letter text **passed**. The renderer's built-in gate also warned on a verb drift ("cut" vs the source's "reduced"), which is the gate working. |
| 6. Tracker | Two tracker-addition TSVs (HIQA with `closes 2026-12-14`; the Adecco agency post with `via Adecco`, company `?` as a Block G signal) → `merge-tracker.mjs` (+2) → `closing-soon.mjs --within 30` lists HIQA, 13 days. |
| JobSpy plugin | **Not run**: the agent's permission policy refused a live Indeed/LinkedIn scrape (see Blocked). |

## Blocked

- **Windows drive-letter casing (worked around).** This agent's shell runs with cwd `c:\…`. `generate-pdf.mjs` refuses its own temp HTML (`net::ERR_FAILED`) unless paths use `C:\…`. Workaround: run from an uppercase-`C:` shell (README-IE troubleshooting). Same root cause as several baseline test failures.
- **Lost first resolver result (recovered).** Pass 2's `--merge` edit had not applied, so the run overwrote pass 1's results. The merge was rewritten (with a `.bak` safety copy) and the remaining ~450 companies re-run.
- **JobSpy live smoke run not executed.** The agent's permission policy refused a live Indeed/LinkedIn scrape. The plugin is unit-tested, the venv is installed and the import is verified. Running it once is left to the owner's explicit choice (README-IE §4).
