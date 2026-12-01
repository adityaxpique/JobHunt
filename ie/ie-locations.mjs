// ie/ie-locations.mjs: does a posting's location name a place in Ireland?
//
// career-ops-ie, fork-local. Pure and dependency-free so tests can import it.
// Used by ie/resolve-ie-employers.mjs (verifying that an employer hires in
// Ireland) and mirrored by the location_filter in ie/portals.ie.yml.
//
// Republic of Ireland places are the default. Northern Ireland (Belfast, Derry)
// is reported separately so callers can toggle it.

export const IE_CITIES = [
  'Dublin', 'Cork', 'Galway', 'Limerick', 'Waterford', 'Athlone', 'Shannon',
  'Sligo', 'Kilkenny', 'Letterkenny', 'Dundalk', 'Drogheda', 'Carlow',
  'Wexford', 'Tralee', 'Ennis', 'Naas', 'Leixlip', 'Maynooth', 'Swords',
  'Sandyford', 'Blanchardstown', 'Clonmel', 'Castlebar', 'Mullingar', 'Navan',
  'Portlaoise', 'Tullamore', 'Ringaskiddy', 'Little Island', 'Carrigtwohill',
  'Clonmel', 'Cavan', 'Longford', 'Killarney', 'Bray', 'Dun Laoghaire',
  'Dún Laoghaire', 'Tallaght', 'Citywest', 'Grange Castle', 'Clonee',
  'Ballina', 'Arklow', 'Castleblayney', 'Monaghan', 'Mallow', 'Fermoy',
  'Youghal', 'Midleton', 'Cobh', 'Gort', 'Oranmore', 'Tuam', 'Nenagh',
  'Thurles', 'Roscommon', 'Birr', 'Edenderry', 'Kildare', 'Wicklow',
  'Celbridge', 'Lucan', 'Clondalkin', 'Dundrum', 'Ballsbridge',
];

export const IE_COUNTIES = [
  'Co. Dublin', 'Co. Cork', 'Co. Galway', 'Co. Limerick', 'Co. Kildare',
  'Co. Meath', 'Co. Louth', 'Co. Wicklow', 'Co. Wexford', 'Co. Waterford',
  'Co. Kerry', 'Co. Clare', 'Co. Tipperary', 'Co. Mayo', 'Co. Sligo',
  'Co. Donegal', 'Co. Westmeath', 'Co. Offaly', 'Co. Laois', 'Co. Kilkenny',
  'Co. Carlow', 'Co. Cavan', 'Co. Monaghan', 'Co. Longford', 'Co. Leitrim',
  'Co. Roscommon', 'County Dublin', 'County Cork', 'County Galway',
  'County Limerick', 'County Kildare', 'County Meath', 'County Clare',
  'County Kerry', 'County Mayo', 'County Westmeath',
];

// The 26 counties of the Republic, as bare names: public-sector boards write
// "Kerry County Council" or "Louth, Meath" with no country.
export const IE_BARE_COUNTIES = [
  'Carlow', 'Cavan', 'Clare', 'Cork', 'Donegal', 'Dublin', 'Galway', 'Kerry',
  'Kildare', 'Kilkenny', 'Laois', 'Leitrim', 'Limerick', 'Longford', 'Louth',
  'Mayo', 'Meath', 'Monaghan', 'Offaly', 'Roscommon', 'Sligo', 'Tipperary',
  'Waterford', 'Westmeath', 'Wexford', 'Wicklow',
];

export const NI_PLACES = ['Belfast', 'Derry', 'Londonderry', 'Newry', 'Lisburn', 'Craigavon', 'Northern Ireland'];

// Places that share an Irish name. A location naming one of these and no
// Irish country marker is not Irish ("Dublin, OH", "Cork, Ontario" does not
// exist but "Dublin, CA" and "Dublin, Ohio" do).
const FOREIGN_HOMONYM = /\bdublin\s*,?\s*(oh|ohio|ca|california|ga|georgia|va|virginia|tx|texas|pa|pennsylvania|nh|usa|us|united states)\b|\bathens\b|\blimerick\s*,?\s*(pa|me|pennsylvania|maine)\b|\bwaterford\s*,?\s*(mi|ct|ny|wi|michigan|connecticut)\b|\bkilkenny\s*,?\s*(mn)\b|\bshannon\s*,?\s*(ga|il|ms)\b/i;

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordRe = (list) => new RegExp(`(?:^|[^\\p{L}])(?:${list.map(escape).join('|')})(?=$|[^\\p{L}])`, 'iu');

const COUNTRY_RE = /(?:^|[^\p{L}])(republic of ireland|ireland|éire|eire)(?=$|[^\p{L}])/iu;
const CODE_RE = /(?:^|[\s,(\/|-])(IE|IRL)(?=$|[\s,)\/|-])/; // case-sensitive: "ie" is too common in prose
const CITY_RE = wordRe([...IE_CITIES, ...IE_COUNTIES, ...IE_BARE_COUNTIES]);
const NI_RE = wordRe(NI_PLACES);
const REMOTE_IE_RE = /remote[^a-z]{0,6}(ireland|ie\b|irl\b)/i;
const EMEA_REMOTE_RE = /remote[^a-z]{0,6}(emea|europe|eu\b)|\b(emea|europe)\b[^a-z]{0,6}remote/i;

/**
 * Classify a location string.
 * @param {string|string[]|undefined} location
 * @param {{ country?: string }} [extra] - a provider's dedicated country code
 * @returns {{ ie: boolean, ni: boolean, remoteIE: boolean, remoteEMEA: boolean }}
 */
export function classifyLocation(location, extra = {}) {
  const parts = Array.isArray(location) ? location : [location];
  const text = parts.filter((p) => typeof p === 'string').join(' | ');
  const country = String(extra.country || '').trim().toUpperCase();
  const ni = NI_RE.test(text);
  let ie = country === 'IE' || country === 'IRL';
  if (!ie && text) {
    // "Northern Ireland" contains "Ireland": strip NI before the country test.
    const withoutNI = text.replace(/northern ireland/gi, ' ');
    const homonym = FOREIGN_HOMONYM.test(withoutNI);
    const countryHit = COUNTRY_RE.test(withoutNI) || CODE_RE.test(withoutNI);
    const cityHit = CITY_RE.test(withoutNI);
    ie = countryHit || (cityHit && !homonym);
  }
  return {
    ie,
    ni,
    remoteIE: REMOTE_IE_RE.test(text),
    remoteEMEA: EMEA_REMOTE_RE.test(text),
  };
}

/** Whether a normalized Job is located in Ireland (optionally counting NI). */
export function isIrishJob(job, { includeNI = false } = {}) {
  const loc = [job?.location, ...(Array.isArray(job?.locations) ? job.locations : [])];
  const c = classifyLocation(loc, { country: job?.country });
  return c.ie || c.remoteIE || (includeNI && c.ni);
}
