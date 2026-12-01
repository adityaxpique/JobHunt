# jobspy-ie skill (career-ops-ie)

Use only when the owner has enabled `jobspy-ie` in `config/plugins.yml`.

- Run at most once per day: `node plugins.mjs run jobspy-ie`. Never loop it, never schedule it more often.
- Never pass cookies, tokens, proxies or a logged-in session. If a site is stopped
  ("site_stopped" in the log), report it and move on; do not retry.
- Results are aggregator listings: before evaluating one, confirm the role on the
  employer's own board (AGENTS.md "Confirm at the Employer"), then use the employer URL.
- Run `node ie/ie-signals.mjs` on each JD as usual (agency flag, work authorisation).
