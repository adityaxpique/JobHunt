# career-ops-ie plan: how the pipeline fits together and where Ireland changes go

Fork-local doc (career-ops-ie). Upstream's own maps are `ARCHITECTURE.md`,
`DATA_CONTRACT.md` and `docs/ARCHITECTURE.md`; this page only says how the
Ireland layer plugs into them.

## 1. The pipeline as career-ops runs it

```
 sources                    scan (zero-token)                evaluate (LLM)             generate (LLM + gates)          track
 ─────────                  ─────────────────                ──────────────             ───────────────────────         ─────
 portals.yml                node scan.mjs                    /career-ops pipeline       /career-ops pdf | cover          data/applications.md
  tracked_companies  ─┐      providers/*.mjs per entry ─┐     modes/oferta.md           generate-pdf.mjs (A4)            batch/tracker-additions/*.tsv
  job_boards         ─┤      filters: title, location,  ├──►  + modes/_shared.md   ──►  generate-cover-letter.mjs   ──►  merge-tracker.mjs
 plugins (opt-in)    ─┤      salary, age, blacklist     │     + modes/_profile.md        verify-cv-facts.mjs (gate)       set-status.mjs
  gmail / jobspy-ie  ─┘      dedup: scan-history.tsv,   │     + modes/_custom.md         verify-ats.mjs                   closing-soon.mjs, followups
 email alerts / paste        listingIdentity, url-key   │     → reports/NNN-*.md
                             → data/pipeline.md  ───────┘     (A–G blocks, 1–5 score)

 check-liveness.mjs runs before an evaluation spends tokens; posting-guard.mjs cleans untrusted JD text first.
 The owner applies by hand on the employer's page, then: node set-status.mjs --report N Applied
```

- **Scan** reads public, no-auth sources only, through `providers/` (one module per
  ATS/board, auto-registered by `providers/_registry.mjs`). Output is URLs + title +
  company + location in `data/pipeline.md`. No LLM is involved.
- **Evaluate** is the `oferta` mode: an LLM reads the JD (after `posting-guard.mjs`)
  plus `cv.md`, `config/profile.yml`, `modes/_profile.md` and `modes/_custom.md`, and
  writes a report with blocks A–G and a 1–5 score. Block G covers posting legitimacy.
- **Generate** is the `pdf` / `cover` modes. Content comes only from user-layer sources
  (`cv.md`, `article-digest.md`, the profile files). `verify-cv-facts.mjs` checks every
  claim against `config/cv-facts.json` before a PDF is accepted.
- **Track:** a TSV per evaluation in `batch/tracker-additions/`, merged with
  `merge-tracker.mjs`. Status changes go through `set-status.mjs` only.

## 2. Where the Ireland layer plugs in

| Concern | Ireland change | Layer / file |
|---|---|---|
| Which employers are scanned | 250+ Irish-hiring employers, each verified to list an Irish posting | `ie/employers-candidates.yml` → `ie/resolve-ie-employers.mjs` → `ie/templates/portals.ie.yml` → installed as `portals.yml` (user layer) |
| Location filtering | `location_filter` for Irish cities/counties; NI and Remote-EMEA toggles | `portals.yml` (generated from `ie/build-portals.mjs` flags) |
| New sources | providers for eligible Irish boards (public sector, universities) | `providers/*-ie.mjs` + `tests/providers/*-ie.test.mjs` |
| Aggregators (Indeed, LinkedIn guest, Glassdoor, Google) | opt-in personal plugin, off by default | `plugins.local/jobspy-ie/` |
| Email alerts (IrishJobs, Jobs.ie, Indeed, publicjobs.ie) | alert parsers and synthetic fixtures | `ie/alerts/` + `docs/IE_ALERTS.md` |
| Market calibration | CV/cover conventions, work authorisation, salary, public sector, agencies | `modes/regional/ie.md` |
| Deterministic Irish flags | work-authorisation phrases, agency, application form, closing date (Irish date formats) | `ie/ie-signals.mjs` (CLI + library), tests in `tests/ie-signals.test.mjs` |
| Telling every mode to use the Irish rules | house rule: read `modes/regional/ie.md` and run `ie-signals` on Irish JDs | `modes/_custom.md` (user layer; template in `ie/templates/_custom.ie.md`) |
| Profile defaults | EUR, A4 (`page_format: a4`), Irish locations, `work_authorisation: TODO(owner)` | `config/profile.yml` (template in `ie/templates/profile.ie.yml`) |

Nothing in this table edits an upstream system file. If one ever has to be
patched, the diff is recorded in `DECISIONS-IE.md` → "System-file patches".

## 3. How updates stay safe

1. `node update-system.mjs check` reports a new career-ops release.
2. `node update-system.mjs apply --confirm` checks out only `SYSTEM_PATHS`
   (`lib/update-manifest.mjs`) from the release tag, then commits.
   - The user layer (`portals.yml`, `config/*`, `modes/_profile.md`, `modes/_custom.md`, `data/`, ...) is never touched.
   - Paths in `config/local-paths.txt` (`ie/`, `*-IE.md`, `JobHunt.md`) are never touched.
   - Fork files inside system directories (`providers/*-ie.mjs`, `tests/*ie*`,
     `docs/IE_*.md`, `modes/regional/ie.md`) survive because the checkout adds and overwrites
     upstream files but never deletes files upstream does not ship (DECISIONS-IE.md D-003).
3. Alternatively, `git fetch upstream && git merge upstream/main` works: the fork only *adds* files, so merges are conflict-free except `.gitignore` (the appended negation block).
4. After either route: `node test-all.mjs`, compare with the baseline in `PROGRESS-IE.md`, `git push origin main`.
