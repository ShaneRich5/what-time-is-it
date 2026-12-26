import zones from 'virtual:zones';

export interface Place {
  id: string;
  city: string;
  country: string;
  countryCode: string;
  /** Which holiday calendar applies, such as US or GB-ENG. Empty when there is none (UTC, fixed offsets). */
  region: string;
  zone: string;
  /** Your own name for it, such as the client's. */
  label?: string;
}

const ZONE_REGION: Record<string, string> = {
  'Europe/London': 'GB-ENG',
  'America/Toronto': 'CA-ON', 'America/Vancouver': 'CA-BC', 'America/Edmonton': 'CA-AB',
  'Australia/Sydney': 'AU-NSW', 'Australia/Melbourne': 'AU-VIC', 'Australia/Brisbane': 'AU-QLD',
  'Australia/Perth': 'AU-WA', 'Australia/Adelaide': 'AU-SA',
};
const CITY_REGION: Record<string, string> = {
  Edinburgh: 'GB-SCT', Glasgow: 'GB-SCT', Belfast: 'GB-NIR',
  Montreal: 'CA-QC', Montréal: 'CA-QC', 'Quebec City': 'CA-QC',
};
export const REGION_NAMES: Record<string, string> = {
  'GB-ENG': 'England', 'GB-SCT': 'Scotland', 'GB-NIR': 'Northern Ireland',
  'CA-ON': 'Canada (Ontario)', 'CA-QC': 'Canada (Quebec)', 'CA-BC': 'Canada (BC)', 'CA-AB': 'Canada (Alberta)',
  'AU-NSW': 'Australia (NSW)', 'AU-VIC': 'Australia (Victoria)', 'AU-QLD': 'Australia (Queensland)',
  'AU-WA': 'Australia (WA)', 'AU-SA': 'Australia (SA)',
};

export const UTC: Place = { id: 'UTC', city: 'UTC', country: 'Universal time', countryCode: '', region: '', zone: 'UTC' };

export const PLACES: Place[] = [
  ...zones.list.flatMap(([zone, countryCode, country, cities]) =>
    cities.map((city): Place => ({
      id: `${zone}/${city}`, city, country, countryCode, zone,
      region: CITY_REGION[city] ?? ZONE_REGION[zone] ?? countryCode,
    }))),
  UTC,
];

export const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

const byCity = new Map<string, Place>();
const byCountry = new Map<string, Place>();
const byZone = new Map<string, Place>();
/** There is a Sydney in Nova Scotia. The city a timezone is named after wins. */
const namesZone = (p: Place) => plain(p.zone).endsWith(`/${plain(p.city).replace(/ /g, '_')}`) || (p.city === 'Valencia' && p.countryCode === 'ES');
for (const p of PLACES) {
  const rival = byCity.get(plain(p.city));
  if (!rival || (namesZone(p) && !namesZone(rival))) byCity.set(plain(p.city), p);
  if (!byZone.has(p.zone)) byZone.set(p.zone, p);
}
/** Countries with several zones read as the one most people mean. */
const COUNTRY_CITY: Record<string, string> = {
  Australia: 'Sydney', Brazil: 'São Paulo', Canada: 'Toronto', China: 'Shanghai', Indonesia: 'Jakarta',
  Mexico: 'Mexico City', Russia: 'Moscow', Spain: 'Madrid', Portugal: 'Lisbon', Chile: 'Santiago',
  'New Zealand': 'Auckland', 'United States': 'New York', Argentina: 'Buenos Aires', Germany: 'Berlin',
};
for (const p of PLACES) {
  const key = plain(p.country);
  if (byCountry.has(key)) continue;
  byCountry.set(key, byCity.get(plain(COUNTRY_CITY[p.country] ?? '')) ?? p);
}

const NICKNAMES: Record<string, string> = {
  nyc: 'New York', 'new york city': 'New York', la: 'Los Angeles', sf: 'San Francisco', dc: 'Washington DC',
  washington: 'Washington DC', philly: 'Philadelphia', vegas: 'Las Vegas',
  bangalore: 'Bengaluru', bombay: 'Mumbai', madras: 'Chennai', calcutta: 'Kolkata', saigon: 'Ho Chi Minh City',
  peking: 'Beijing', kiev: 'Kyiv', 'tel-aviv': 'Tel Aviv', 'sao paulo': 'São Paulo', cdmx: 'Mexico City', hk: 'Hong Kong',
};
const COUNTRY_NICKNAMES: Record<string, string> = {
  uk: 'London', england: 'London', britain: 'London', 'great britain': 'London', scotland: 'Edinburgh', wales: 'Cardiff',
  uae: 'Dubai', holland: 'Amsterdam', usa: 'New York', korea: 'Seoul', 'south korea': 'Seoul', czechia: 'Prague',
};

/** Abbreviations, first reading first. Several are claimed by more than one country. */
const ABBREVIATIONS: Record<string, string[]> = {
  et: ['New York'], est: ['New York'], edt: ['New York'], eastern: ['New York'],
  ct: ['Chicago'], cst: ['Chicago', 'Shanghai'], cdt: ['Chicago'], central: ['Chicago'],
  mt: ['Denver'], mst: ['Denver', 'Phoenix'], mdt: ['Denver'], mountain: ['Denver'],
  pt: ['Los Angeles'], pst: ['Los Angeles'], pdt: ['Los Angeles'], pacific: ['Los Angeles'],
  bst: ['London', 'Dhaka'], ist: ['Mumbai', 'Dublin', 'Jerusalem'], cet: ['Paris'], cest: ['Paris'],
  eet: ['Athens'], eest: ['Athens'], msk: ['Moscow'], gst: ['Dubai'], pkt: ['Karachi'], sgt: ['Singapore'],
  hkt: ['Hong Kong'], jst: ['Tokyo'], kst: ['Seoul'], aest: ['Sydney', 'Brisbane'], aedt: ['Sydney'], aet: ['Sydney'],
  awst: ['Perth'], acst: ['Adelaide'], acdt: ['Adelaide'], nzst: ['Auckland'], nzdt: ['Auckland'], nzt: ['Auckland'],
  sast: ['Johannesburg'], brt: ['São Paulo'], hst: ['Honolulu'], akst: ['Anchorage'], akdt: ['Anchorage'],
};

export const placeByCity = (city: string) => byCity.get(plain(city));
export const nameOf = (p: Place) => p.label?.trim() || p.city;

export function placeForZone(zone: string): Place {
  const name = zones.aliases[zone] ?? zone;
  return byZone.get(name) ?? { ...UTC, id: zone, city: zone.split('/').pop()!.replace(/_/g, ' '), country: '', zone };
}

export function offsetPlace(sign: string, hours: number, minutes: number): Place {
  const id = `${sign}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  return { id, city: `UTC${id}`, country: 'Fixed offset', countryCode: '', region: '', zone: id };
}

/** Everything a person might type for a place, looked up as one lowercase phrase. */
export function lookupPhrase(phrase: string, saved: Place[]): Place[] {
  const key = plain(phrase);
  if (!key) return [];
  const mine = saved.filter((p) => plain(nameOf(p)) === key);
  if (mine.length) return mine;
  if (key === 'utc' || key === 'gmt' || key === 'zulu') return [UTC];
  const abbreviation = ABBREVIATIONS[key];
  if (abbreviation) return abbreviation.flatMap((c) => placeByCity(c) ?? []);
  const place = placeByCity(NICKNAMES[key] ?? COUNTRY_NICKNAMES[key] ?? key) ?? byCountry.get(key);
  return place ? [place] : [];
}

/** One place from a city, country, abbreviation, timezone name or offset. No guessing: unknown means unknown. */
export function findPlace(text: string): Place | undefined {
  const offset = text.match(/^(?:utc|gmt)\s*([+\-−])\s*(\d{1,2})(?::?(\d{2}))?$/i);
  if (offset && +offset[2] <= 14) return offsetPlace(offset[1] === '+' ? '+' : '-', +offset[2], +(offset[3] ?? 0));
  if (text.includes('/')) {
    const zone = text.trim().replace(/ /g, '_').toLowerCase();
    const alias = Object.keys(zones.aliases).find((a) => a.toLowerCase() === zone);
    return alias ? placeForZone(alias) : PLACES.find((p) => p.zone.toLowerCase() === zone);
  }
  return lookupPhrase(text, [])[0] ?? (text.includes(',') ? lookupPhrase(text.split(',')[0], [])[0] : undefined);
}

export function searchPlaces(query: string, limit = 8): Place[] {
  const q = plain(query);
  if (!q) return ['London', 'Paris', 'Dubai', 'Mumbai', 'Singapore', 'Tokyo', 'Sydney', 'San Francisco'].flatMap((c) => placeByCity(c) ?? []);
  const direct = lookupPhrase(q, []);
  const scored = PLACES.map((p) => {
    const city = plain(p.city), country = plain(p.country);
    const score = city === q ? 0 : city.startsWith(q) ? 1 : country.startsWith(q) ? 2 : city.includes(` ${q}`) ? 3 : p.zone.toLowerCase().includes(q) ? 4 : 9;
    return { p, score };
  }).filter((s) => s.score < 9).sort((a, b) => a.score - b.score).map((s) => s.p);
  return [...new Map([...direct, ...scored].map((p) => [p.id, p])).values()].slice(0, limit);
}
