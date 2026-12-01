#!/usr/bin/env node
// ie/ie-signals.mjs: deterministic Irish-market flags for a job description.
//
// career-ops-ie, fork-local. Zero LLM, no network. Read by the house rule in
// modes/_custom.md (after posting-guard.mjs has cleaned the JD) and by
// modes/regional/ie.md. Every flag is advisory: nothing here drops a job.
//
// Detects:
//   workAuth                 phrases about right to work, sponsorship, Irish
//                            permits/stamps, EU passport, security clearance
//   workAuthMatch            the JD's requirement vs the owner's
//                            location.work_authorisation (profile.yml)
//   agency                   recruitment-agency posting (+ agency name when known)
//   applicationFormRequired  public-sector / university style application forms
//   closingDate              closing date in Irish formats → closingDateISO
//   publicSector             competition / panel / publicjobs.ie wording
//   salary                   EUR amounts as stated (never estimated)
//
// CLI:
//   node ie/ie-signals.mjs --in jd.txt [--profile config/profile.yml] [--today 2026-11-30] [--json]
//   cat jd.txt | node ie/ie-signals.mjs --stdin

import { readFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { isMainModule } from '../lib/is-main-module.mjs';

// ── Work authorisation ────────────────────────────────────────────────────

/** Ordered: the first matching rule of a kind wins its label. */
export const WORK_AUTH_RULES = [
  { id: 'no-sponsorship', kind: 'restrictive', re: /\b(no|not able to|unable to|cannot|can ?not|will not|won't|do(es)? not|are not able to)\b[^.\n]{0,40}\b(visa\s+)?sponsor(ship)?\b|\bsponsorship\s+(is\s+)?(not\s+(available|offered|provided|possible)|unavailable)\b|\bwithout\s+(the\s+need\s+for\s+)?(visa\s+|work\s+permit\s+)?sponsorship\b/i },
  { id: 'right-to-work-ie', kind: 'restrictive', re: /\b(must|need to|required to|should)\s+(already\s+)?(have|hold|possess)\b[^.\n]{0,40}\b(right|eligib\w+|permission|entitle\w*|authori[sz]\w*)\s+to\s+(live\s+and\s+)?work\s+in\s+(ireland|the\s+republic\s+of\s+ireland|the\s+eu|the\s+eea|europe)|\b(full|existing|current|valid|unrestricted)\s+(right|permission|eligibility|entitlement)\s+to\s+work\s+in\s+(ireland|the\s+eu|the\s+eea)\b|\beligib\w+\s+to\s+work\s+in\s+(ireland|the\s+eu|the\s+eea)\b/i },
  { id: 'eu-passport', kind: 'restrictive', re: /\b(eu|eea|european|irish)\s+(passport|citizenship|citizen)\s+(is\s+)?(required|essential|needed|only)\b|\b(only|must be)\s+(an?\s+)?(eu|eea|irish)\s+(citizen|national|passport)/i },
  { id: 'stamp-4', kind: 'permit', re: /\bstamp\s*4\b/i },
  { id: 'stamp-1g', kind: 'permit', re: /\bstamp\s*1\s*g\b/i },
  { id: 'stamp-other', kind: 'permit', re: /\bstamp\s*(1|2|2a|3|5|6)\b(?!\s*g)/i },
  { id: 'critical-skills-permit', kind: 'permit', re: /\bcritical\s+skills?\s+(employment\s+)?permit\b|\bCSEP\b/i },
  { id: 'general-employment-permit', kind: 'permit', re: /\b[Gg]eneral\s+[Ee]mployment\s+[Pp]ermit\b|\bGEP\b/ },
  { id: 'sponsorship-available', kind: 'supportive', re: /\b(visa|work\s+permit|employment\s+permit)?\s*sponsorship\s+(is\s+)?(available|offered|provided|possible|considered)\b|\b(we|will|can|happy to|able to)\s+(offer\s+|provide\s+|support\s+)?(visa\s+|work\s+permit\s+|employment\s+permit\s+)?sponsor(ship)?\b|\brelocation\s+(and\s+visa\s+)?support\b/i },
  { id: 'security-clearance', kind: 'restrictive', re: /\b(security|government|garda|police)\s+(clearance|vetting|vetted)\b|\bgarda\s+vetting\b|\bsc\s+clearance\b|\bNATO\s+secret\b/i },
];

/**
 * @param {string} text
 * @returns {{ id: string, kind: string, phrase: string }[]}
 */
export function detectWorkAuth(text) {
  const out = [];
  const seen = new Set();
  for (const rule of WORK_AUTH_RULES) {
    const m = String(text || '').match(rule.re);
    if (!m) continue;
    // "no sponsorship" also contains "sponsorship ... available" shapes in
    // some sentences ("sponsorship is not available"): the restrictive rule
    // ran first, so drop a supportive hit that lies inside it.
    if (rule.id === 'sponsorship-available' && seen.has('no-sponsorship')) {
      const neg = out.find((h) => h.id === 'no-sponsorship');
      if (neg && neg.phrase.toLowerCase().includes(m[0].trim().toLowerCase())) continue;
    }
    seen.add(rule.id);
    out.push({ id: rule.id, kind: rule.kind, phrase: m[0].trim() });
  }
  return out;
}

const UNRESTRICTED = new Set(['irish-citizen', 'uk-citizen-cta', 'eu-eea-swiss-citizen', 'stamp-4']);

/**
 * Compare JD work-authorisation hits with the owner's declared status.
 * Never guesses: an unset or TODO status yields 'unknown'.
 * @param {{id:string,kind:string}[]} hits
 * @param {string|undefined} ownerStatus - location.work_authorisation
 * @returns {{ verdict: 'ok'|'mismatch'|'check'|'unknown'|'none', reason: string }}
 */
export function compareWorkAuth(hits, ownerStatus) {
  if (!hits.length) return { verdict: 'none', reason: 'the JD says nothing about work authorisation' };
  const status = String(ownerStatus || '').trim().toLowerCase();
  if (!status || status.includes('todo')) {
    return { verdict: 'unknown', reason: 'location.work_authorisation is not set in config/profile.yml (TODO(owner))' };
  }
  const ids = new Set(hits.map((h) => h.id));
  const restrictive = hits.filter((h) => h.kind === 'restrictive' && h.id !== 'security-clearance');
  const clearance = ids.has('security-clearance');
  if (UNRESTRICTED.has(status)) {
    if (ids.has('eu-passport') && status === 'stamp-4') {
      return { verdict: 'mismatch', reason: 'the JD asks for an EU/Irish passport or citizenship; Stamp 4 is permission to work, not citizenship' };
    }
    if (ids.has('eu-passport') && status === 'uk-citizen-cta') {
      return { verdict: 'check', reason: 'the JD asks for EU/EEA citizenship; UK citizens can work in Ireland under the Common Travel Area, but check what the employer means' };
    }
    return { verdict: clearance ? 'check' : 'ok', reason: clearance ? 'security clearance or vetting is required: confirm eligibility' : 'no permit needed for this status' };
  }
  // Permit holders and people who need sponsorship.
  if (restrictive.length) {
    if (status === 'stamp-1g' && !ids.has('no-sponsorship') && !ids.has('eu-passport')) {
      return { verdict: 'check', reason: 'the JD asks for the right to work in Ireland; Stamp 1G allows work without a permit for its duration, so check the duration against the role' };
    }
    return { verdict: 'mismatch', reason: `the JD is restrictive (${restrictive.map((h) => h.id).join(', ')}) and your status is "${ownerStatus}"` };
  }
  if (ids.has('sponsorship-available') || ids.has('critical-skills-permit') || ids.has('general-employment-permit')) {
    return { verdict: 'ok', reason: 'the JD mentions sponsorship or an employment permit route' };
  }
  return { verdict: 'check', reason: 'the JD mentions work authorisation; confirm it fits your status' };
}

// ── Agencies ──────────────────────────────────────────────────────────────

export const IRISH_AGENCIES = [
  'Morgan McKinley', 'Hays', 'Sigmar', 'Cpl', 'Robert Walters', 'Harvey Nash',
  'Collins McNicholas', 'Reperio', 'Stelfox', 'Head Hunt International',
  'Brightwater', 'Lincoln Recruitment', 'Lincoln', 'Recruit Ireland', 'Michael Page',
  'Hudson', 'Osborne Recruitment', 'Excel Recruitment', 'Life Science Recruitment',
  'Abrivia', 'Berkley Group', 'Orion Recruitment', 'Elevate Direct', 'FRS Recruitment',
  'Solas IT', 'Real Staffing', 'Computer Futures', 'Jefferson Frank', 'Nigel Frank',
  'Sthree', 'Ireland Recruitment', 'Prism Recruitment', 'Kenny-Whelan', 'Grafton Recruitment',
  'Noel Recruitment', 'Matrix Recruitment', 'TechEire', 'Eden Scott', 'Barden', 'Tandem Project Management',
  'Zachary Daniels', 'Murray Consultants', 'Hewitt Recruitment', 'Archer Recruitment',
  'Azon Recruitment', 'Vertex Recruitment', 'Code Red Recruitment', 'Cregg Recruitment', 'Wallace Myers',
  'Adecco', 'Randstad', 'Manpower', 'ManpowerGroup', 'Kelly Services', 'Reed', 'Sanderson', 'Morgan Hunt',
  'PageGroup', 'Page Personnel', 'Crewit Resourcing', 'Staffline', 'Talent Hub',
];

const AGENCY_PHRASES = /\b(on behalf of (our|a|an) (client|leading|global|well[- ]known|fast[- ]growing)|our client(,| is| are|'s)|my client(,| is)|recruitment (agency|consultan\w+|partner)|we are recruiting for|we are (currently )?working with (a|an|one of)|employment agency licen[cs]e|licen[cs]ed (employment|recruitment) agency|EA licen[cs]e|employment agency act)/i;

/**
 * @param {string} text
 * @param {{ company?: string }} [meta] - the posting's company field, when known
 * @returns {{ agency: boolean, agencyName: string|null, evidence: string|null }}
 */
export function detectAgency(text, meta = {}) {
  const t = String(text || '');
  const company = String(meta.company || '');
  const byName = (s) => IRISH_AGENCIES.find((a) => new RegExp(`(^|[^\\p{L}])${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'iu').test(s));
  const companyHit = company ? byName(company) : null;
  if (companyHit) return { agency: true, agencyName: companyHit, evidence: `company field: ${company}` };
  const phrase = t.match(AGENCY_PHRASES);
  if (phrase) {
    // Name the agency only from the text's own sign-off/branding lines.
    const nameHit = byName(t);
    return { agency: true, agencyName: nameHit || null, evidence: phrase[0] };
  }
  return { agency: false, agencyName: null, evidence: null };
}

// ── Application forms and public sector ──────────────────────────────────

const APP_FORM_RE = /\b(application\s+form|applications?\s+must\s+be\s+(made|submitted)\s+(online\s+)?(via|through|on|using)\s+(the\s+)?(official|our|publicjobs|rezoomo|online)|candidates?\s+must\s+complete\s+(the|an|our)\s+(online\s+)?application|cvs?\s+(will\s+)?not\s+be\s+accepted|we\s+do\s+not\s+accept\s+cvs|only\s+applications\s+(made|submitted)\s+(through|via|on)|competency[- ]based\s+application|completed\s+application\s+forms?)\b/i;
const PUBLIC_SECTOR_RE = /\b(publicjobs(\.ie)?|public\s+appointments\s+service|the\s+public\s+service|civil\s+service|local\s+authority|county\s+council|city\s+council|HSE|health\s+service\s+executive|competition\s+(ref(erence)?|number|no\.?)|panel(s)?\s+(will|may)\s+be\s+(formed|created|established)|shortlisting|commission\s+for\s+public\s+service\s+appointments|CPSA|clerical\s+officer|executive\s+officer|administrative\s+officer|assistant\s+principal|higher\s+executive\s+officer|grade\s+(iii|iv|v|vi|vii|viii)|garda\s+vetting|superannuation|public\s+service\s+pension)\b/i;

export function detectApplicationForm(text) {
  const m = String(text || '').match(APP_FORM_RE);
  return { applicationFormRequired: Boolean(m), evidence: m ? m[0] : null };
}

export function detectPublicSector(text) {
  const t = String(text || '');
  const hits = new Set();
  const re = new RegExp(PUBLIC_SECTOR_RE.source, 'gi');
  let m;
  while ((m = re.exec(t)) && hits.size < 6) hits.add(m[0]);
  // One stray "HSE" mention is not a public-sector posting; two signals are.
  return { publicSector: hits.size >= 2, evidence: [...hits] };
}

// ── Closing dates (Irish formats) ─────────────────────────────────────────

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const MONTH_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const MARKER_RE = '(?:closing\\s+date(?:\\s+for\\s+(?:the\\s+|this\\s+)?(?:receipt\\s+of\\s+)?(?:completed\\s+)?(?:applications?|vacancy|vacancies|post|role|position|competition))?|applications?\\s+(?:must\\s+be\\s+received\\s+by|close[sd]?(?:\\s+on)?)|deadline(?:\\s+for\\s+applications)?|apply\\s+by|closes?|latest\\s+date\\s+for\\s+(?:receipt\\s+of\\s+)?(?:completed\\s+)?applications)';
const WEEKDAY = '(?:(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?,?\\s+)?';
const TIME = '(?:\\d{1,2}(?::|\\.)\\d{2}\\s*(?:am|pm)?|\\d{1,2}\\s*(?:am|pm)|noon|midday|midnight)';
const JOIN = '[\\s:,\\-–—]*(?:is|on|by|of)?[\\s:,]*(?:' + TIME + '[\\s,]*(?:\\(?(?:irish|gmt|ist)\\s*time\\)?)?[\\s,]*(?:on)?[\\s,]*)?';

/**
 * Find a closing date and return it as ISO. Day-first is assumed for numeric
 * dates (Irish convention): 04/11/2026 is 4 November.
 * @param {string} text
 * @param {{ today?: string }} [opts]
 * @returns {{ closingDateISO: string|null, closingDateText: string|null }}
 */
export function detectClosingDate(text, opts = {}) {
  const t = String(text || '');
  const today = opts.today ? new Date(`${opts.today}T00:00:00Z`) : new Date();
  const year = today.getUTCFullYear();
  const pad = (n) => String(n).padStart(2, '0');
  const valid = (y, m, d) => {
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  };
  const iso = (y, m, d) => (valid(y, m, d) ? `${y}-${pad(m)}-${pad(d)}` : null);
  const yearFor = (m, d) => {
    // No year given: this year, or next year if that date is > 60 days past.
    const candidate = Date.UTC(year, m - 1, d);
    return candidate < today.getTime() - 60 * 864e5 ? year + 1 : year;
  };
  const patterns = [
    // 12th November 2026 / 12 Nov 2026 / Friday, 12 November 2026 / 12 November
    { re: new RegExp(MARKER_RE + JOIN + WEEKDAY + '(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?\\s+' + MONTH_RE + '\\.?,?(?:\\s+(\\d{4}))?', 'i'),
      fn: (m) => { const d = +m[1]; const mo = MONTHS[m[2].slice(0, 3).toLowerCase()] || MONTHS[m[2].slice(0, 4).toLowerCase()]; return iso(m[3] ? +m[3] : yearFor(mo, d), mo, d); } },
    // November 12, 2026 / Nov 12th
    { re: new RegExp(MARKER_RE + JOIN + WEEKDAY + MONTH_RE + '\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?(?:\\s+(\\d{4}))?', 'i'),
      fn: (m) => { const mo = MONTHS[m[1].slice(0, 3).toLowerCase()]; const d = +m[2]; return iso(m[3] ? +m[3] : yearFor(mo, d), mo, d); } },
    // 2026-11-12
    { re: new RegExp(MARKER_RE + JOIN + WEEKDAY + '(\\d{4})-(\\d{2})-(\\d{2})', 'i'), fn: (m) => iso(+m[1], +m[2], +m[3]) },
    // 12/11/2026, 12.11.2026, 12-11-26 (day first)
    { re: new RegExp(MARKER_RE + JOIN + WEEKDAY + '(\\d{1,2})[\\/.\\-](\\d{1,2})[\\/.\\-](\\d{2}|\\d{4})\\b', 'i'),
      fn: (m) => { const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]; return iso(y, +m[2], +m[1]); } },
  ];
  for (const p of patterns) {
    const m = t.match(p.re);
    if (!m) continue;
    const isoDate = p.fn(m);
    if (isoDate) return { closingDateISO: isoDate, closingDateText: m[0].trim() };
  }
  return { closingDateISO: null, closingDateText: null };
}

// ── Salary (as stated, EUR) ───────────────────────────────────────────────

const EUR_AMOUNT = '(?:€\\s?\\d[\\d,.]*\\s?(?:k|K)?|\\d[\\d,.]*\\s?(?:k|K)?\\s?(?:EUR|euro)s?)';

export function detectSalary(text) {
  const t = String(text || '');
  const range = t.match(new RegExp(`${EUR_AMOUNT}\\s*(?:-|–|—|to)\\s*${EUR_AMOUNT}(?:[^.\\n]{0,30}(?:per\\s+annum|p\\.?a\\.?|annual|a\\s+year|per\\s+year|per\\s+hour|per\\s+day|ph|pd))?`, 'i'));
  if (range) return { salaryText: range[0].trim(), currency: 'EUR', isRange: true };
  const single = t.match(new RegExp(`${EUR_AMOUNT}(?:[^.\\n]{0,30}(?:per\\s+annum|p\\.?a\\.?|annual|a\\s+year|per\\s+year|per\\s+hour|per\\s+day))?`, 'i'));
  if (single) return { salaryText: single[0].trim(), currency: 'EUR', isRange: false };
  return { salaryText: null, currency: null, isRange: false };
}

// ── All together ──────────────────────────────────────────────────────────

/**
 * @param {string} text - cleaned JD text
 * @param {{ company?: string, workAuthorisation?: string, today?: string }} [opts]
 */
export function analyseJD(text, opts = {}) {
  const workAuth = detectWorkAuth(text);
  return {
    workAuth,
    workAuthMatch: compareWorkAuth(workAuth, opts.workAuthorisation),
    ...detectAgency(text, { company: opts.company }),
    ...detectApplicationForm(text),
    ...detectPublicSector(text),
    ...detectClosingDate(text, { today: opts.today }),
    salary: detectSalary(text),
  };
}

/** Read location.work_authorisation from a profile.yml without a YAML dependency. */
export function readWorkAuthorisation(profileText) {
  const m = String(profileText || '').match(/^\s+work_authorisation:\s*["']?([^"'#\n]*)["']?/m);
  return m ? m[1].trim() : undefined;
}

async function main() {
  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    // Usage = this file's header comment.
    const src = readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n');
    console.log(src.slice(1).filter((l) => l.startsWith('//')).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    process.exit(0);
  }
  const args = process.argv.slice(2);
  const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
  let text = '';
  if (opt('--in')) text = readFileSync(opt('--in'), 'utf8');
  else if (args.includes('--stdin')) text = readFileSync(0, 'utf8');
  else {
    console.error('Usage: node ie/ie-signals.mjs --in <jd.txt> [--profile config/profile.yml] [--company Name] [--today YYYY-MM-DD] [--json]');
    process.exit(1);
  }
  const profilePath = opt('--profile') || 'config/profile.yml';
  const workAuthorisation = existsSync(profilePath) ? readWorkAuthorisation(readFileSync(profilePath, 'utf8')) : undefined;
  const result = analyseJD(text, { company: opt('--company'), workAuthorisation, today: opt('--today') });
  if (args.includes('--json')) { console.log(JSON.stringify(result, null, 2)); return; }
  const lines = [
    `work authorisation: ${result.workAuth.map((h) => h.id).join(', ') || 'not mentioned'} → ${result.workAuthMatch.verdict} (${result.workAuthMatch.reason})`,
    `agency: ${result.agency ? `yes${result.agencyName ? ` (${result.agencyName})` : ''}` : 'no'}`,
    `application form required: ${result.applicationFormRequired ? 'yes' : 'no'}`,
    `public sector: ${result.publicSector ? 'yes' : 'no'}`,
    `closing date: ${result.closingDateISO || 'not found'}`,
    `salary: ${result.salary.salaryText || 'not stated'}`,
  ];
  console.log(lines.join('\n'));
}

if (isMainModule(import.meta.url)) {
  main().catch((err) => { console.error(err.message); process.exit(1); });
}
