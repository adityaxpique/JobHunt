# Irish job sources: what is covered, how, and why

Fork-local doc (career-ops-ie). Probed live on **2026-11-30** with career-ops' own
user agent (`Mozilla/5.0 (compatible; career-ops/1.0; +https://github.com/career-ops-hq/career-ops)`),
at most one request per URL per check. Eligibility is judged against career-ops'
[Source Indexing Policy](../CONTRIBUTING.md#source-indexing-policy):
- real, employer-attributed, free listings
- one source per provider
- public pages only, no login or CAPTCHA
- the operator has not asked not to be read

## What "all sources covered" means, honestly

| Coverage | Sources | Reliability |
|---|---|---|
| **Directly scanned** (`node scan.mjs`) | Employer career boards on ATS providers (Greenhouse, Lever, Ashby, Workday, SmartRecruiters, Workable, Personio, Teamtailor, HireHive, Oracle Cloud, SuccessFactors...; see `docs/IE_COVERAGE.md`). Google, Amazon and Apple single-company boards scoped to Ireland. **publicjobs.ie** (new `oleeo-ie` provider). **EURES Ireland** (new `eures-ie` provider; carries JobsIreland.ie vacancies). DAA, An Post, ESB. | Highest: the employer's own data |
| **Via email alerts** (Gmail plugin + `ie/alerts/` parsers) | IrishJobs.ie, Jobs.ie, Indeed Ireland, LinkedIn job alerts, publicjobs.ie alerts (also scanned), HSE, university CoreHR boards (UCD, UCC, University of Galway), agencies | Good: what the site chooses to email you |
| **Via the opt-in personal plugin** (`plugins.local/jobspy-ie`, off by default) | Indeed IE, LinkedIn (guest search, no login), Glassdoor IE, Google Jobs | Low volume. It may break or be blocked at any time |
| **Not covered** | Anything behind a login or a CAPTCHA, where automated reading is refused | — (see "skip" rows) |

## Verdicts

Legend: `provider` = built/usable as a career-ops provider · `rss/feed` = an existing
feed helper · `email-alerts` = subscribe and ingest via Gmail · `opt-in-plugin` =
`plugins.local/jobspy-ie` · `portals` = an existing upstream provider, configured in
`portals.yml` · `skip` = not covered, with the reason.

### Irish job boards

| Source | URL | Covers | Access observed | Terms / anti-bot | Verdict |
|---|---|---|---|---|---|
| IrishJobs.ie | irishjobs.ie | Largest general Irish board (StepStone group) | Home page 200. **Listing pages reset the HTTP/2 stream for a non-browser client** (curl exit 92) | Bot protection on listings; robots.txt disallows parameterised searches | **email-alerts** (python-jobspy has no IrishJobs scraper) |
| Jobs.ie | jobs.ie | General board (StepStone group, same platform) | Same as IrishJobs: listing streams reset | Same | **email-alerts** |
| Indeed Ireland | ie.indeed.com | Aggregator + direct posts | `/jobs` → **403 Cloudflare challenge**. The RSS endpoint is gone (404) | Cloudflare. Not eligible as a core provider (aggregator) | **opt-in-plugin** (jobspy, `country_indeed="Ireland"`) + **email-alerts** |
| LinkedIn Jobs (Ireland) | linkedin.com/jobs | Aggregator + direct posts | Search page served with a **CAPTCHA** challenge | Login wall / CAPTCHA. Excluded by policy rule 6 for core | **opt-in-plugin** (guest only, no login) + **email-alerts** (existing `linkedin-import.mjs` / LinkedIn-alerts flow) |
| Glassdoor Ireland | glassdoor.ie | Aggregator + reviews | **403 + CAPTCHA** | CAPTCHA | **opt-in-plugin** (jobspy, may fail) |
| gradireland | gradireland.com | Graduate jobs and internships, employer-attributed | Server-rendered category pages; robots.txt `Allow: /`; sitemap index | No anti-bot seen | **provider (follow-up)**: eligible. Not built this run; see "Next" |
| Recruit Ireland | recruitireland.com | General board, many agencies | Server-rendered list with numeric job ids; robots.txt allows all | No anti-bot seen. Many listings are agency posts without the employer | **provider (follow-up)**: build with an agency-only toggle; until then **email-alerts** |
| Rezoomo | rezoomo.com | Irish ATS + board (hospitality, health, Defence Forces) | Public pages 200 | — | **follow-up**: check per-employer Rezoomo boards; Defence Forces careers link to Rezoomo |
| JobsIreland.ie (DSP) | jobsireland.ie | State employment service vacancies | Vacancies reach EURES | — | **provider** via EURES (`eures-ie`) |
| EURES | europa.eu/eures | EU job mobility; Irish vacancies from JobsIreland and partners | **Public JSON search API**, no key; `locationCodes:["ie"]` → ~1,005 Irish vacancies; full description in the list payload | Public EU service | **provider: `eures-ie` (built)** |
| Jobs.ac.uk | jobs.ac.uk | UK/IE academic jobs | Feed URLs tried return 404 | — | **skip for now** (universities covered below) |
| EURAXESS | euraxess.ec.europa.eu | Research jobs; country filter works (Ireland) | Server-rendered list, 10/page | Public EU service | **provider (follow-up)** for research centres |

### Public sector

| Source | URL | Covers | Access observed | Verdict |
|---|---|---|---|---|
| **publicjobs.ie** | publicjobs.tal.net (Oleeo) | All civil and public service competitions (PAS + bodies recruiting through it) | Server-rendered Oleeo board, 50 tiles/page, `?start=N`; title, organisation, location, advertised and closing dates. No login to read. robots.txt does not cover the board | **provider: `oleeo-ie` (built)** + **email-alerts** (publicjobs job alerts) |
| HSE careers | about.hse.ie/jobs/job-search | Health service jobs | Next.js page; job data is loaded client-side (the HTML carries no postings) | **email-alerts** now. **follow-up**: find the JSON endpoint the page calls |
| Local government | localgovernmentjobs.ie + council sites (e.g. careers.dublincity.ie) | All 31 councils | Server-rendered portal (640 KB home page) | **follow-up provider**: eligible; until then **email-alerts** |
| Defence Forces | military.ie/careers | Military and civilian roles | Careers pages link to Rezoomo | **follow-up** (Rezoomo) |
| An Garda Síochána | garda.ie/careers | Garda and civilian roles | Site timed out (curl 60, TLS) during the probe; civilian roles are also run on publicjobs.ie | covered through **publicjobs.ie** |
| ESB | careers.esb.ie | Semi-state | Branded SuccessFactors RMK site | **portals** (`successfactors`) |
| Bord Gáis Energy | bordgaisenergy.ie/home/careers | Energy (Centrica) | No ATS link on the page | **skip for now**: find its ATS (Centrica Workday?) |
| Uisce Éireann | water.ie/about/careers/portal | Water utility | Embedded Oracle CX (`#en/sites/careers`) | **follow-up**: resolve the Oracle tenant host → **portals** (`oraclecloud`) |
| Coillte | coillte.ie/careers | Forestry | No ATS link found | **email-alerts / manual** |
| DAA | daa.ie/careers | Dublin and Cork airports | Oracle Recruiting Cloud `fa-etol-saasfaprod1 … CX_1` | **portals** (`oraclecloud`) |
| An Post | anpost.com/careers | Postal | Oracle Recruiting Cloud `fa-ewnd-saasfaprod1 … CX_2001` | **portals** (`oraclecloud`) |
| RTÉ | about.rte.ie/careers | Broadcaster | No ATS link on the page | **email-alerts / manual** |

### Universities and research centres

| Institution | Portal found | Verdict |
|---|---|---|
| UCD | CoreHR (`my.corehr.com/pls/ucdrecruit/…`) | **email-alerts** (CoreHR job alerts). Not scannable: stateful PL/SQL forms; a bare POST search answers 403 |
| UCC | CoreHR (`my.corehr.com/pls/uccrecruit/…`) | same as UCD |
| University of Galway | CoreHR | same as UCD |
| TCD | jobs.tcd.ie (no ATS marker in the HTML) | **follow-up**: inspect jobs.tcd.ie's listing source |
| DCU, UL, Maynooth, TU Dublin, ATU, MTU, SETU | HR vacancy pages with no ATS link in the HTML (Maynooth and SETU sit behind a Cloudflare challenge) | **email-alerts / manual**, plus publicjobs.ie and EURES where they advertise |
| ADAPT | Eploy marker on the careers page | **follow-up**: upstream `eploy` provider once the board URL is found |
| Tyndall | `applytojob` (JazzHR) marker | **follow-up**: upstream `jazzhr` provider once the board id is found |
| Insight, Lero, CONNECT | Careers pages with no ATS link | **manual**; EURAXESS follow-up |

### Recruitment agencies

Agency listings frequently omit the end employer, which fails policy rule 1
("attributed to an identifiable employer"). Agencies are therefore **not** scanned
by default. `ie-signals.mjs` flags agency postings wherever they arrive (alerts,
JobSpy, paste), records the agency name, and the aggregator rule
(AGENTS.md → "Confirm at the Employer") points to the employer's own board.

| Agency | Site platform observed | Verdict |
|---|---|---|
| Morgan McKinley | own site, reCAPTCHA on forms | **email-alerts** |
| Hays Ireland | own site | **email-alerts** |
| Sigmar | own site, reCAPTCHA | **email-alerts** |
| Cpl | behind Cloudflare | **email-alerts** |
| Robert Walters | challenge page (6 KB, CAPTCHA) | **skip** (anti-bot) → **email-alerts** |
| Harvey Nash | Next.js | **email-alerts** |
| Collins McNicholas | Volcanic, behind Cloudflare | **email-alerts** |
| Reperio, Stelfox, Head Hunt International | no response / empty body to a non-browser client | **email-alerts** |
| Brightwater | Bullhorn, behind Cloudflare | **email-alerts** |
| Lincoln Recruitment | WordPress + WP Job Manager | **rss/feed** (upstream `wp-job-manager` provider), **disabled** by default (agency) |

### Startup and remote boards (existing upstream providers)

| Provider | Verdict |
|---|---|
| `remote-com` | **portals**, enabled only with the Remote-EMEA toggle (`location.include_remote_emea`) |
| `himalayas` | same |
| `hackernews` (Who is Hiring) | **portals**, disabled (free-form locations pass the filter too easily) |
| `wellfound` | **follow-up**: needs a `wellfound: { locations: [ireland] }` block. Not enabled until the slug is verified |
| `getro` VC boards | **follow-up**: Irish VC portfolios (Frontline, Delta Partners) if they run Getro |

## Next sources worth building

1. **gradireland** provider: graduate roles, server-rendered and allowed.
2. **localgovernmentjobs.ie** provider: all councils in one place.
3. **HSE**: find the JSON endpoint behind about.hse.ie/jobs/job-search.
4. **Recruit Ireland** provider with an agency flag.
5. **EURAXESS** (Ireland) for research centres and university research posts.
