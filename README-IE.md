# career-ops-ie: runbook

Your Ireland-focused job-hunting setup, built on
[career-ops](https://github.com/santifer/career-ops) (MIT). career-ops does the
scanning, A-H evaluation reports with a 1–5 score, tailored CVs and cover letters, the fact gate and the
tracker. This fork adds Irish employers, Irish sources, Irish CV conventions and
Irish market flags, without editing career-ops' own files.

| Guarantee | What it means |
|---|---|
| **Human-in-the-Loop** | The AI evaluates and recommends; you decide and act. The system never submits an application, and you always have the final call <!-- hitl: absolute guarantee. Do not add "automatically", "by itself", "without your permission" or any other hedge when translating this row. --> |

It finds, scores and drafts. You open the posting and apply by hand.

- What runs overnight and what's left for you: `PROGRESS-IE.md` (morning summary at the top)
- Why things are the way they are: `DECISIONS-IE.md`
- Sources and verdicts: `docs/IE_SOURCES.md` · employer coverage: `docs/IE_COVERAGE.md` · email alerts: `docs/IE_ALERTS.md` · architecture: `docs/IE_PLAN.md`

---

## 1. Morning setup (once, about 30 minutes)

> Run commands from a normal terminal (PowerShell or Windows Terminal) opened in
> `C:\Study\PythonProjects\JobHunt`. **Use an uppercase `C:`.** Some career-ops
> checks compare paths case-sensitively, and a `c:\…` working directory breaks
> PDF rendering on this machine (see Troubleshooting).

1. **Install the Irish defaults** (copies templates, never overwrites):
   ```powershell
   node ie/install-ie.mjs
   ```
   This writes:
   - `config/profile.yml`: EUR, A4, Irish locations, every personal field `TODO(owner)`
   - `modes/_custom.md`: the Irish house rules
   - `config/cv-facts.json`: the fact-gate config
   - `portals.yml`: the Irish employers and boards
2. **Put your documents in `documents/`:**
   - your master CV (PDF or DOCX)
   - project write-ups (Markdown, PDF or DOCX; one per project is fine)
   - optionally, your LinkedIn data export
3. **Start Claude Code in the repo and run onboarding:**
   ```powershell
   claude
   ```
   Then say: *"Set up my profile from my documents."* career-ops' onboarding and
   `intake` mode read `documents/` and **propose** source-annotated additions to
   `cv.md`, `config/profile.yml`, `modes/_profile.md` and `article-digest.md`. Nothing is written
   until you confirm each proposal.
4. **Fill every `TODO(owner)` field.** The house rule asks for them before the first
   evaluation. The most important ones:
   - `location.work_authorisation`: your right to work in Ireland, one of
     `irish-citizen`, `uk-citizen-cta`, `eu-eea-swiss-citizen`, `stamp-4`, `stamp-1g`,
     `critical-skills-permit`, `general-employment-permit`, `needs-sponsorship`, or
     `other: …`. It is compared with each JD's work-authorisation wording, and a
     mismatch is **flagged, never used to hide a job**.
   - `target_roles.primary`: your target titles. These also drive the scanner's
     title filter and the JobSpy plugin's searches.
   - `compensation.target_range` / `minimum` in EUR.
5. **Narrow the scanner to your titles:**
   ```powershell
   node ie/build-portals.mjs --force          # takes titles from target_roles.primary
   # or: node ie/build-portals.mjs --force --titles "Software Engineer,Data Engineer"
   # toggles: --ni (include Northern Ireland), --emea (include Remote-EMEA)
   # or set location.include_northern_ireland / include_remote_emea in config/profile.yml
   ```
6. **Check the setup:**
   ```powershell
   node doctor.mjs
   node validate-profile.mjs
   node validate-portals.mjs
   ```
7. **Subscribe to email alerts** for the sites that can't be scanned directly
   (IrishJobs.ie, Jobs.ie, Indeed, LinkedIn, HSE, universities, agencies), following
   `docs/IE_ALERTS.md`.
8. *(Optional)* **Enable the JobSpy plugin** (section 4).

## 2. Daily workflow

1. **Scan** (zero tokens, about 10–20 minutes for the Irish list):
   ```powershell
   node scan.mjs
   node plugins.mjs run ie-alerts      # if you saved alert emails to data/alerts-inbox/
   node linkedin-watch.mjs             # if you saved LinkedIn alerts to data/linkedin-alerts/
   node plugins.mjs run jobspy-ie      # only if you enabled it; once a day at most
   ```
   New jobs land in `data/pipeline.md`, deduped against what you've already seen.
   publicjobs.ie closing dates are recorded automatically (scan-history `closes_at`).
2. **Triage and evaluate** in Claude Code:
   `/career-ops triage`, then `/career-ops pipeline`. Each report gets a 1–5 score plus the Irish flags:
   - work authorisation (vs your profile)
   - agency posting
   - application form required
   - closing date
   - salary as stated

   Dead postings are dropped by `check-liveness.mjs` before tokens are spent.
3. **Generate** for the best matches (4.0+): `/career-ops pdf` (A4 CV, at most 2 pages,
   Irish spelling) and `/career-ops cover`. The fact gate (`verify-cv-facts.mjs`) blocks any
   claim that isn't in your `cv.md` / `article-digest.md`. Review the PDF yourself.
4. **Apply manually.** Open the posting URL from the report: the employer's own page,
   not the aggregator. Fill the form yourself and submit. Then:
   ```powershell
   node set-status.mjs --report <N> Applied
   ```
5. **Follow up:** `/career-ops followup`, `/career-ops interview-prep`, `/career-ops outcome`.
   Deadlines: `node closing-soon.mjs --summary --within 7`.
6. **Weekly:** `node verify-portals.mjs`, `node audit-portals.mjs`. Add new employers to
   `ie/employers-candidates.yml`, then:
   ```powershell
   node ie/resolve-ie-employers.mjs --discover --merge --only "New Co,Other Co"
   node ie/build-portals.mjs --force
   ```

### Public-sector and university jobs

- Competitions on publicjobs.ie, HSE, councils and universities usually need their own **application
  form**. Reports flag `application form required`: the tailored CV is supporting
  material, not the application.
- Closing dates are hard deadlines, often at a set time such as 3pm.
- Panels are formed, and a "no" now can turn into an offer later.

## 3. The manual-apply flow, step by step

1. In the report, read the `**URL:**` line. It is the employer's own page whenever one was found.
2. Open it in your browser and check the role is still open.
3. Upload the PDF from `output/` and paste the cover letter. Answer the form's questions
   yourself (`/career-ops apply` can draft answers for you to copy; it never clicks Submit).
4. Submit.
5. Run `node set-status.mjs --report <N> Applied --note "via employer site"`.

## 4. Plugins (all off by default)

| Plugin | What it does | Enable |
|---|---|---|
| `jobspy-ie` (`plugins.local/`) | Indeed IE, LinkedIn guest search, Glassdoor IE and Google Jobs; personal, low volume, may break | Read `plugins.local/jobspy-ie/README.md` (risks), create the venv, then add `jobspy-ie: { enabled: true }` to `config/plugins.yml` |
| `ie-alerts` (`plugins.local/`) | Parses saved alert `.eml` files from `data/alerts-inbox/` | `ie-alerts: { enabled: true }` |
| `gmail` (bundled) | Pulls alert emails from a Gmail label | `docs/IE_ALERTS.md` route B |

The ready-to-copy blocks are in `ie/templates/plugins.ie.example.yml`. Copy them into
`config/plugins.yml`, which is your file and gitignored.

## 5. Safe upstream updates

The fork only **adds** files:

- `ie/`, `README-IE.md`, `PROGRESS-IE.md`, `DECISIONS-IE.md` and `JobHunt.md` are declared in `config/local-paths.txt`, which the updater never touches.
- `providers/*-ie.mjs`, `tests/*ie*`, `docs/IE_*.md` and `modes/regional/ie.md` live in upstream directories. They survive because the updater adds and overwrites upstream files but never deletes yours (DECISIONS-IE.md D-003).
- Your data (`config/`, `portals.yml`, `modes/_custom.md`, `data/`, `reports/`, `output/`) is user layer and never touched.

Two ways to update, both safe:

```powershell
# A. career-ops' own updater (installs the latest release)
node update-system.mjs check
node update-system.mjs apply --confirm
# B. or merge upstream main with git
git fetch upstream
git merge upstream/main          # the only conflict-prone file is .gitignore (our appended block)
```

Then:

```powershell
node test-all.mjs --quick        # compare with the baseline in PROGRESS-IE.md
node validate-system-paths-coverage.mjs
node test-all.mjs --only ie       # the fork's own suites
git push origin main             # never push to upstream
```

If an update ever renames something the fork uses (`providers/_http.mjs`,
`lib/yaml-document.mjs`, `url-key.mjs`, `path-resolver.mjs`), the `ie` suites fail
loudly. Fix the import in `ie/` or `providers/*-ie.mjs`.

## 6. Troubleshooting

| Symptom | Fix |
|---|---|
| `PDF generation failed: page.goto: net::ERR_FAILED at file:///c:/…` | Run from a shell whose working directory is `C:\…` (uppercase drive), or pass absolute `C:\…` paths. A lowercase `c:` working directory trips career-ops' case-sensitive local-file guard on Windows. The same cause is behind several baseline test failures in `PROGRESS-IE.md`. |
| `portals.yml exists; pass --force` | `node ie/build-portals.mjs --force` regenerates it. Hand edits are lost, so put your own companies in `ie/manual-entries.yml`. |
| A board shows 0 jobs or errors in `verify-portals` | The employer moved ATS. Re-run `node ie/resolve-ie-employers.mjs --discover --merge --only "Name"`, then rebuild. |
| JobSpy: `site_stopped … 429/403` | Expected now and then: that site blocked the run. Don't retry; try tomorrow or drop the site from `sites:`. |
| JobSpy: `no venv found` | Create the venv (plugin README → Setup). |
| An Irish job was filtered out by location | Add the place to `ie/ie-locations.mjs` → `IE_CITIES` and rebuild portals. Or check `data/scan-history.tsv` for `skipped_location`. |
| `TODO(owner)` keeps being asked | Fill it in `config/profile.yml`. Placeholders are treated as missing on purpose. |
