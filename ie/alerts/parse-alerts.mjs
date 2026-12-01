#!/usr/bin/env node
// ie/alerts/parse-alerts.mjs: parse Irish job-alert emails into job leads.
//
// career-ops-ie, fork-local. Zero LLM, no network. Senders covered:
//   irishjobs   IrishJobs.ie job alerts         (@irishjobs.ie)
//   jobsie      Jobs.ie job alerts              (@jobs.ie)
//   indeed      Indeed job alerts (Ireland)     (@indeed.com, @indeedemail.com)
//   publicjobs  publicjobs.ie job alerts        (@publicjobs.ie, @*.tal.net)
//   linkedin    LinkedIn job alerts             (@linkedin.com) — upstream's
//               linkedin-import.mjs is the primary path; this is a fallback
// Anything else falls back to generic link extraction.
//
// The exact HTML of these emails is not published and changes over time, so
// each parser keys on stable signals (the sender domain, the job-URL shape of
// the site) rather than on layout, and reads the title from the link text. The
// test fixtures (tests/fixtures/ie-alerts/*.eml) are SYNTHETIC: written for
// the tests, never copied from a real inbox.
//
// CLI:
//   node ie/alerts/parse-alerts.mjs <file.eml> [more.eml …] [--json]

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { isMainModule } from '../../lib/is-main-module.mjs';
import { isAggregatorUrl } from '../../url-key.mjs';

// Irish boards career-ops' url-key.mjs does not list. Alert links on these are
// board copies, never the employer's canonical posting.
export const IE_BOARD_HOSTS = ['irishjobs.ie', 'jobs.ie', 'glassdoor.ie', 'recruitireland.com', 'gradireland.com', 'ie.indeed.com'];

export function isBoardUrl(url) {
  if (isAggregatorUrl(url)) return true;
  try {
    const h = new URL(url).hostname.toLowerCase();
    return IE_BOARD_HOSTS.some((b) => h === b || h.endsWith(`.${b}`));
  } catch { return false; }
}

// ── MIME (just enough for alert emails) ──────────────────────────────────

function decodeQP(s) {
  return s.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
}
function decodeBody(body, encoding) {
  const enc = String(encoding || '').toLowerCase();
  if (enc === 'base64') return Buffer.from(body.replace(/\s+/g, ''), 'base64').toString('utf8');
  if (enc === 'quoted-printable') return decodeQP(body);
  return body;
}
function parseHeaders(block) {
  const h = {};
  for (const line of block.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i > 0) h[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
  }
  return h;
}
function decodeWords(s) {
  return String(s || '').replace(/=\?([^?]+)\?([BQ])\?([^?]*)\?=/gi, (_, cs, enc, txt) =>
    enc.toUpperCase() === 'B' ? Buffer.from(txt, 'base64').toString('utf8') : decodeQP(txt.replace(/_/g, ' ')));
}

/**
 * @param {string} raw - RFC 822 message text
 * @returns {{ from: string, subject: string, html: string, text: string }}
 */
export function parseEml(raw) {
  const s = String(raw || '');
  const split = s.search(/\r?\n\r?\n/);
  const headers = parseHeaders(split >= 0 ? s.slice(0, split) : s);
  const body = split >= 0 ? s.slice(split).replace(/^\r?\n\r?\n/, '') : '';
  const out = { from: decodeWords(headers.from), subject: decodeWords(headers.subject), html: '', text: '' };
  const walk = (hdrs, content) => {
    const ctype = String(hdrs['content-type'] || 'text/plain');
    const boundary = (ctype.match(/boundary="?([^";]+)"?/i) || [])[1];
    if (/^multipart\//i.test(ctype) && boundary) {
      for (const part of content.split(`--${boundary}`).slice(1)) {
        if (part.startsWith('--')) break;
        const p = part.replace(/^\r?\n/, '');
        const i = p.search(/\r?\n\r?\n/);
        if (i < 0) continue;
        walk(parseHeaders(p.slice(0, i)), p.slice(i).replace(/^\r?\n\r?\n/, ''));
      }
      return;
    }
    const decoded = decodeBody(content, hdrs['content-transfer-encoding']);
    if (/text\/html/i.test(ctype) && !out.html) out.html = decoded;
    else if (/text\/plain/i.test(ctype) && !out.text) out.text = decoded;
  };
  walk(headers, body);
  return out;
}

// ── helpers ──────────────────────────────────────────────────────────────

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", euro: '€' };
const decodeEntities = (s) => String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, e) => {
  if (e[0] === '#') { const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
  return ENT[e.toLowerCase()] ?? m;
});
const clean = (s) => decodeEntities(String(s || '').replace(/<[^>]*(>?)/g, (t, c) => (c ? ' ' : t))).replace(/\s+/g, ' ').trim();

const TRACKING_PARAMS = /^(utm_|mc_|_hs|gclid|fbclid|trk|refId|trackingId|src|source|campaign|sid|cid|lipi|midToken|midSig|eid|tk|from|alid|rgtk|jrtk|jsa|vjfrom)/i;

/** Unwrap a redirect link (?url= / ?u= / ?target=) and drop tracking params. */
export function cleanLink(href) {
  let url;
  try { url = new URL(decodeEntities(href)); } catch { return null; }
  for (const key of ['url', 'u', 'target', 'redirect', 'dest', 'q']) {
    const inner = url.searchParams.get(key);
    if (inner && /^https?:\/\//i.test(inner)) return cleanLink(inner);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  for (const k of [...url.searchParams.keys()]) if (TRACKING_PARAMS.test(k)) url.searchParams.delete(k);
  url.hash = '';
  return url.href;
}

/** All <a href>…</a> pairs in document order, with the text that follows each. */
function anchors(html) {
  const out = [];
  const re = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html))) {
    const tail = html.slice(re.lastIndex, re.lastIndex + 700);
    out.push({ href: m[1], text: clean(m[2]), after: tail });
  }
  return out;
}

/** The first few non-empty text lines after a link, split on block tags. */
function linesAfter(fragment, n = 4) {
  const stop = fragment.search(/<a\b[^>]*href/i);
  const chunk = stop >= 0 ? fragment.slice(0, stop) : fragment;
  return chunk.split(/<\/?(?:p|div|td|tr|br|li|span|table|h\d)\b[^>]*>|\n/i).map(clean).filter(Boolean).slice(0, n);
}

const SALARY_RE = /€\s?\d[\d,.]*\s?k?(?:\s*[-–]\s*€?\s?\d[\d,.]*\s?k?)?(?:\s*(?:per annum|p\.?a\.?|per year|per hour|ph))?/i;
const CLOSING_RE = /closing date[:\s]+([0-9]{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]{3,9}\s+\d{4}|\d{1,2}\/\d{1,2}\/\d{4})/i;

function metaFrom(lines) {
  const meta = { company: '', location: '', salary: '', closingDate: '' };
  const rest = [];
  for (const l of lines) {
    const sal = l.match(SALARY_RE);
    if (sal && !meta.salary) { meta.salary = sal[0].trim(); continue; }
    const cl = l.match(CLOSING_RE);
    if (cl && !meta.closingDate) { meta.closingDate = cl[1]; continue; }
    rest.push(l);
  }
  // "Company · Location", "Company - Location", "Company | Location", or two lines.
  const first = rest[0] || '';
  const parts = first.split(/\s+[·|–-]\s+/);
  if (parts.length >= 2) { meta.company = parts[0]; meta.location = parts.slice(1).join(', '); }
  else { meta.company = first; meta.location = rest[1] || ''; }
  meta.location = meta.location.replace(/^location:\s*/i, '');
  meta.company = meta.company.replace(/^company:\s*/i, '');
  return meta;
}

// ── per-sender parsers ───────────────────────────────────────────────────

const SENDERS = [
  { id: 'irishjobs', from: /@([a-z0-9.-]+\.)?irishjobs\.ie\b/i, job: /^https?:\/\/(www\.)?irishjobs\.ie\/(job|jobs)\/[^?#]*\d{5,}/i },
  { id: 'jobsie', from: /@([a-z0-9.-]+\.)?jobs\.ie\b/i, job: /^https?:\/\/(www\.)?jobs\.ie\/(job|jobs)\/[^?#]*\d{5,}/i },
  { id: 'indeed', from: /@([a-z0-9.-]+\.)?(indeed\.com|indeedemail\.com)\b/i, job: /^https?:\/\/([a-z]{2}\.)?(www\.)?indeed\.com\/(rc\/clk|viewjob|pagead\/clk|m\/viewjob)\b/i },
  { id: 'publicjobs', from: /@([a-z0-9.-]+\.)?(publicjobs\.ie|tal\.net)\b/i, job: /^https?:\/\/([a-z0-9-]+\.tal\.net\/.*\/opp\/\d+|(www\.)?publicjobs\.ie\/.*(campaign|job|vacanc)[^?#]*\d+)/i },
  { id: 'linkedin', from: /@([a-z0-9.-]+\.)?linkedin\.com\b/i, job: /^https?:\/\/([a-z]{2,3}\.)?(www\.)?linkedin\.com\/(comm\/)?jobs\/view\/\d+/i },
];

/** Normalise an Indeed click link to its stable viewjob?jk= form. */
function canonicalIndeed(url) {
  try {
    const u = new URL(url);
    const jk = u.searchParams.get('jk') || u.searchParams.get('vjk');
    return jk && /^[0-9a-f]{16}$/i.test(jk) ? `https://ie.indeed.com/viewjob?jk=${jk.toLowerCase()}` : url;
  } catch { return url; }
}
function canonicalLinkedIn(url) {
  const m = url.match(/linkedin\.com\/(?:comm\/)?jobs\/view\/(\d+)/i);
  return m ? `https://www.linkedin.com/jobs/view/${m[1]}` : url;
}

/**
 * @param {{from: string, subject: string, html: string, text: string}} mail
 * @returns {{ source: string, jobs: Array<{title:string,url:string,company:string,location:string,salary?:string,closingDate?:string,source:string}> }}
 */
export function parseAlert(mail) {
  const sender = SENDERS.find((s) => s.from.test(mail.from || ''));
  const source = sender ? sender.id : 'generic';
  const html = mail.html || String(mail.text || '').replace(/(https?:\/\/[^\s<>"]+)/g, '<a href="$1">$1</a>');
  const jobs = [];
  const seen = new Set();
  for (const a of anchors(html)) {
    let url = cleanLink(a.href);
    if (!url) continue;
    const isJob = sender ? sender.job.test(url) : /\/(job|jobs|vacanc|careers?)\b[^?#]*\d{3,}/i.test(url);
    if (!isJob) continue;
    if (source === 'indeed') url = canonicalIndeed(url);
    if (source === 'linkedin') url = canonicalLinkedIn(url);
    // Link text that is a button ("View job", "Apply now") is not the title.
    const title = /^(view|see|apply|more|details|read more|view job|apply now)\b/i.test(a.text) || a.text.startsWith('http') ? '' : a.text;
    if (!title) continue;
    if (seen.has(url)) continue;
    seen.add(url);
    const meta = metaFrom(linesAfter(a.after));
    const job = { title, url, company: meta.company, location: meta.location, source };
    if (meta.salary) job.salary = meta.salary;
    if (meta.closingDate) job.closingDate = meta.closingDate;
    jobs.push(job);
  }
  return { source, jobs };
}

async function main() {
  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    // Usage = this file's header comment.
    const src = readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n');
    console.log(src.slice(1).filter((l) => l.startsWith('//')).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    process.exit(0);
  }
  const files = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (!files.length) {
    console.error('Usage: node ie/alerts/parse-alerts.mjs <file.eml> [more.eml …] [--json]');
    process.exit(1);
  }
  const all = [];
  for (const f of files) {
    const r = parseAlert(parseEml(readFileSync(f, 'utf8')));
    all.push({ file: f, ...r });
  }
  if (process.argv.includes('--json')) { console.log(JSON.stringify(all, null, 2)); return; }
  for (const r of all) {
    console.log(`${r.file} [${r.source}] ${r.jobs.length} job(s)`);
    for (const j of r.jobs) console.log(`  - ${j.title} | ${j.company} | ${j.location} | ${j.url}`);
  }
}

if (isMainModule(import.meta.url)) {
  main().catch((err) => { console.error(err.message); process.exit(1); });
}
