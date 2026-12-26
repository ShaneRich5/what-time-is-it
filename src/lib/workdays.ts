import data from 'virtual:holidays';
import { REGION_NAMES, type Place } from './places';
import { Temporal, type PlainDate } from './time';

export const HOLIDAY_YEARS = { from: data.from, to: data.to };

const calendars = new Map<string, Map<number, string>>();

function calendar(region: string) {
  let days = calendars.get(region);
  if (!days) {
    days = new Map();
    const source = data.regions[region] ?? data.regions[region.split('-')[0]] ?? {};
    for (const [name, dates] of Object.entries(source)) {
      for (const d of dates) if (!days.has(d)) days.set(d, name);
    }
    calendars.set(region, days);
  }
  return days;
}

/** Some countries have no calendar upstream (Qatar and Kuwait, for example), so only weekends are known. */
export const hasCalendar = (region: string) => calendar(region).size > 0;

const key = (d: { year: number; month: number; day: number }) => d.year * 10_000 + d.month * 100 + d.day;

export const holidayOn = (d: { year: number; month: number; day: number }, region: string) =>
  region ? calendar(region).get(key(d)) : undefined;

/** ISO weekdays, Monday is 1. Anywhere not listed has a Saturday and Sunday weekend. */
const WEEKENDS: Record<string, number[]> = { NP: [6], IR: [5], BN: [5, 7] };
for (const c of ['BH', 'BD', 'DZ', 'EG', 'IQ', 'IL', 'JO', 'KW', 'LY', 'MV', 'OM', 'PS', 'QA', 'SA', 'SD', 'SY', 'YE']) WEEKENDS[c] = [5, 6];

export const isWeekend = (d: { dayOfWeek: number }, region: string) =>
  (WEEKENDS[region.split('-')[0]] ?? [6, 7]).includes(d.dayOfWeek);

export interface Region { code: string; name: string }

export function regionsOf(places: Place[]): Region[] {
  const seen = new Map<string, Region>();
  for (const p of places) if (p.region && !seen.has(p.region)) seen.set(p.region, { code: p.region, name: REGION_NAMES[p.region] ?? p.country });
  return [...seen.values()];
}

export interface DayOff { date: PlainDate; kind: 'weekend' | 'holiday'; name: string; region: string }

/** Why a date is not a working day in any of these regions, or undefined if it is one everywhere. */
export function dayOff(date: PlainDate, regions: string[]): DayOff | undefined {
  const list = regions.length ? regions : [''];
  for (const region of list) if (isWeekend(date, region)) return { date, kind: 'weekend', name: 'Weekend', region };
  for (const region of list) {
    const name = holidayOn(date, region);
    if (name) return { date, kind: 'holiday', name, region };
  }
}

/** Counts from the day after `start`, so 1 business day from Friday is Monday. */
export function addBusinessDays(start: PlainDate, count: number, regions: string[]) {
  const step = count < 0 ? -1 : 1;
  const skipped: DayOff[] = [];
  let date = start;
  let left = Math.min(Math.abs(Math.trunc(count)), 5000);
  while (left > 0) {
    date = date.add({ days: step });
    const off = dayOff(date, regions);
    if (off) skipped.push(off);
    else left--;
  }
  return { date, skipped };
}

/** The same date if it is a working day, otherwise the next one. */
export function nextWorkday(date: PlainDate, regions: string[], step: 1 | -1 = 1) {
  const skipped: DayOff[] = [];
  for (let off = dayOff(date, regions); off && skipped.length < 30; off = dayOff(date, regions)) {
    skipped.push(off);
    date = date.add({ days: step });
  }
  return { date, skipped };
}

/** The reverse of addBusinessDays: the start day is not counted, the end day is. */
export function businessDaysBetween(start: PlainDate, end: PlainDate, regions: string[]) {
  const back = Temporal.PlainDate.compare(end, start) < 0;
  let [from, to] = back ? [end, start] : [start, end];
  const skipped: DayOff[] = [];
  let count = 0;
  const cap = from.add({ years: 15 });
  if (Temporal.PlainDate.compare(to, cap) > 0) to = cap;
  while (Temporal.PlainDate.compare(from, to) < 0) {
    from = from.add({ days: 1 });
    const off = dayOff(from, regions);
    if (off) skipped.push(off);
    else count++;
  }
  return { count: back ? -count : count, skipped };
}

export function upcomingHolidays(regions: Region[], from: PlainDate, days: number) {
  const out: { date: PlainDate; items: { name: string; region: Region }[] }[] = [];
  for (let i = 0; i <= days; i++) {
    const date = from.add({ days: i });
    const items = regions.flatMap((region) => {
      const name = holidayOn(date, region.code);
      return name && !isWeekend(date, region.code) ? [{ name, region }] : [];
    });
    if (items.length) out.push({ date, items });
  }
  return out;
}
