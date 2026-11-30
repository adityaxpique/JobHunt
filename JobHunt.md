# Build brief: **career-ops-ie** — a personal, Ireland-focused job hunt pipeline built on career-ops

You are setting up and extending a personal job-hunting system, **unattended, overnight**. Nobody will answer questions. Read this whole file first, then work through the milestones in order. Where this brief is silent, make a reasonable choice, log it in `DECISIONS-IE.md` and keep going.

---

## 1. Goal

The owner is job hunting **in Ireland** and wants one pipeline that:
1. **Finds** jobs from every reasonable Irish source (multinational and startup career pages, Irish job boards, public sector, universities, agencies, and the big aggregators where it's safe).
2. **Scores** each job against his profile.
3. **Generates** a tailored CV and cover letter per job from his real CV and project details. **Nothing invented**: every claim must trace to his source documents.
4. **Tracks** everything.
5. **Stops before applying.** He opens the posting and applies **manually**. Never submit, never fill application forms, never log in to job sites.

**Approach: don't build from scratch.** Use **career-ops** (`https://github.com/santifer/career-ops`, MIT licence), a mature, local-first job search system built for Claude Code. It already has:
- scanning across 150+ providers, including Greenhouse, Lever, Ashby, Workday, SmartRecruiters, Workable, Personio, Teamtailor, Recruitee, **HireHive** (an Irish ATS), SuccessFactors, iCIMS, Taleo, Phenom, Eightfold and Avature
- A–F job evaluation
- tailored CV and cover letter generation with a **fact-verification gate** (`verify-cv-facts.mjs`)
- PDF output, liveness checks, de-duplication, a tracker, a dashboard, a Gmail plugin and a LinkedIn-alerts plugin

Your job is to **install it, keep it updatable, and make it excellent for Ireland**:
- Irish employer coverage
- Irish job boards and public sector sources
- Irish CV and cover-letter conventions
- Irish market signals (work-authorisation wording, agencies, closing dates)

Make additive, fork-local changes so upstream updates keep working.

---

## 2. Ground rules (read before touching anything)

- **Read career-ops' own docs first and follow its conventions**: `AGENTS.md`, `ARCHITECTURE.md`, `DATA_CONTRACT.md`, `CONTRIBUTING.md` (especially the **Source Indexing Policy**), `providers/ADDING_A_PROVIDER.md`, `plugins/README.md`, `modes/regional/eu-swe.md`, `LEGAL_DISCLAIMER.md`.
  - Where they conflict with this brief on **commit attribution**, this brief wins (§12).
  - On everything else (architecture, provider contract, user/system layers), career-ops wins.
- **System vs user layer**: never edit upstream system files unless there's no alternative.
  - Put Ireland changes in user-layer files (`portals.yml`, `config/*`, `modes/_profile.md`, `modes/_custom.md`, `voice-dna.md`, `article-digest.md`), in **new** files declared in `config/local-paths.txt` (fork-local paths), or in `plugins.local/`.
  - If you must patch a system file, record it in `DECISIONS-IE.md` with the reason and the exact diff summary, so it can be re-applied after upstream updates.
- **No invented personal facts.** You don't have the owner's CV yet unless it's in `documents/` (§5). Never fill profile fields, skills, metrics, salary expectations or work-authorisation status with guesses. Use clearly marked `TODO(owner)` placeholders.
- **Respect sources.** Public, no-login access only. No CAPTCHA solving, no login automation, no bypassing anti-bot measures. Bounded requests per host, honouring `Crawl-delay`. Identify the client honestly (career-ops already handles the user agent; reuse it).
- **Personal data never leaves the machine via git.** Keep career-ops' default `.gitignore` for PII (CV, documents, data, reports, output). Don't weaken it, even though the repo will be private.

---

## 3. Repository setup

1. Clone upstream into the working directory: `git clone https://github.com/santifer/career-ops.git .` (or into `career-ops-ie/` if the directory isn't empty; follow whatever the owner prepared).
   - If `origin` is already configured to the owner's **private** GitHub repo, keep it, and add upstream as `upstream`.
   - If not, rename the cloned remote to `upstream` and leave `origin` unset; note it in PROGRESS.
2. Keep upstream's `LICENSE` and attribution intact (MIT).
3. Install: Node (check `package.json` engines: `^22.13.0 || >=23.4.0`), `npm install`, `npx playwright install chromium`. Go is optional (dashboard only; skip it if it's not installed).
4. Run `node doctor.mjs` and `node test-all.mjs`. Record the **baseline** pass/fail counts in `PROGRESS-IE.md` before changing anything. Don't "fix" pre-existing upstream failures; just record them.
5. Confirm how career-ops' own updater works (`update-system.mjs`) and that your fork-local files survive it: run it in a dry/check mode if available, or inspect `lib/update-manifest.mjs`. Document the safe update procedure in `README-IE.md`.

---

## 4. Ireland coverage plan (the core of the work)

### 4.1 Irish employers on known ATS → `portals.yml`

Build a **seed list of 250+ employers hiring in Ireland**, across:
- **Big tech EMEA hubs:** Google, Meta, Microsoft, Amazon/AWS, Apple (Cork), Salesforce, LinkedIn, TikTok, Stripe, Workday, HubSpot, Indeed, Pinterest, Dropbox, Zendesk, Etsy, Squarespace, Airbnb, Uber, Shopify, Oracle, SAP, IBM, Intel (Leixlip), Analog Devices (Limerick), Dell, Qualcomm, Mastercard, Fiserv, Visa, PayPal, eBay, Twitter/X, Yahoo, Riot Games, EA, Activision Blizzard.
- **Irish-founded scale-ups and startups:** Intercom, Fenergo, Wayflyer, Flipdish, Tines, Workhuman, Vela/Version 1, Personio Dublin, Kitman Labs, LetsGetChecked, Teamwork, Manna, Evervault, Wayflyer, CarTrawler, Fonoa, Glofox, Tray.io, Phorest, Pointy, Nuritas, Huckletree companies, and Enterprise Ireland HPSU-style companies you can identify.
- **Finance and fintech:** AIB, Bank of Ireland, PTSB, Revolut, Citi, JPMorgan, State Street, BNY, Northern Trust, Fidelity, Susquehanna (SIG), Optiver? (verify Irish presence), Davy, Fexco, Stripe, Coinbase (verify).
- **Consulting and services:** Accenture, Deloitte, PwC, EY, KPMG, Grant Thornton, BearingPoint, Version 1, Cognizant, Infosys, TCS, Capgemini, Kainos.
- **Pharma, medtech and semis:** Pfizer, J&J, Medtronic, Boston Scientific, Stryker, Abbott, MSD, Lilly, Regeneron, ICON, Amgen, Takeda, AbbVie.
- **Telco, media, energy and other large Irish employers:** Eir, Vodafone, Three, ESB, Bord Gáis, Ryanair, Aer Lingus, CRH, Kerry Group, Glanbia, Smurfit Westrock, RTÉ, An Post, DAA.
- Add more where you find them, e.g. via IDA Ireland client lists, Enterprise Ireland portfolios, Dublin tech community lists, or Irish tech news.
- **Every company must be verified to actually hire in Ireland** (an Irish location on its careers board). Drop it if not.

For each company:
- Use career-ops' own tools (`discover-ats.mjs`, `verify-portals.mjs`, `audit-portals.mjs`) to resolve the ATS and board slug.
- Add it to `portals.yml` with a **location filter for Ireland**: Dublin, Cork, Galway, Limerick, Waterford, Athlone, Shannon, Sligo, Kilkenny, Belfast (optional, NI; make it a toggle), "Ireland", "IE", "Remote – Ireland", "Remote – EMEA" (toggle).
- Follow the portals.yml conventions documented in `templates/portals.example.yml`; reuse existing entries where upstream already lists the company.
- Prefer the employer's own career board over agency or aggregator copies.
- Record resolution stats in `docs/IE_COVERAGE.md`: how many companies, which ATS each uses, how many unresolved and why.

### 4.2 Irish job boards and sector sources → research first, then build

Investigate each source below. For each, record in `docs/IE_SOURCES.md`:
- URL
- what it covers
- access method (public JSON/API, RSS, server-rendered HTML, email alerts only, login-gated)
- terms and anti-bot notes
- **verdict**, one of:
  - `provider`: eligible under career-ops' Source Indexing Policy → build it in `providers/`, fork-local
  - `rss/feed`: use the existing feed or sitemap or WordPress job-feed helpers if they apply
  - `email-alerts`: the owner subscribes to the site's alerts; ingest them via the Gmail plugin (§4.4)
  - `opt-in-plugin`: personal-use scraper behind an explicit opt-in (§4.3)
  - `skip`: with the reason

Sources to cover (add any others you discover):

**Irish boards**
- IrishJobs.ie
- Jobs.ie
- Indeed Ireland (ie.indeed.com)
- LinkedIn Jobs (Ireland)
- Glassdoor Ireland
- gradireland.com (graduate roles)
- Recruit Ireland
- Jobs in Ireland portals you find
- **EURES** (EU job mobility portal; check for Irish vacancies and any public API)

**Public sector**
- **publicjobs.ie** (Public Appointments Service: civil and public service)
- HSE careers
- local authorities (Local Government jobs portal and individual councils)
- Defence Forces / An Garda Síochána civilian roles, if listed publicly
- semi-states with their own boards (ESB, Bord Gáis, Irish Water/Uisce Éireann, Coillte, DAA, An Post, RTÉ)

**Universities and research**
- TCD, UCD, DCU, UCC, University of Galway, UL, Maynooth, TU Dublin, ATU, MTU, SETU
- research centres (ADAPT, Insight, Lero, CONNECT, Tyndall)
- Find which ATS or portal each uses. Many will already be covered by an existing provider (Workday, SuccessFactors, Taleo, Avature, CoreHR-type systems); add them to `portals.yml` if so.

**Recruitment agencies** (a large share of Irish tech hiring)
- Morgan McKinley, Hays Ireland, Sigmar, Cpl, Robert Walters, Harvey Nash, Collins McNicholas, Reperio, Stelfox, Head Hunt International, Brightwater, Lincoln
- Check their public job feeds. Agency postings get an `agency` flag and a de-duplication pass against direct employer postings (career-ops has agency and duplicate tooling; reuse it, e.g. `templates/agency-licensing.yml`, `detect-reposts.mjs`, `dedup-tracker.mjs`).

**Startup and remote boards that list Irish roles**
- check the existing providers (wellfound, getro, himalayas, remote boards, hackernews) and configure them for Ireland or EMEA-remote

### 4.3 Opt-in plugin for the big aggregators: `plugins.local/jobspy-ie/`

Indeed, LinkedIn and Glassdoor aren't eligible as core providers, but the owner wants them covered for personal use.
- Build a **local plugin** (follow `plugins/README.md`; plugins are off by default and enabled in `config/plugins.yml`) that calls a small Python helper using **python-jobspy** (`pip install -U python-jobspy` in a dedicated venv under `plugins.local/jobspy-ie/.venv`).
- Sites: `indeed` (`country_indeed="Ireland"`), `linkedin` (guest search only, **no login**), `glassdoor` (Ireland), `google`.
- Searches come from the owner's target roles in `config/profile.yml` (multiple search terms) × Irish locations.
- **Politeness and risk controls:** small `results_wanted` (default 25 per site per term), `hours_old` default 72, randomised delays between searches, one run per day by default. Stop that site for the run on any 429 or block; never rotate proxies or try to evade blocks.
- Output goes into career-ops' pipeline in the normalised shape. Then dedupe against direct employer postings, and **prefer the employer's own URL** when the same job exists on its ATS.
- Write the risks plainly in the plugin README: personal low-volume use only; sites may block or change; LinkedIn guest endpoints are unofficial; never use a logged-in session.
- **Default: disabled.** Enable it only in `config/plugins.example.yml` docs, not in the live config.

### 4.4 Email alerts: covers sites that can't be read directly

- Configure and document the existing **Gmail plugin** and the **LinkedIn-alerts** plugin.
- Add parsers (fork-local) for job-alert emails from IrishJobs.ie, Jobs.ie, Indeed and publicjobs.ie, if those sites send alerts. Use **synthetic sample emails** you write yourself as test fixtures (never real inbox content).
- Write `docs/IE_ALERTS.md`: which alerts the owner should subscribe to, with which search settings, and how they flow into the pipeline.

### 4.5 Irish market calibration: `modes/regional/ie.md` (fork-local) + profile wiring

Mirror the structure of `modes/regional/eu-swe.md` (advisory; never a substitute for official guidance). Cover:
- **CV conventions in Ireland:**
  - called a "CV"
  - usually 2 pages, A4
  - no photo, date of birth, marital status or nationality unless legally required
  - Irish/British spelling (`-ise`, "programme")
  - reverse-chronological
  - education shows the grade (e.g. 2.1, Distinction)
  - a short profile summary at the top
  - links to GitHub/portfolio
  - Configure CV generation to A4 and check the existing templates render cleanly on 2 pages.
- **Cover letters:** concise (≤ 1 page), addressed to the named hiring manager when the JD gives one, mentions the specific role and company, with 2–3 evidence-backed reasons.
- **Work authorisation signals:**
  - Detect phrases in JDs like "must have the right to work in Ireland/EU/EEA", "no visa sponsorship", "sponsorship available", "Stamp 1G", "Stamp 4", "Critical Skills Employment Permit", "General Employment Permit", "EU passport required", "security clearance".
  - Compare them with a **user-set** field `work_authorisation` in `config/profile.yml`, left as `TODO(owner)`. **Do not guess the owner's status.**
  - Surface mismatches as a flag in the evaluation; don't silently discard jobs.
- **Salary:** EUR, gross annual; note when a posting gives a range. Don't invent benchmarks. If you add Irish salary benchmarks to `config/benchmarks.yml`, cite each source and date in comments, or leave `TODO(owner)`.
- **Public sector specifics:** closing dates are hard deadlines (wire them into `closing-soon.mjs` if possible); there are competition-based processes and panels; application forms often replace CVs (flag "application form required" so the owner knows the tailored CV won't be enough).
- **Agencies:** flag them, detect duplicates of direct postings, and record the agency name in the tracker.
- **Location and commute:** Dublin areas and DART/Luas/commuter-belt context are optional. If the commute plugin applies, document it; otherwise skip it.

---

## 5. Owner profile setup (no invented data)

- If `documents/` contains the owner's CV and project files when you start, run career-ops' intake (`node intake.mjs`, see `modes/intake.md`) in its **propose/dry-run mode** only, and stop at the review step. Write the proposals and leave committing them for the owner, because intake requires human review.
- If `documents/` is empty, prepare everything else and write precise morning instructions:
  - put the master CV (PDF/DOCX), project write-ups and a LinkedIn export (optional) into `documents/`
  - start `claude` in the repo; career-ops' onboarding then walks through the profile by chat
- Pre-fill `config/profile.yml` with **only** non-personal Ireland defaults (currency EUR, Irish locations list, regional mode `ie`, A4) and mark every personal field `TODO(owner)`.
- In `config/cv-facts.json` (fact-gate config), keep upstream's defaults and add Ireland-appropriate forbidden phrases only if they're generic. Don't add personal facts.

---

## 6. End-to-end smoke test (with sample data, not the owner's)

Using career-ops' **example/sample CV** (`examples/`), run:
1. a scan with small limits against ~15 Irish portals from §4.1 plus any new providers
2. a liveness check
3. evaluation of 3 Irish postings (if no LLM CLI or key is available non-interactively, run the zero-token parts and document the rest)
4. tailored CV PDF + cover letter for one posting
5. `verify-cv-facts.mjs` on the outputs
6. a tracker update

Record the results in `PROGRESS-IE.md`. Delete the sample-data outputs afterwards, or keep them only in gitignored folders.

---

## 7. Tests

- Run `node test-all.mjs` after every milestone. **No new failures beyond the recorded baseline.**
- Every new provider gets a suite in `tests/providers/<name>.test.mjs` using **recorded fixtures** (save small, trimmed real responses, or synthetic ones where terms forbid storing). No live network in tests.
- Email-alert parsers are tested against synthetic emails.
- `ie.md` detection rules (work-authorisation phrases, agency flags, application-form flags) are tested on hand-written JD snippets.
- Check that every fork-local file is listed in `config/local-paths.txt`. Run `validate-system-paths-coverage.mjs` (or the equivalent) so upstream's coverage guard passes. If the fork commits `config/local-paths.txt`, follow `config/local-paths.example.txt` instructions.

---

## 8. Milestones (in order; commit and push after each)

| # | Milestone | Done when |
|---|---|---|
| M0 | Clone, remotes (`origin` private if present, `upstream`), install, doctor, baseline tests recorded | `PROGRESS-IE.md` has the baseline |
| M1 | Read career-ops docs; write `docs/IE_PLAN.md` (how scan → evaluate → generate → track fits together, where Ireland changes go, how updates stay safe) | plan committed |
| M2 | Owner profile scaffolding with `TODO(owner)` fields; intake proposals if documents exist | no invented facts; doctor still passes |
| M3 | `modes/regional/ie.md` + profile wiring + A4 CV check + detection rules with tests | tests pass |
| M4 | Irish employers: 250+ candidates → ATS resolved and verified → `portals.yml` with Ireland location filters; `docs/IE_COVERAGE.md` | `verify-portals.mjs` mostly green; stats documented |
| M5 | Irish boards / public sector / universities / agencies research → `docs/IE_SOURCES.md` verdicts | every listed source has a verdict |
| M6 | Build eligible new providers (fork-local) with fixture tests; add university and semi-state boards to `portals.yml` | providers scan in the smoke test |
| M7 | `plugins.local/jobspy-ie/` opt-in plugin (disabled by default) with politeness controls + README | runs when enabled; dedupe prefers employer URLs |
| M8 | Email-alert ingestion for Irish boards + `docs/IE_ALERTS.md` | parser tests pass |
| M9 | Smoke test end to end with sample data (§6) | results recorded |
| M10 | `README-IE.md`: morning setup, daily workflow, manual-apply flow, enabling plugins, alert subscriptions, safe upstream updates, troubleshooting | a clear runbook |

If you're stuck on something for ~30 minutes, write it under "Blocked" in `PROGRESS-IE.md`, take the simplest workaround and move on.

---

## 9. Daily workflow to document in `README-IE.md`

Something like this, adapted to the actual career-ops commands:
1. `node scan.mjs` (+ the JobSpy plugin if enabled) → new Irish jobs into the pipeline, deduped, dead postings removed
2. In Claude Code: `/career-ops` triage/evaluate the new batch → A–F scores with Irish flags (work authorisation, agency, application form, closing date)
3. For the best matches: generate the tailored CV PDF + cover letter → fact gate → the owner reviews
4. **The owner opens the posting and applies manually**, then marks it applied in the tracker
5. Follow-ups, interview prep and outcome tracking with the existing career-ops modes
6. Weekly: `verify-portals.mjs` / portal health review; add new companies

---

## 10. What "all sources covered" means honestly

Put this table at the top of `docs/IE_SOURCES.md`:
- **Directly scanned (most reliable):** employer career boards on ATS providers, public sector and university boards where public
- **Via email alerts:** boards that only allow access through alerts or that forbid automated reading
- **Via the opt-in personal plugin:** Indeed / LinkedIn (guest) / Glassdoor / Google Jobs (low volume, may break)
- **Not covered:** anything behind a login or CAPTCHA, with the reason

---

## 11. Guardrails for working overnight

- **Never block on a question.** Decide, log it, continue.
- **Never apply, never submit forms, never log in, never solve CAPTCHAs.**
- Network politeness: bounded requests per host, respect `Crawl-delay`, cache responses (career-ops' HTTP cache), stop a source on 429 or blocks.
- No owner PII in commits, logs or fixtures. Fixtures are synthetic or trimmed public postings.
- Don't run the JobSpy plugin in tests. In the smoke test, run it at most once with tiny limits, and only if Python is available.

---

## 12. Git and commit rules (these override career-ops' defaults)

- Remotes: `origin` = the owner's **private** repo (if configured), `upstream` = career-ops. Never push to upstream.
- After each milestone: run the tests, update `PROGRESS-IE.md` and `DECISIONS-IE.md`, commit, then `git push origin main` (or the default branch). If a push fails or `origin` isn't set, keep committing locally and note it in PROGRESS. Never force-push or rewrite history.
- **Commit messages contain no AI attribution:** no `Co-Authored-By` trailer, no "Generated with Claude Code" line, even if career-ops' contributor docs suggest otherwise. Use plain conventional messages (`feat(ie): publicjobs.ie provider`). Don't change the git `user.name` / `user.email` config.

---

## 13. Morning summary

At the end, write a **"Morning summary"** at the top of `PROGRESS-IE.md`:
- what works and what doesn't
- coverage numbers (employers resolved, sources by verdict)
- which providers and plugins were added
- smoke-test results
- the **exact steps the owner must do** (drop CV and project files in `documents/`, run onboarding, set `work_authorisation`, subscribe to alerts, optionally enable the JobSpy plugin)
- the top 5 next improvements
