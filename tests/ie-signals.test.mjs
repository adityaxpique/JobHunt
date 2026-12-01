// tests/ie-signals.test.mjs: career-ops-ie deterministic Irish JD flags.
//
// Fork-local suite (career-ops-ie). Every JD snippet below is hand-written for
// this test; none is copied from a real posting. Covers ie/ie-signals.mjs and
// ie/ie-locations.mjs.
import { pass, fail } from './helpers.mjs';
import {
  detectWorkAuth, compareWorkAuth, detectAgency, detectApplicationForm,
  detectPublicSector, detectClosingDate, detectSalary, analyseJD, readWorkAuthorisation,
} from '../ie/ie-signals.mjs';
import { classifyLocation, isIrishJob } from '../ie/ie-locations.mjs';

function check(cond, msg) { (cond ? pass : fail)(`ie-signals: ${msg}`); }
const ids = (text) => detectWorkAuth(text).map((h) => h.id);

// ── work authorisation phrases ──
check(ids('Applicants must have the right to work in Ireland.').includes('right-to-work-ie'), 'right to work in Ireland');
check(ids('You must already hold full permission to work in the EU.').includes('right-to-work-ie'), 'permission to work in the EU');
check(ids('Candidates must be eligible to work in the EEA.').includes('right-to-work-ie'), 'eligible to work in the EEA');
check(ids('Unfortunately we are unable to offer visa sponsorship for this role.').includes('no-sponsorship'), 'unable to offer visa sponsorship');
check(ids('Sponsorship is not available.').includes('no-sponsorship'), 'sponsorship is not available');
check(!ids('Sponsorship is not available.').includes('sponsorship-available'), '"not available" never reads as sponsorship available');
check(ids('Visa sponsorship is available for exceptional candidates.').includes('sponsorship-available'), 'sponsorship available');
check(ids('We can support a Critical Skills Employment Permit application.').includes('critical-skills-permit'), 'Critical Skills Employment Permit');
check(ids('Holders of a General Employment Permit are welcome.').includes('general-employment-permit'), 'General Employment Permit');
check(ids('Stamp 4 or EU citizenship required').includes('stamp-4'), 'Stamp 4');
check(ids('Graduates on a Stamp 1G are encouraged to apply').includes('stamp-1g'), 'Stamp 1G');
check(ids('An EU passport is required for this position').includes('eu-passport'), 'EU passport required');
check(ids('Successful candidates will be subject to Garda vetting.').includes('security-clearance'), 'Garda vetting');
check(ids('This role requires security clearance.').includes('security-clearance'), 'security clearance');
check(ids('We build developer tools for payments teams.').length === 0, 'no work-authorisation text, no hits');

// ── comparison with the owner's status: never guesses ──
const restrictive = detectWorkAuth('Must have the right to work in Ireland. No visa sponsorship.');
check(compareWorkAuth(restrictive, 'TODO(owner)').verdict === 'unknown', 'TODO(owner) status → unknown, not a guess');
check(compareWorkAuth(restrictive, undefined).verdict === 'unknown', 'missing status → unknown');
check(compareWorkAuth(restrictive, 'irish-citizen').verdict === 'ok', 'Irish citizen passes a restrictive JD');
check(compareWorkAuth(restrictive, 'eu-eea-swiss-citizen').verdict === 'ok', 'EU citizen passes a restrictive JD');
check(compareWorkAuth(restrictive, 'needs-sponsorship').verdict === 'mismatch', 'needs-sponsorship vs no sponsorship → mismatch');
check(compareWorkAuth(detectWorkAuth('Must have the right to work in Ireland.'), 'stamp-1g').verdict === 'check', 'Stamp 1G vs right-to-work → check duration');
check(compareWorkAuth(detectWorkAuth('Visa sponsorship is available.'), 'needs-sponsorship').verdict === 'ok', 'needs-sponsorship vs sponsorship available → ok');
check(compareWorkAuth(detectWorkAuth('EU passport required.'), 'stamp-4').verdict === 'mismatch', 'Stamp 4 is not citizenship');
check(compareWorkAuth([], 'needs-sponsorship').verdict === 'none', 'silent JD → none');
check(readWorkAuthorisation('location:\n  work_authorisation: "stamp-4"   # note\n') === 'stamp-4', 'reads location.work_authorisation from profile text');
check(readWorkAuthorisation('location:\n  work_authorisation: "TODO(owner)"\n') === 'TODO(owner)', 'reads the TODO placeholder as-is');

// ── agencies ──
check(detectAgency('Our client, a leading fintech in Dublin, is hiring a backend engineer.').agency, '"our client" → agency');
check(detectAgency('Sigmar Recruitment is working with a Galway medtech.', { company: 'Sigmar Recruitment' }).agencyName === 'Sigmar', 'agency from company field');
check(detectAgency('Hays are recruiting on behalf of our client in Cork. Hays Specialist Recruitment Ireland').agencyName === 'Hays', 'agency name from branding text');
check(!detectAgency('Join our platform team in Dublin. We ship weekly.').agency, 'direct employer → not agency');
check(detectAgency('Morgan McKinley is acting as an Employment Agency in relation to this vacancy. Licensed employment agency.').agency, 'licensed employment agency wording');

// ── application forms and public sector ──
check(detectApplicationForm('Applications must be submitted online via publicjobs.ie. CVs will not be accepted.').applicationFormRequired, 'publicjobs application form');
check(detectApplicationForm('Please complete the competency-based application form.').applicationFormRequired, 'competency-based application form');
check(!detectApplicationForm('Send us your CV and a short note.').applicationFormRequired, 'CV-only application → no form flag');
const ps = detectPublicSector('Competition reference: 26001. A panel may be formed from which future vacancies will be filled. Clerical Officer, Department of Health.');
check(ps.publicSector, 'competition + panel + grade → public sector');
check(!detectPublicSector('We partner with the HSE on data projects.').publicSector, 'one stray HSE mention is not public sector');

// ── closing dates (day-first, Irish formats) ──
const today = '2026-11-30';
const cd = (t) => detectClosingDate(t, { today }).closingDateISO;
check(cd('Closing date: 12th December 2026') === '2026-12-12', '12th December 2026');
check(cd('The closing date for receipt of applications is 3pm on Thursday, 4 Dec 2026.') === '2026-12-04', 'time + weekday + "4 Dec 2026"');
check(cd('Closing date: 04/12/2026') === '2026-12-04', '04/12/2026 is day-first (4 December)');
check(cd('Applications close on 15.01.2027') === '2027-01-15', 'dotted day-first date');
check(cd('Deadline: 2026-12-20') === '2026-12-20', 'ISO date');
check(cd('Closing Date: December 9th, 2026') === '2026-12-09', 'month-first words');
check(cd('Closing date: 10 January') === '2027-01-10', 'no year → next occurrence');
check(cd('Closing date: 31/02/2027') === null, 'impossible date → null, not guessed');
check(cd('We close the office for Christmas.') === null, 'no marker → null');

// ── salary as stated ──
check(detectSalary('Salary: €55,000 - €65,000 per annum').isRange, 'EUR range');
check(detectSalary('€60k + bonus').salaryText === '€60k', 'single €k amount');
check(detectSalary('Competitive salary and benefits').salaryText === null, 'no number → not stated');

// ── analyseJD end to end ──
const jd = [
  'Software Engineer (Grade VII) - Competition reference 2026-41.',
  'Applications must be submitted online via publicjobs.ie; CVs will not be accepted.',
  'Candidates must have the right to work in Ireland. A panel may be formed.',
  'Salary: €58,000 - €70,000 per annum. Closing date: 3pm Friday, 11th December 2026.',
].join('\n');
const all = analyseJD(jd, { workAuthorisation: 'TODO(owner)', today });
check(all.publicSector && all.applicationFormRequired, 'public-sector JD flags both');
check(all.closingDateISO === '2026-12-11', 'public-sector closing date');
check(all.workAuthMatch.verdict === 'unknown', 'unset status stays unknown end to end');
check(all.salary.isRange, 'public-sector salary range');

// ── locations ──
check(classifyLocation('Dublin, Ireland').ie, 'Dublin, Ireland');
check(classifyLocation('Cork').ie, 'Cork');
check(classifyLocation('Remote - Ireland').remoteIE, 'Remote - Ireland');
check(!classifyLocation('Dublin, OH').ie, 'Dublin, OH is not Irish');
check(!classifyLocation('Dublin, California, United States').ie, 'Dublin, California is not Irish');
check(classifyLocation('Belfast, Northern Ireland').ni && !classifyLocation('Belfast, Northern Ireland').ie, 'Belfast is NI, not ROI');
check(classifyLocation('London; Dublin, IE').ie, 'IE code in a multi-location string');
check(!classifyLocation('Remote, US').ie, 'US remote is not Irish');
check(classifyLocation('Remote - EMEA').remoteEMEA, 'Remote - EMEA toggle signal');
check(isIrishJob({ location: '', country: 'IE' }), 'Lever-style country code IE');
check(isIrishJob({ location: 'London', locations: ['London', 'Galway'] }), 'locations[] with Galway');
check(!isIrishJob({ location: 'Belfast' }) && isIrishJob({ location: 'Belfast' }, { includeNI: true }), 'NI only when toggled');
check(classifyLocation('Kerry County Council').ie && classifyLocation('Louth, Meath').ie, 'bare county names (public-sector boards)');
check(!classifyLocation('Italy').ie, 'a foreign country is not Irish');
check(cd('The closing date for this vacancy is 14/12/2026, 17:00') === '2026-12-14', '"closing date for this vacancy is DD/MM/YYYY, 17:00" (publicjobs page shape)');
check(cd('Closing Date for Application 14/12/2026, 17:00') === '2026-12-14', '"Closing Date for Application" (publicjobs page shape)');
check(detectAgency('ICT Financial Data Analyst', { company: 'ADECCO IRELAND LIMITED' }).agencyName === 'Adecco', 'Adecco (company field, upper case) is an agency');
