# career-ops-ie: decisions log

Every choice the brief left open, and every place the fork touches an upstream
file. Re-apply the "System-file patches" section after an upstream update if
the updater reports the files as locally edited.

## Decisions

**D-001 · Repo and remotes.** `origin` was already the owner's private repo
(empty), so upstream history was fetched into it: `upstream` = career-ops,
local `main` = `upstream/main` with upstream tracking removed. History is upstream's
plus fork commits on top, so `git merge upstream/main` (or career-ops' own
updater) keeps working.

**D-002 · Where Ireland changes live.**
- Code, templates and data that are the fork's own → `ie/` (declared in
  `config/local-paths.txt`, committed).
- User-layer files career-ops gitignores (`portals.yml`, `config/profile.yml`,
  `modes/_custom.md`, `config/plugins.yml`) stay untracked as upstream intends.
  Their Ireland **templates** are committed under `ie/templates/`, and
  `node ie/install-ie.mjs` copies them into place without overwriting an existing file.
  This keeps the coverage work versioned without committing a user-layer file.
- `plugins.local/jobspy-ie/` is committed through an appended `.gitignore`
  negation (no personal data; its `.venv/` stays ignored).

**D-003 · Fork files inside upstream system directories.** The brief asks for
`providers/<name>.mjs`, `tests/...`, `docs/IE_*.md` and `modes/regional/ie.md`.
These directories are whole `SYSTEM_PATHS` entries, and `localUserPaths()` refuses
to declare any path inside them. They are therefore committed in the fork
**without** a local-paths declaration. This is safe because `update-system.mjs apply`
checks the system paths out from the release tag (adding and overwriting upstream
files) and never deletes a file upstream does not ship. Collisions are avoided
by naming: every such file carries `ie`/`IE_` in its name. Current list:
- `modes/regional/ie.md`
- `docs/IE_PLAN.md`, `docs/IE_COVERAGE.md`, `docs/IE_SOURCES.md`, `docs/IE_ALERTS.md`
- `tests/ie-*.test.mjs`, `tests/providers/*-ie.test.mjs`
- `tests/fixtures/oleeo-ie-page*.html`, `tests/fixtures/ie-alerts/` (synthetic)
- `providers/*-ie.mjs`

**D-004 · Commit attribution.** Per the brief §12, commits carry no AI trailer
and the git identity is left as configured.

**D-005 · Verification rule for employers.** An employer counts as "hiring in
Ireland" only if a live posting's location (or Lever-style country code) is in
the Republic of Ireland when probed (`ie/ie-locations.mjs`). Slug guesses from
`discover-ats.mjs` that showed no Irish posting are dropped, never written
disabled: probes showed them to be same-name companies (e.g. "Google" → a 1-job
Breezy board). Registry boards with no Irish posting are written `enabled: false`.

**D-006 · Location filter.** `always_allow` = Irish cities and counties (rescues
"London; Dublin" multi-location posts). `allow` adds "Ireland"/"IRL". `block` =
Northern Ireland places unless `--ni`. `block_hard` = US homonyms ("Dublin, OH",
"Dublin, CA", …). `remote_title_fallback: false`, so a "Remote" title cannot rescue a
non-Irish posting. Remote-EMEA boards are enabled only with `--emea`. A generic
"Remote" is not allowed, because big employers use it for US-remote roles.

**D-007 · Title filter default.** The owner's target roles are unknown, so the
generated `title_filter` uses a broad tech/business keyword list marked
`TODO(owner)`. It is replaced by `target_roles.primary` once that is set
(`node ie/build-portals.mjs --force`). This is targeting, not a personal fact.

**D-008 · Work authorisation field.** `location.work_authorisation` (nested, so
`validate-profile.mjs` raises no unknown-key warning) holds the owner's status.
`authorized_in` and `needs_sponsorship` are left **commented out**, because a
`TODO(owner)` string in a boolean field would read as truthy. `ie-signals` returns
`unknown`, never a guess, while the field is unset.

**D-009 · Onboarding with a pre-filled profile.** career-ops' onboarding skips
its profile questions when `config/profile.yml` exists. To keep the owner being
asked, `modes/_custom.md` (installed from `ie/templates/_custom.ie.md`) has a house
rule: any `TODO(owner)` value is treated as missing and asked for before the first
evaluation.

**D-010 · Regional mode wiring without patching the router.** The skill router
(`.agents/skills/career-ops/SKILL.md`) is a system file. Instead of adding an
`ie` route there, the `_custom.md` house rule tells every mode to read
`modes/regional/ie.md` for Irish jobs (or when `location.regional_mode: ie`).

**D-011 · Closing dates.** `oleeo-ie` returns `closesAt` as `YYYY-MM-DD`, which
`scan.mjs` already records in scan-history's `closes_at` column. For other sources
(Irish day-first dates such as "04/12/2026", which `closing-soon.mjs` refuses to
guess), `ie/ie-signals.mjs` converts the date to ISO, and the house rule writes
`closes YYYY-MM-DD` into tracker notes so `closing-soon.mjs` can read it.
`closing-soon.mjs` itself is **not** patched.

**D-012 · Providers built vs deferred.** Built: `oleeo-ie` (publicjobs.ie) and
`eures-ie` (EURES / JobsIreland), both explicit-only (`detect()` claims only
`provider: <id>`), so a future upstream Oleeo/EURES provider cannot collide on URL
detection. Deferred with reasons in `docs/IE_SOURCES.md`: gradireland,
localgovernmentjobs.ie, HSE (client-side JSON), RecruitIreland, EURAXESS, CoreHR
(stateful POST forms; a bare POST answers 403).

**D-013 · Irish boards as aggregators.** Upstream's `url-key.mjs` knows
`indeed.com`, `linkedin.com` and `glassdoor.com`, but not `irishjobs.ie`, `jobs.ie` or
`glassdoor.ie`. The only override (`CAREER_OPS_AGGREGATOR_DOMAINS`) is a global
env var that also changes upstream's repost warnings, so it is not set. The fork's
own code (`ie/alerts/parse-alerts.mjs` `isBoardUrl`, jobspy-ie) layers an Irish
board list on top instead.

**D-014 · Plugins in `plugins.local/`.** `jobspy-ie` and `ie-alerts` are committed
through `.gitignore` negations. The JobSpy venv (`.venv/`) stays ignored. The
plugin README is the authority on risks. Neither plugin is enabled in any config,
and `ie/templates/plugins.ie.example.yml` documents the blocks (upstream's
`config/plugins.example.yml` is a system file and is not edited).

**D-015 · Windows drive-letter casing.** In a session whose working directory is
`c:\…` (lowercase drive, as the VS Code agent shell reports it), career-ops' PDF
renderer refuses the local file (`net::ERR_FAILED`), and several upstream tests fail on
`c:\` vs `C:\`. Running from `C:\…` fixes the renderer. The test failures are
recorded in the baseline and not "fixed" (upstream behaviour).

## System-file patches

None. Every Ireland change is in fork-owned files (see D-002, D-003). The only
upstream-tracked file touched is `.gitignore`, which gained an **appended** block
(local-paths declaration + `plugins.local/` negations), the route
`config/local-paths.example.txt` documents. If an update rewrites `.gitignore`,
re-append:

```
!config/local-paths.txt
!plugins.local/
plugins.local/*
!plugins.local/jobspy-ie/
plugins.local/jobspy-ie/.venv/
plugins.local/jobspy-ie/__pycache__/
ie/data/.discover-*
!plugins.local/ie-alerts/
```
