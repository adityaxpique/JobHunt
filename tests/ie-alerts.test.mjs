// tests/ie-alerts.test.mjs: career-ops-ie job-alert email parsers.
// Fork-local. Fixtures in tests/fixtures/ie-alerts/ are SYNTHETIC emails
// written for this test (invented companies and links), never real inbox content.
import { pass, fail, ROOT } from './helpers.mjs';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { parseEml, parseAlert, cleanLink, isBoardUrl } from '../ie/alerts/parse-alerts.mjs';

const check = (cond, msg) => (cond ? pass : fail)(`ie-alerts: ${msg}`);
const load = (f) => parseAlert(parseEml(readFileSync(join(ROOT, 'tests/fixtures/ie-alerts', f), 'utf8')));

// MIME handling
const qp = parseEml(readFileSync(join(ROOT, 'tests/fixtures/ie-alerts/irishjobs.eml'), 'utf8'));
check(qp.subject.includes('software engineer') && qp.from.includes('irishjobs.ie'), 'headers parsed');
check(qp.html.includes('€55,000') && qp.html.includes('·'), 'quoted-printable body decoded as UTF-8');
check(parseEml(readFileSync(join(ROOT, 'tests/fixtures/ie-alerts/jobsie.eml'), 'utf8')).html.includes('Data Analyst'), 'base64 body decoded');

// IrishJobs
const ij = load('irishjobs.eml');
check(ij.source === 'irishjobs', 'IrishJobs sender detected');
check(ij.jobs.length === 2, `IrishJobs: 2 jobs, "View job" button and unsubscribe/search links skipped (got ${ij.jobs.length})`);
check(ij.jobs[0].url === 'https://www.irishjobs.ie/job/software-engineer/example-fintech-dac-job-10000001', 'tracking redirect unwrapped, utm params dropped');
check(ij.jobs[0].company === 'Example Fintech DAC' && ij.jobs[0].location === 'Dublin 2, Dublin', 'company · location split');
check(ij.jobs[0].salary === '€55,000 - €70,000 per annum', 'salary kept as stated');
check(ij.jobs[1].title === 'Backend Developer & Platform Engineer', 'entities decoded in title');

// Jobs.ie
const jie = load('jobsie.eml');
check(jie.source === 'jobsie' && jie.jobs.length === 2, 'Jobs.ie: 2 jobs');
check(!jie.jobs[0].url.includes('utm_') && !jie.jobs[0].url.includes('src='), 'Jobs.ie tracking params dropped');
check(jie.jobs[0].company === 'Sample Retail Group' && jie.jobs[0].location === 'Galway', 'company and location on separate lines');

// Indeed
const ind = load('indeed.eml');
check(ind.source === 'indeed', 'Indeed sender detected');
check(ind.jobs.length === 2, `Indeed: repeated jk deduped, "See more jobs" skipped (got ${ind.jobs.length})`);
check(ind.jobs[0].url === 'https://ie.indeed.com/viewjob?jk=0123456789abcdef', 'click link normalised to viewjob?jk=');
check(ind.jobs[1].company === 'Sample Software' && ind.jobs[1].location === 'Remote in Dublin', 'company | location split');

// publicjobs
const pj = load('publicjobs.eml');
check(pj.source === 'publicjobs' && pj.jobs.length === 2, 'publicjobs: 2 competitions');
check(pj.jobs[0].closingDate === '18 Dec 2026', 'closing date captured as written (ie-signals converts it to ISO)');
check(pj.jobs[1].company === 'Example State Agency' && pj.jobs[1].location === 'Waterford', 'publicjobs company - location');

// generic fallback + helpers
const gen = parseAlert({ from: 'news@example.com', subject: 'x', html: '<a href="https://careers.example.com/jobs/12345-qa-engineer">QA Engineer</a><br>Example Co<br>Sligo', text: '' });
check(gen.source === 'generic' && gen.jobs.length === 1 && gen.jobs[0].location === 'Sligo', 'unknown sender: generic job-link extraction');
check(cleanLink('javascript:alert(1)') === null, 'non-http links refused');
check(cleanLink('https://t.example.com/r?u=https%3A%2F%2Fboards.greenhouse.io%2Facme%2Fjobs%2F123%3Fgh_src%3Dx') === 'https://boards.greenhouse.io/acme/jobs/123?gh_src=x', 'nested redirect unwrapped, non-tracking params kept');
check(isBoardUrl('https://www.irishjobs.ie/job/x-1') && isBoardUrl('https://www.glassdoor.ie/job-listing/x') && !isBoardUrl('https://jobs.lever.co/acme/1'), 'Irish boards treated as board copies; ATS links are not');
