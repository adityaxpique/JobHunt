# Mode: ie — Ireland Application Calibration

<!-- career-ops-ie, fork-local (DECISIONS-IE.md D-003). Not shipped by upstream. -->

Use this mode when the job is in Ireland (or Northern Ireland, when the profile's
`location.include_northern_ireland` is true), or when `config/profile.yml` sets
`location.regional_mode: ie`. `modes/_custom.md` routes every mode here. Apply it
before CV generation, cover letters, form answers or interview prep, and add its
flags to every evaluation report.

This mode is advisory. It does not replace official immigration, employment, tax or
salary guidance. Verify legal facts at runtime from official Irish sources:
- Department of Enterprise, Tourism and Employment (employment permits): enterprise.gov.ie
- Irish Immigration Service Delivery (stamps and permissions): irishimmigration.ie
- Citizens Information: citizensinformation.ie
- Public Appointments Service: publicjobs.ie

## Inputs

1. **JD text or URL**, cleaned by `posting-guard.mjs` first.
2. **Deterministic flags:** `node ie/ie-signals.mjs --in <clean.txt> --json`. It returns
   `workAuth`, `workAuthMatch`, `agency`/`agencyName`, `applicationFormRequired`,
   `publicSector`, `closingDateISO` and `salary`.
3. **CV** at `cv.md` + `article-digest.md`.
4. **Profile:** `config/profile.yml` (especially `location.work_authorisation`) + `modes/_profile.md`.

## Step 1 — Irish hard filters

Build this table in every Irish evaluation report:

| Filter | JD signal | Candidate signal | Risk | Action |
|---|---|---|---|---|
| Work authorisation | `workAuth` phrases, quoted | `location.work_authorisation` | pass/check/mismatch/unknown (= `workAuthMatch.verdict`) | |
| Location / commute | city, hybrid days | `location.target_locations` | pass/risk/blocker | |
| Agency posting | `agency`, `agencyName` | — | info | confirm at employer |
| Application form | `applicationFormRequired` | — | info | warn: the CV alone will not do |
| Closing date | `closingDateISO` | — | days left | note `closes YYYY-MM-DD` in the tracker |
| Salary | `salary.salaryText` as stated | `compensation.*` | pass/risk/unknown | |
| Vetting / clearance | Garda vetting, security clearance | — | check | |
| Language | English; Irish (Gaeilge) for some public roles | — | pass/risk | |

Rules:
- **Never guess work authorisation.** If `location.work_authorisation` is
  `TODO(owner)` or absent, the verdict is `unknown`. Ask the owner, and keep the
  job in the pipeline.
- **A mismatch is a flag, not a discard.** Put `⚠ work authorisation: mismatch (<reason>)`
  in the report header and the tracker notes. Score the role normally, and let the owner decide.
- Quote the JD's own words for every work-authorisation hit. Don't paraphrase
  "must have the right to work in Ireland" into something stronger or weaker.

## Step 2 — Market notes (verify; don't hardcode thresholds)

| Topic | What to check |
|---|---|
| Employment permits | Critical Skills Employment Permit vs General Employment Permit: eligibility depends on occupation lists and salary thresholds that change. Check enterprise.gov.ie at runtime and never quote a threshold from memory. |
| Stamps | Stamp 4 (no permit needed), Stamp 1G (graduate scheme, time-limited), Stamp 1 (permit holder), Stamp 2 (students, limited hours). Check irishimmigration.ie. |
| UK citizens | The Common Travel Area lets UK citizens work in Ireland without a permit. "EU passport required" wording may still apply to some security roles. |
| Salary | Gross annual EUR. Report exactly what the posting says, and "not stated" when it says nothing. Don't add benchmarks unless `config/benchmarks.yml` cites a dated source. |
| Public sector | Competitions run by publicjobs.ie (Public Appointments Service) or the body itself. Grades (Clerical Officer, EO, HEO, AO, AP...). Panels are formed and filled over time. Closing dates are **hard deadlines** (often a time, e.g. 3pm). Competency-based application forms often replace CVs. Garda vetting is common. |
| Universities and research centres | Fixed-term research contracts are tied to grants. Many use their own forms (CoreHR, Workday, Taleo). IUA salary scales are published. |
| Agencies | A large share of Irish tech hiring goes through agencies (Morgan McKinley, Hays, Sigmar, Cpl, Robert Walters, Harvey Nash...). The same role often appears on the employer's own board: prefer it (AGENTS.md "Confirm at the Employer"). Record the agency in the tracker notes (`via <Agency>`). |
| Northern Ireland | UK employment law and UK right-to-work rules apply, salaries are in GBP, and Belfast is common for fintech/consulting. Include only when the profile toggles it on. |
| Remote | "Remote – Ireland" usually means resident in Ireland, for payroll and tax. "Remote – EMEA" may still require an Irish or EU work permission. |

## Step 3 — CV conventions in Ireland

Apply these when generating the CV (`pdf`, `text`, `latex` modes):

- It is called a **CV**, not a résumé.
- **A4**, usually **at most 2 pages** (`page_format: a4`, `cv.max_pages: 2` in the
  profile). After rendering, check that the PDF is A4 and within budget.
- **No photo, date of birth, marital status, nationality, PPS number or full home
  address.** City + country is enough. Include work-authorisation wording only
  when the owner has set it and wants it shown (e.g. "Stamp 4: no sponsorship required").
- **Irish/British spelling:** -ise (organise, optimise), programme (not program, except
  computer program), centre, licence (noun), modelling, analyse, colour.
- **Reverse-chronological** experience.
- **Education shows the grade:** 1.1 / 2.1 / 2.2 / Pass for honours degrees,
  Distinction / Merit for master's, Leaving Certificate points optional for recent
  graduates. Use only grades that are in `cv.md`; never invent one.
- **A short profile summary** (3–4 lines) at the top.
- **Links** to GitHub and portfolio when `cv.md` / the profile has them.
- Dates as "Sep 2023 – Present" or "09/2023 – present". Be consistent, and never US-style 09/30/2023.

## Step 4 — Cover letters

- At most **1 page**, A4.
- Addressed to the **named hiring manager** when the JD names one ("Dear Ms Byrne,"),
  otherwise "Dear Hiring Manager,". Close with "Yours sincerely," if a name is used,
  otherwise "Yours faithfully,". "Kind regards," is acceptable for tech companies.
- Name the **specific role and company** (and the competition reference for public-sector posts).
- **2–3 evidence-backed reasons** taken from `cv.md` / `article-digest.md`, each tied to a JD requirement.
- Mention work authorisation only if the owner has set it and the JD asks.
- For public-sector competitions that use an application form, say so and do not
  pretend a cover letter replaces it.

## Step 5 — Output addendum

Append to the evaluation report:

```markdown
## Ireland Calibration: {Company} — {Role}

**Location:** {city / remote scope}   **Agency:** {no | yes, via X}   **Public sector:** {yes/no}
**Work authorisation:** {verdict} — {JD quote} vs profile `{work_authorisation}`
**Closing date:** {YYYY-MM-DD or not stated} ({N days})   **Application form:** {required / not required}
**Salary (as stated):** {text or "not stated"}

### Facts To Verify
- {official-source checks, e.g. permit eligibility on enterprise.gov.ie}
- {candidate facts to confirm with the owner}
```

## Rules

- Never invent work authorisation, language level, grades, compensation targets or permit eligibility.
- Never drop a job because of a flag. Flag it, score it, and let the owner decide.
- Never submit an application, fill a form beyond a reviewed draft, or log in to a site.
- Write output in `language.output` with Irish/British spelling.
