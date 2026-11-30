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

## Blocked

(nothing yet)
