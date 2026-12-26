import { nameOf, type Place } from './places';
import { formatLength, formatTime, inZone, type Instant, type PlainDate, type Sky, skyAt } from './time';
import { dayOff, type DayOff } from './workdays';

export const WAKE = 7;
export const SLEEP = 22;
export const STEP = 15;

export interface Hours { workStart: number; workEnd: number }

export type Presence = 'work' | 'off' | 'awake' | 'asleep';

export function presence(at: Instant, place: Place, { workStart, workEnd }: Hours) {
  const local = inZone(at, place.zone);
  const hour = local.hour + local.minute / 60;
  const off = dayOff(local.toPlainDate(), [place.region]);
  const state: Presence = hour < WAKE || hour >= SLEEP ? 'asleep' : hour < workStart || hour >= workEnd ? 'awake' : off ? 'off' : 'work';
  return { local, hour, off, state };
}

/** One short line on whether it's a good time to write to someone. */
export function describePresence(at: Instant, place: Place, hours: Hours, hour12: boolean) {
  const { state, hour, off } = presence(at, place, hours);
  if (off?.kind === 'holiday') return `Day off: ${off.name}`;
  if (state === 'asleep') return 'Probably asleep';
  if (off) return 'Weekend';
  if (state === 'work') return `At work until ${formatTime({ hour: hours.workEnd, minute: 0 }, hour12)}`;
  return hour < hours.workStart ? `Starts work in ${formatLength((hours.workStart - hour) * 60)}` : 'Done for the day';
}

export interface Span { from: number; to: number }
export interface Row { place: Place; skies: (Span & { sky: Sky })[]; work: (Span & { off?: DayOff })[] }
export interface DayPlan {
  minutes: number;
  rows: Row[];
  shared: Span[];
  awake: Span[];
  /** The most people at work together while you are awake. */
  most: { count: number; spans: Span[] };
}

function spans<T>(values: T[], step: number): (Span & { value: T })[] {
  const out: (Span & { value: T })[] = [];
  values.forEach((value, i) => {
    const last = out[out.length - 1];
    if (last && last.value === value) last.to = (i + 1) * step;
    else out.push({ from: i * step, to: (i + 1) * step, value });
  });
  return out;
}

/** One calendar day at home, seen from every place on the board. */
export function planDay(date: PlainDate, home: Place, places: Place[], hours: Hours): DayPlan {
  const start = date.toZonedDateTime(home.zone);
  const minutes = Math.round((date.add({ days: 1 }).toZonedDateTime(home.zone).epochMilliseconds - start.epochMilliseconds) / 60_000);
  const at = Array.from({ length: Math.ceil(minutes / STEP) }, (_, i) => start.toInstant().add({ minutes: i * STEP }));
  const offs = new Map<string, DayOff>();
  const seen = [home, ...places].map((place) => at.map((t) => {
    const p = presence(t, place, hours);
    if (p.off) offs.set(`${place.id}${p.local.toPlainDate()}`, p.off);
    return { ...p, sky: skyAt(p.hour), key: p.state === 'work' ? 'work' : p.state === 'off' ? `${place.id}${p.local.toPlainDate()}` : '' };
  }));

  const rows = [home, ...places].map((place, r): Row => ({
    place,
    skies: spans(seen[r].map((s) => s.sky), STEP).map(({ value, ...span }) => ({ ...span, sky: value })),
    work: spans(seen[r].map((s) => s.key), STEP).filter((s) => s.value).map(({ value, ...span }) => ({ ...span, off: offs.get(value) })),
  }));
  const working = at.map((_, i) => seen.filter((row) => row[i].state === 'work').length);
  const whileUp = working.map((n, i) => (seen[0][i].state === 'asleep' ? 0 : n));
  const best = Math.max(...whileUp);
  const only = (values: boolean[]) => spans(values, STEP).filter((s) => s.value).map(({ from, to }) => ({ from, to }));
  return {
    minutes, rows,
    shared: only(working.map((n) => n === seen.length)),
    awake: only(at.map((_, i) => seen.every((row) => row[i].state !== 'asleep'))),
    most: { count: best, spans: only(whileUp.map((n) => n === best && n > 0)) },
  };
}

export function nextSharedDay(from: PlainDate, home: Place, places: Place[], hours: Hours, limit = 14) {
  for (let i = 1; i <= limit; i++) {
    const date = from.add({ days: i });
    if (planDay(date, home, places, hours).shared.length) return date;
  }
}

export const listNames = (places: Place[]) => new Intl.ListFormat('en').format(places.map(nameOf));
