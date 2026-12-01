# Irish employer coverage

Fork-local doc (career-ops-ie), **generated** by `node ie/coverage-report.mjs` from
`ie/data/resolution.json` (probe run: 2026-12-01T02:28:18.223Z). Do not edit by hand.

## How employers were found and checked

1. **Candidates:** 551 employers in `ie/employers-candidates.yml`:
   - big-tech EMEA hubs, Irish scale-ups, finance, consulting, pharma/medtech/semis, telco/energy/state bodies and gaming (the brief's lists)
   - plus the multinationals and Irish SMEs added in batch 2.
2. **Resolution** (`ie/resolve-ie-employers.mjs`), cheapest and most reliable first:
   1. career-ops' **employer registry** (`employers/boards/`, upstream-maintained pointers employer → ATS → board)
   2. upstream's `templates/portals.example.yml`
   3. hand hints for a few known boards
   4. **`discover-ats.mjs`** slug probing (Greenhouse, Ashby, Lever, Workable, SmartRecruiters, Recruitee, BambooHR, Breezy, Pinpoint, Rippling, JOIN).
3. **Verification:** every board was fetched once through its career-ops provider
   (same user agent, SSRF guard and caps as `scan.mjs`). An employer is **verified** only when at least one live posting's
   location is in the Republic of Ireland (`ie/ie-locations.mjs`; "Dublin, OH"-style homonyms excluded).
   - Politeness: one request stream per API host, 0.75 s between boards on the same host.
   - Workday was capped at 15 pages (300 newest postings). A second pass re-probed truncated Workday boards at 60 pages.
4. **Output:** `node ie/build-portals.mjs` writes the verified boards (enabled) plus
   6 hand-curated employers and 6 boards from `ie/manual-entries.yml` into `portals.yml`.

## Summary

| Status | Employers |
|---|---|
| `unresolved` | 232 |
| `verified` | 153 |
| `no-irish-postings` | 150 |
| `error` | 9 |
| `empty` | 7 |

**153 employers verified hiring in Ireland**, with 2139 Irish postings live when probed (largest board per employer).
Add the hand-curated entries: Google, Amazon/AWS, Apple, DAA, An Post, ESB, plus publicjobs.ie
(roughly 60+ public bodies per scan) and EURES Ireland (about 1,000 vacancies).

### Verified employers by ATS

| ATS / provider | Employers |
|---|---|
| workday | 74 |
| greenhouse | 45 |
| smartrecruiters | 10 |
| ashby | 9 |
| oraclecloud | 5 |
| personio | 2 |
| lever | 2 |
| recruitee | 2 |
| bamboohr | 1 |
| phenom | 1 |
| rippling | 1 |
| teamtailor | 1 |

### How verified boards were found

| Source of the board pointer | Employers |
|---|---|
| employer registry | 143 |
| slug discovery | 6 |
| hand hint | 3 |
| portals.example | 1 |

### By sector

| Sector | Candidates | Verified |
|---|---|---|
| saas | 103 | 35 |
| fintech | 120 | 27 |
| pharma-medtech | 47 | 26 |
| bigtech | 59 | 25 |
| irish-scaleup | 66 | 16 |
| semis-hardware | 40 | 9 |
| other | 34 | 6 |
| consulting | 38 | 5 |
| telco-media-energy | 24 | 2 |
| gaming | 20 | 2 |

## Why the rest are not scanned

- **`unresolved` (232):** No public ATS board found. Most run their own careers site (Meta, Microsoft, TikTok, banks) or an ATS career-ops cannot read without a login or browser session. Covered by email alerts and the JobSpy plugin instead.
- **`no-irish-postings` (150):** A board answered, but no posting was in Ireland when probed. Either the employer posts Irish roles elsewhere, or (for slug-guessed boards) the board belongs to a different company with the same name. Kept disabled when the board came from the registry; dropped when it was a slug guess.
- **`empty` (7):** The board exists but listed no jobs on the day.
- **`error` (9):** The board answered with an error (blocked, API change, or a provider not able to claim the URL).

## Verified employers

| Employer | Sector | ATS | Irish postings / total | Board |
|---|---|---|---|---|
| Abbott | pharma-medtech | workday | 7 / 1199 | https://abbott.wd5.myworkdayjobs.com/abbottcareers |
| AbbVie | pharma-medtech | smartrecruiters | 60 / 1997 | https://careers.smartrecruiters.com/AbbVie |
| Accenture | consulting | workday | 16 / 1103 | https://accenture.wd103.myworkdayjobs.com/AccentureCareers |
| Adobe | bigtech | workday | 2 / 259 | https://adobe.wd5.myworkdayjobs.com/external_experienced |
| AECOM | consulting | smartrecruiters | 133 / 5000 | https://careers.smartrecruiters.com/AECOM2 |
| Airbnb | bigtech | greenhouse | 13 / 194 | https://job-boards.greenhouse.io/airbnb |
| Aldi | other | smartrecruiters | 1 / 334 | https://careers.smartrecruiters.com/ALDIStores |
| Allianz | fintech | phenom | 17 / 1475 | https://careers.allianz.com |
| Amgen | pharma-medtech | workday | 6 / 300 | https://amgen.wd1.myworkdayjobs.com/Careers |
| Analog Devices | semis-hardware | workday | 26 / 299 | https://analogdevices.wd1.myworkdayjobs.com/External |
| Apex Group | fintech | workday | 5 / 300 | https://theapexgroup.wd3.myworkdayjobs.com/apexgroupcareers |
| Applied Materials | semis-hardware | workday | 10 / 2279 | https://amat.wd1.myworkdayjobs.com/External |
| Asana | saas | greenhouse | 3 / 107 | https://job-boards.greenhouse.io/asana |
| AstraZeneca | pharma-medtech | workday | 2 / 300 | https://astrazeneca.wd3.myworkdayjobs.com/Careers |
| Baxter | pharma-medtech | workday | 2 / 300 | https://baxter.wd1.myworkdayjobs.com/baxter |
| BearingPoint | consulting | greenhouse | 11 / 11 | https://job-boards.greenhouse.io/bearingpoint |
| Bidx1 | irish-scaleup | bamboohr | 1 / 3 | https://bidx1.bamboohr.com |
| BlackRock | fintech | workday | 2 / 232 | https://blackrock.wd1.myworkdayjobs.com/BlackRock_Professional |
| Bord Gáis Energy | telco-media-energy | workday | 3 / 43 | https://centrica.wd3.myworkdayjobs.com/Centrica |
| Bristol Myers Squibb | pharma-medtech | workday | 7 / 299 | https://bristolmyerssquibb.wd5.myworkdayjobs.com/BMS |
| Broadridge | fintech | workday | 6 / 300 | https://broadridge.wd5.myworkdayjobs.com/Careers |
| CarTrawler | irish-scaleup | lever | 10 / 10 | https://jobs.lever.co/cartrawler |
| Cisco | bigtech | workday | 21 / 299 | https://cisco.wd5.myworkdayjobs.com/Cisco_Careers |
| Clio | saas | workday | 26 / 144 | https://clio.wd3.myworkdayjobs.com/ClioCareerSite |
| Coinbase | fintech | greenhouse | 6 / 253 | https://job-boards.greenhouse.io/coinbase |
| Contentful | saas | greenhouse | 1 / 49 | https://job-boards.greenhouse.io/contentful |
| Coursera | saas | greenhouse | 8 / 36 | https://job-boards.greenhouse.io/coursera |
| CrowdStrike | saas | workday | 8 / 300 | https://crowdstrike.wd5.myworkdayjobs.com/crowdstrikecareers |
| Daft | irish-scaleup | recruitee | 7 / 9 | https://distilled.recruitee.com |
| Danaher | pharma-medtech | workday | 2 / 300 | https://danaher.wd1.myworkdayjobs.com/DanaherJobs |
| Databricks | saas | greenhouse | 3 / 881 | https://job-boards.greenhouse.io/databricks |
| Datadog | saas | greenhouse | 26 / 391 | https://job-boards.greenhouse.io/datadog |
| Dataminr | saas | workday | 1 / 25 | https://dataminr.wd12.myworkdayjobs.com/Dataminr |
| Deliveroo | bigtech | greenhouse | 3 / 198 | https://job-boards.greenhouse.io/deliveroo |
| Diageo | other | workday | 9 / 253 | https://diageo.wd3.myworkdayjobs.com/Diageo_Careers |
| Distilled | irish-scaleup | recruitee | 7 / 9 | https://distilled.recruitee.com |
| Dropbox | bigtech | greenhouse | 6 / 50 | https://job-boards.greenhouse.io/dropbox |
| eBay | bigtech | workday | 15 / 268 | https://ebay.wd5.myworkdayjobs.com/apply |
| Edwards Lifesciences | pharma-medtech | workday | 9 / 300 | https://edwards.wd5.myworkdayjobs.com/EdwardsCareers |
| Elastic | saas | greenhouse | 22 / 367 | https://job-boards.greenhouse.io/elastic |
| Eli Lilly | pharma-medtech | workday | 5 / 300 | https://lilly.wd115.myworkdayjobs.com/LLY |
| Equal1 | semis-hardware | ashby | 8 / 12 | https://jobs.ashbyhq.com/equal1 |
| Etsy | bigtech | workday | 6 / 63 | https://etsy.wd5.myworkdayjobs.com/Etsy_Careers |
| Euronext | fintech | workday | 6 / 108 | https://hrhub.wd3.myworkdayjobs.com/Euronext_Career_Page |
| Fidelity Investments | fintech | workday | 13 / 300 | https://fmr.wd1.myworkdayjobs.com/FidelityCareers |
| Fidelity National Information Services | fintech | workday | 3 / 300 | https://fis.wd5.myworkdayjobs.com/SearchJobs |
| Fiserv | fintech | workday | 24 / 300 | https://fiserv.wd5.myworkdayjobs.com/EXT |
| Fiserv Ireland | fintech | workday | 32 / 418 | https://fiserv.wd5.myworkdayjobs.com/EXT |
| Flipdish | irish-scaleup | greenhouse | 3 / 12 | https://job-boards.eu.greenhouse.io/flipdish |
| Fortinet | saas | oraclecloud | 2 / 1089 | https://edel.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_2001/jobs |
| FreeNow | bigtech | greenhouse | 1 / 12 | https://job-boards.greenhouse.io/freenow |
| Genesys | saas | workday | 17 / 187 | https://genesys.wd1.myworkdayjobs.com/Genesys |
| GitLab | saas | greenhouse | 9 / 243 | https://job-boards.greenhouse.io/gitlab |
| Gitlab Ireland | saas | greenhouse | 9 / 244 | https://job-boards.greenhouse.io/gitlab |
| Gong | saas | greenhouse | 19 / 77 | https://job-boards.greenhouse.io/gongio |
| GSK | pharma-medtech | workday | 1 / 830 | https://gsk.wd5.myworkdayjobs.com/GSKCareers |
| Hewlett Packard Enterprise | bigtech | workday | 4 / 300 | https://hpe.wd5.myworkdayjobs.com/ACJobSite |
| HP | bigtech | workday | 3 / 900 | https://hp.wd5.myworkdayjobs.com/ExternalCareerSite |
| Huawei Ireland Research Centre | telco-media-energy | teamtailor | 13 / 15 | https://huaweiireland.teamtailor.com |
| HubSpot | bigtech | greenhouse | 64 / 133 | https://job-boards.greenhouse.io/hubspotjobs |
| Hubspot Ireland | bigtech | greenhouse | 68 / 140 | https://job-boards.greenhouse.io/hubspotjobs |
| Hudson River Trading | fintech | greenhouse | 8 / 86 | https://job-boards.greenhouse.io/wehrtyou |
| ICON | pharma-medtech | workday | 30 / 300 | https://icon.wd3.myworkdayjobs.com/broadbean_external |
| Inscribe | fintech | ashby | 4 / 5 | https://jobs.ashbyhq.com/InscribeAI |
| Integra LifeSciences | pharma-medtech | workday | 1 / 155 | https://integralife.wd1.myworkdayjobs.com/Careers |
| Intel | semis-hardware | workday | 11 / 300 | https://intel.wd1.myworkdayjobs.com/External |
| Intercom | irish-scaleup | greenhouse | 67 / 132 | https://job-boards.greenhouse.io/intercom |
| IQVIA | pharma-medtech | workday | 9 / 1285 | https://iqvia.wd1.myworkdayjobs.com/IQVIA |
| Irish Distillers | other | workday | 7 / 252 | https://pernodricard.wd3.myworkdayjobs.com/pernod-ricard |
| Johnson & Johnson | pharma-medtech | workday | 2 / 300 | https://jj.wd5.myworkdayjobs.com/JJ |
| Johnson Controls | semis-hardware | workday | 3 / 300 | https://jci.wd5.myworkdayjobs.com/JCI |
| JPMorgan Chase | fintech | oraclecloud | 59 / 6714 | https://jpmc.fa.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001/requisitions |
| Kaseya | saas | greenhouse | 8 / 86 | https://job-boards.greenhouse.io/kaseya |
| Kitman Labs | irish-scaleup | smartrecruiters | 1 / 1 | https://careers.smartrecruiters.com/KitmanLabs |
| Kraken | fintech | ashby | 38 / 92 | https://jobs.ashbyhq.com/kraken.com |
| LetsGetChecked | irish-scaleup | smartrecruiters | 1 / 1 | https://careers.smartrecruiters.com/LetsGetChecked |
| Logitech | semis-hardware | workday | 17 / 206 | https://logitech.wd5.myworkdayjobs.com/Logitech |
| Mallinckrodt | pharma-medtech | workday | 14 / 69 | https://mallinckrodt.wd5.myworkdayjobs.com/MallinckrodtCareers |
| Mastercard | fintech | workday | 3 / 300 | https://mastercard.wd1.myworkdayjobs.com/CorporateCareers |
| Medtronic | pharma-medtech | workday | 5 / 300 | https://medtronic.wd1.myworkdayjobs.com/MedtronicCareers |
| Microchip Technology | semis-hardware | workday | 3 / 300 | https://microchiphr.wd5.myworkdayjobs.com/External |
| MongoDB | saas | greenhouse | 73 / 417 | https://job-boards.greenhouse.io/mongodb |
| Monzo | fintech | greenhouse | 4 / 55 | https://job-boards.greenhouse.io/monzo |
| Morgan Stanley | fintech | workday | 2 / 1095 | https://ms.wd5.myworkdayjobs.com/External |
| MSD | pharma-medtech | workday | 13 / 300 | https://msd.wd5.myworkdayjobs.com/SearchJobs |
| New Relic | saas | greenhouse | 2 / 41 | https://job-boards.greenhouse.io/newrelic |
| Northern Trust | fintech | workday | 32 / 300 | https://ntrs.wd1.myworkdayjobs.com/northerntrust |
| Notion | saas | ashby | 37 / 177 | https://jobs.ashbyhq.com/notion |
| Novartis | pharma-medtech | workday | 11 / 300 | https://novartis.wd3.myworkdayjobs.com/Novartis_Careers |
| NTT Data | consulting | workday | 4 / 844 | https://nttlimited.wd3.myworkdayjobs.com/NTT_Careers |
| Okta | saas | greenhouse | 18 / 362 | https://job-boards.greenhouse.io/okta |
| ON Semiconductor | semis-hardware | oraclecloud | 10 / 691 | https://hctz.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001/jobs |
| Oracle | bigtech | oraclecloud | 12 / 2878 | https://eeho.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/jobsearch/requisitions |
| Overstory | irish-scaleup | ashby | 6 / 6 | https://jobs.ashbyhq.com/overstory |
| Parexel | pharma-medtech | workday | 12 / 300 | https://parexel.wd1.myworkdayjobs.com/Parexel_External_Careers |
| PayPal | fintech | workday | 4 / 300 | https://paypal.wd1.myworkdayjobs.com/jobs |
| Pfizer | pharma-medtech | workday | 3 / 300 | https://pfizer.wd1.myworkdayjobs.com/PfizerCareers |
| Pinterest | bigtech | greenhouse | 7 / 159 | https://job-boards.greenhouse.io/pinterest |
| Poppulo | irish-scaleup | greenhouse | 7 / 12 | https://job-boards.greenhouse.io/poppulo |
| Pramerica | fintech | workday | 45 / 174 | https://pru.wd5.myworkdayjobs.com/Careers |
| Primark | other | smartrecruiters | 53 / 701 | https://careers.smartrecruiters.com/Primark |
| Procore | saas | workday | 7 / 109 | https://procore.wd12.myworkdayjobs.com/Procore_External_Careers |
| Proofpoint | saas | workday | 6 / 123 | https://proofpoint.wd5.myworkdayjobs.com/ProofpointCareers |
| Qualio | irish-scaleup | greenhouse | 2 / 7 | https://job-boards.greenhouse.io/qualio |
| Qualtrics | saas | greenhouse | 8 / 192 | https://job-boards.greenhouse.io/qualtrics |
| Ramp | fintech | greenhouse | 1 / 1 | https://job-boards.greenhouse.io/ramp |
| Reddit | bigtech | greenhouse | 3 / 150 | https://job-boards.greenhouse.io/reddit |
| Regeneron | pharma-medtech | workday | 32 / 300 | https://regeneron.wd1.myworkdayjobs.com/Careers |
| RELX | saas | workday | 1 / 194 | https://relx.wd3.myworkdayjobs.com/ElsevierJobs |
| ResMed | pharma-medtech | workday | 3 / 249 | https://resmed.wd3.myworkdayjobs.com/ResMed_External_Careers |
| Riot Games | gaming | greenhouse | 4 / 196 | https://job-boards.greenhouse.io/riotgames |
| Ripple | fintech | greenhouse | 5 / 101 | https://job-boards.greenhouse.io/ripple |
| Rippling | saas | rippling | 42 / 419 | https://ats.rippling.com/rippling/jobs |
| Ryanair | other | smartrecruiters | 52 / 184 | https://careers.smartrecruiters.com/RyanairGroupHoldings |
| Salesforce | bigtech | workday | 17 / 300 | https://salesforce.wd12.myworkdayjobs.com/External_Career_Site |
| Sanofi | pharma-medtech | workday | 5 / 300 | https://sanofi.wd3.myworkdayjobs.com/SanofiCareers |
| Scopely | gaming | greenhouse | 16 / 166 | https://job-boards.greenhouse.io/scopely |
| ServiceNow | bigtech | smartrecruiters | 19 / 965 | https://careers.smartrecruiters.com/ServiceNow |
| Snowflake | saas | ashby | 22 / 381 | https://jobs.ashbyhq.com/snowflake |
| SolarWinds | saas | greenhouse | 4 / 81 | https://job-boards.greenhouse.io/solarwinds |
| Squarespace | bigtech | greenhouse | 4 / 21 | https://job-boards.greenhouse.io/squarespace |
| SS&C Technologies | fintech | workday | 5 / 300 | https://ssctech.wd1.myworkdayjobs.com/SSCTechnologies |
| State Street | fintech | workday | 13 / 300 | https://statestreet.wd1.myworkdayjobs.com/Global |
| Stripe | bigtech | greenhouse | 101 / 768 | https://job-boards.greenhouse.io/stripe |
| Stryker | pharma-medtech | workday | 10 / 300 | https://stryker.wd1.myworkdayjobs.com/StrykerCareers |
| Sumup | fintech | greenhouse | 14 / 348 | https://job-boards.greenhouse.io/sumup |
| Syneos Health | pharma-medtech | workday | 3 / 684 | https://syneoshealth.wd12.myworkdayjobs.com/Syneos_Health_External_Site |
| TaskUs | other | workday | 2 / 300 | https://taskus.wd1.myworkdayjobs.com/Careers |
| Teamwork | irish-scaleup | personio | 1 / 1 | https://teamwork.jobs.personio.de |
| Tenable | saas | greenhouse | 1 / 49 | https://job-boards.greenhouse.io/tenableinc |
| Tines | irish-scaleup | greenhouse | 6 / 28 | https://job-boards.greenhouse.io/tines |
| Toast | saas | greenhouse | 34 / 289 | https://job-boards.greenhouse.io/toast |
| Trend Micro | saas | workday | 2 / 216 | https://trendmicro.wd3.myworkdayjobs.com/External |
| TrueLayer | fintech | ashby | 2 / 5 | https://jobs.ashbyhq.com/truelayer |
| Twilio | saas | greenhouse | 10 / 114 | https://job-boards.greenhouse.io/twilio |
| Uber | bigtech | oraclecloud | 1 / 841 | https://iaziqy.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/UberCareers/jobs |
| Valeo | semis-hardware | workday | 14 / 300 | https://valeo.wd3.myworkdayjobs.com/valeo_jobs |
| Veeva Systems | saas | lever | 3 / 866 | https://jobs.lever.co/veeva |
| Version 1 | consulting | smartrecruiters | 46 / 164 | https://careers.smartrecruiters.com/Version1 |
| Viatris | pharma-medtech | workday | 56 / 300 | https://viatris.wd5.myworkdayjobs.com/External |
| Virtu Financial | fintech | greenhouse | 8 / 41 | https://job-boards.greenhouse.io/virtu |
| Wayflyer | irish-scaleup | ashby | 4 / 12 | https://jobs.ashbyhq.com/wayflyer |
| Wix | saas | smartrecruiters | 1 / 93 | https://careers.smartrecruiters.com/Wix2 |
| Wolters Kluwer | saas | workday | 4 / 300 | https://wk.wd3.myworkdayjobs.com/External |
| Workday | bigtech | workday | 25 / 300 | https://workday.wd5.myworkdayjobs.com/Workday |
| Workhuman | irish-scaleup | ashby | 4 / 13 | https://jobs.ashbyhq.com/Workhuman |
| Wrike | saas | greenhouse | 6 / 57 | https://job-boards.greenhouse.io/wrike |
| Xtremepush | irish-scaleup | personio | 6 / 16 | https://xtremepush.jobs.personio.de |
| Yahoo | bigtech | workday | 6 / 74 | https://ouryahoo.wd5.myworkdayjobs.com/careers |
| Zalando | bigtech | workday | 5 / 178 | https://zalando.wd3.myworkdayjobs.com/ZalandoSiteWD |
| Zalando SE | bigtech | workday | 5 / 176 | https://zalando.wd3.myworkdayjobs.com/ZalandoSiteWD |
| Zendesk | bigtech | workday | 8 / 134 | https://zendesk.wd1.myworkdayjobs.com/zendesk |
| Zoominfo | saas | greenhouse | 1 / 89 | https://job-boards.greenhouse.io/zoominfo |

## Not verified (by status)

**no-irish-postings:** ABP Food Group, Adyen, Airwallex, Algolia, Allstate, Amplitude, Ancestry, Aryza, Autodesk, Aviva, BDO, Barclays, Becton Dickinson, Bet365, Bink, Bizimply, Bolt, Booking.com, Bosch, Box, Braze, Brex, Bumble, Bunq, Buymie, Canonical, Canva, Chainalysis, Checkout.com, Chubb, Clearscore, Cloudflare, Cognizant, Commvault, Coupa, CyrusOne, DXC Technology, Deel, Deloitte, Deutsche Bank, Ding, Discord, DoorDash, Duolingo, EPAM Systems, Eir, Endava, Epic Games, Evervault, Expedia, Experian, Fastly, Fexco, Finastra, Flow Traders, Flutter Entertainment, Fonoa, Fresenius Kabi, G-Research, Gamma, Gemini, Globant, Goldman Sachs, Google, Groupon, Gusto, Hootsuite, Huawei, Instacart, Intuit, Jane Street, JetBrains, KPMG, Keywords Studios, Kingspan, Klarna, LinkedIn, Lyft, Malwarebytes, Marqeta, Marvell, Mazars, Mimecast, Miro, Mollie, Murex, N26, NVIDIA, NetApp, Nium, Nory, Optiver, PagerDuty, Personio, Philips, Plaid, Playtika, PwC, Qualys, RTÉ, Red Hat, Remote, Renesas, Reuters, Robinhood, Roblox, SUSE, Sage, Schroders, Seagate, Shopify, Shutterstock, Siemens Healthineers, Smartsheet, Snap, Sophos, Spotify, Square, Sumo Logic, TCS, Taxfix, Teleperformance, Temenos, Thoughtworks, Toggle, Tower Research Capital, TransUnion, Transdev, Trustpilot, Ubisoft, Udacity, Udemy, Unisys, Unity, VMware, Vanguard, Visa, Wayfair, Wealthsimple, Western Digital, Wise, Workiva, Worldpay, X, Xero, Zipp, Zscaler, Zuora, Zynga, nCino

**unresolved:** AIB, AXA, Abtran, Accenture Song, Activision Blizzard, Aer Lingus, AerCap, Akkure Genomics, Alexion, Allergan, Altada, Amazon, Amazon Web Services, Amdocs, Ammeon, An Post, Aon, Apple, Arkphire, Arm, Arup, Aspect Software, Atlassian, Avolon, BNP Paribas, BNY, Bain & Company, Bank of America, Bank of Ireland, Bending Spoons, Big Fish Games, Bloomberg, Bord na Móna, Boston Consulting Group, Boston Scientific, Boxever, CPL Solutions, CRH, Cadence Design Systems, Cainthus, Calypso, Carne Group, Cerner, ChangeX, Charles River Laboratories, Citadel, Citi, Citrix, Clanwilliam, Clearstream, Coillte, Collins Aerospace, Cook Medical, Covalen, Cubic Telecom, DAA, DCC, DHL, Daon, Datalex, Dawn Meats, Dell, DemonWare, Digital Realty, DocuSign, Dublin Bus, Dunnes Stores, Dynatrace, ESRI Ireland, EY, Eaton, EirGrid, Elavon, Electronic Arts, Energia, Equifax, Equinix, Ericsson, Expleo, FBD Insurance, Fastway Couriers, Fenergo Dublin, Fexco Payments, Fidelity International, Fineos, Fire Financial Services, Fiserv Clover, Fujitsu, Fujitsu Ireland, Garmin, Gas Networks Ireland, GitHub, Glanbia, Global Payments, Globoforce, Glofox, Grammarly, Grant Thornton, Grifols, HCLTech, HSBC, Heineken, Hollister, Honeywell, Hopin, Horizon Therapeutics, Hostelworld, Hubspot Dublin, Huckletree, IBM, IMC Trading, Indeed, Infineon, Infosys, Irish Life, Irish Rail, Irish Times, Jacobs, Jagex, Joyn, Just Eat Takeaway, Kainos, Kaseya Ireland, Kerry Group, Keysight, King, Kinsale Capital, Kinzen, Lam Research, Liberty IT, Lidl, Lufthansa Technik, Marsh McLennan, McKinsey & Company, Medallia, Mediahuis, Mercer, MetLife, Meta, Meta Reality Labs, Microsoft, Microsoft Gaming, Mobacar, Movidius, Musgrave, NXP Semiconductors, Netflix, Nokia, Nuritas, Nuvei, Openet, Optum, Ornua, PTSB, Paddy Power, Palo Alto Networks, Payments Engine, Payroll, Paysafe, Payslip, Payzone, Pega, Perrigo, Personio SE, Phorest, Pilot Photonics, PokerStars, ProfitPlus, Provizio, Pulsate, Pure Storage, Qualcomm, Rapid7, Revolut, Riverbed, Rockley Photonics, Romero Games, SMBC Aviation Capital, SSE Airtricity, Schneider Electric, Siemens, Siemens EDA, Siren, Sitel, Sky, Skyworks Solutions, Slack, Slalom, Smurfit Westrock, Soapbox Labs, Société Générale, Sonru, Splunk, Storyful, Stripe Payments Europe, Strongroom AI, Susquehanna International Group, Swoop Funding, Takeda, Taxamo, Teleflex, Tesco, Tesla, Thermo Fisher Scientific, Three, TikTok, Trane Technologies, TransferMate, Trustap, Two Sigma, Uisce Éireann, Vela Games, Viasat, VideoElephant, Vimeo, Virgin Media, Vodafone, Volograms, Votee, Wayleadr, West Pharmaceutical Services, Willis Towers Watson, Wipro, Workvivo, Wrkit, Xilinx, Yelp, Zalando Dublin, Zendr, Zimmer Biomet, Zoom, Zurich Insurance

**empty:** Eventbrite, Greencore, Kaizen Gaming, McAfee, Nutanix, Synopsys, Tray.io

**error:** Capgemini, Circit, Davy, ESB, Fenergo, Jazz Pharmaceuticals, Learnosity, Manna, SAP
