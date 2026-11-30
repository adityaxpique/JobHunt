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
- `providers/*-ie.mjs`

**D-004 · Commit attribution.** Per the brief §12, commits carry no AI trailer
and the git identity is left as configured.
