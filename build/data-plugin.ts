import { createRequire } from 'node:module';
import type { Plugin } from 'vite';
import { rawTimeZones } from '@vvo/tzdb';

const require = createRequire(import.meta.url);
const Holidays = require('date-holidays');

/**
 * The full holiday library is about 1.5 MB, so it only runs at build time.
 * The app gets two small generated modules instead:
 *   virtual:zones     every timezone with its country and main cities
 *   virtual:holidays  public holidays from last year to five years ahead
 * Each build moves the window forward and picks up corrections from upstream.
 */

/** Cities people actually say that the timezone database leaves out. */
const EXTRA_CITIES: Record<string, string[]> = {
  'America/New_York': ['Boston', 'Washington DC', 'Atlanta', 'Miami', 'Philadelphia', 'Charlotte', 'Orlando', 'Pittsburgh'],
  'America/Detroit': ['Detroit'],
  'America/Chicago': ['Austin', 'Dallas', 'Houston', 'Minneapolis', 'Nashville', 'New Orleans', 'Milwaukee', 'Kansas City'],
  'America/Denver': ['Denver', 'Salt Lake City', 'Boulder'],
  'America/Los_Angeles': ['San Francisco', 'Seattle', 'San Diego', 'Portland', 'Las Vegas', 'Palo Alto', 'Sacramento'],
  'America/Toronto': ['Toronto', 'Montreal', 'Ottawa', 'Quebec City'],
  'America/Vancouver': ['Vancouver', 'Victoria'],
  'America/Edmonton': ['Calgary', 'Edmonton'],
  'Europe/London': ['Manchester', 'Edinburgh', 'Glasgow', 'Belfast', 'Cardiff', 'Bristol', 'Leeds'],
  'Europe/Berlin': ['Munich', 'Frankfurt', 'Cologne', 'Stuttgart', 'Düsseldorf'],
  'Europe/Paris': ['Lyon', 'Toulouse', 'Bordeaux'],
  'Europe/Zurich': ['Zurich', 'Geneva', 'Basel', 'Bern'],
  'Europe/Amsterdam': ['Amsterdam', 'Rotterdam', 'The Hague', 'Eindhoven'],
  'Europe/Dublin': ['Dublin', 'Cork'],
  'Europe/Lisbon': ['Lisbon', 'Porto'],
  'Asia/Dubai': ['Abu Dhabi'],
  'Asia/Kolkata': ['Chennai', 'Pune', 'Kolkata', 'New Delhi'],
  'Asia/Shanghai': ['Shenzhen', 'Hangzhou'],
  'Asia/Jerusalem': ['Tel Aviv', 'Haifa'],
  'Asia/Tokyo': ['Osaka', 'Kyoto'],
  'Asia/Ho_Chi_Minh': ['Hanoi'],
  'Australia/Sydney': ['Canberra'],
};

/** Listed upstream as public holidays, but offices are open (or it is a half day for some staff). */
const NOT_DAYS_OFF: Record<string, RegExp> = {
  CN: /Women|Youth Day|Children|Army Day|New Year's Eve/,
  AE: /Laylat|First day of Ramadan/,
  BR: /Election Day/,
};

/** Countries where the national list misses days most offices take. */
const SUBREGIONS = [
  'GB-ENG', 'GB-SCT', 'GB-NIR',
  'CA-ON', 'CA-QC', 'CA-BC', 'CA-AB',
  'AU-NSW', 'AU-VIC', 'AU-QLD', 'AU-WA', 'AU-SA',
];

function zones() {
  const list = rawTimeZones.map((z) => {
    const extra = EXTRA_CITIES[z.name] ?? [];
    const own = z.name.split('/').pop()!.replace(/_/g, ' ');
    const cities = [...new Set([...z.mainCities.map((c) => (c === 'New York City' ? own : c)), ...extra])]
      .filter((c) => !['Brooklyn', 'Queens'].includes(c));
    // Lead with the city the zone is named after, when it is a real city in the list.
    const lead = cities.find((c) => c.toLowerCase() === own.toLowerCase());
    if (lead) cities.splice(0, 0, ...cities.splice(cities.indexOf(lead), 1));
    return [z.name, z.countryCode, z.countryName, cities];
  });
  const aliases: Record<string, string> = {};
  for (const z of rawTimeZones) for (const g of z.group) if (g !== z.name) aliases[g] = z.name;
  return { list, aliases };
}

function holidays() {
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 7 }, (_, i) => thisYear - 1 + i);
  const countries = [...new Set(rawTimeZones.map((z) => z.countryCode))];
  const regions: Record<string, Record<string, number[]>> = {};

  for (const code of [...countries, ...SUBREGIONS]) {
    const [country, state] = code.split('-');
    const calendar = new Holidays();
    if (!calendar.init(country, state)) continue;
    calendar.setLanguages('en');
    const byName: Record<string, number[]> = {};
    for (const year of years) {
      for (const h of calendar.getHolidays(year)) {
        if (h.type !== 'public' || NOT_DAYS_OFF[country]?.test(h.name)) continue;
        let name = h.name.replace(/ \(substitute day\)/, ' (observed)');
        if (country === 'US') name = name.replace('Labour', 'Labor');
        // Some holidays run for several days, so list every day they cover.
        const length = Math.max(1, Math.round((+h.end - +h.start) / 86_400_000));
        const first = Date.UTC(+h.date.slice(0, 4), +h.date.slice(5, 7) - 1, +h.date.slice(8, 10));
        for (let i = 0; i < length; i++) {
          const day = +new Date(first + i * 86_400_000).toISOString().slice(0, 10).replace(/-/g, '');
          const days = (byName[name] ??= []);
          if (!days.includes(day)) days.push(day);
        }
      }
    }
    if (Object.keys(byName).length) regions[code] = byName;
  }
  return { from: years[0], to: years[years.length - 1], regions };
}

export function dataPlugin(): Plugin {
  const modules: Record<string, () => unknown> = {
    'virtual:zones': zones,
    'virtual:holidays': holidays,
  };
  return {
    name: 'timestack-data',
    resolveId: (id) => (id in modules ? '\0' + id : undefined),
    load(id) {
      const make = id.startsWith('\0virtual:') ? modules[id.slice(1)] : undefined;
      return make && `export default JSON.parse(${JSON.stringify(JSON.stringify(make()))})`;
    },
  };
}
