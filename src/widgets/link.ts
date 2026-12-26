import type { Settings, WidgetInstance, WidgetType } from '../board-context';
import type { LinkedBoard, LinkWidget } from '../lib/board-link';
import { deviceZone } from '../lib/home';
import { findPlace, nameOf, placeForZone, REGION_NAMES, type Place } from '../lib/places';
import { resolveWall, Temporal, type Instant } from '../lib/time';
import { clockFor, newId, placeOf, WIDGETS } from '.';

const TYPES: Record<LinkWidget, WidgetType> = {
  converter: 'convert', 'add-time': 'add-time', clocks: 'clock', clock: 'clock', countdowns: 'countdown', countdown: 'countdown',
  'shared-hours': 'shared-day', 'gap-changes': 'clock-changes', between: 'between', holidays: 'days-off', 'quick-dates': 'quick-dates', timestamps: 'timestamp',
};

/** A tidy board for whatever the link has in it, when it doesn't say which widgets to use. */
function usualWidgets(clocks: number, countdowns: number): LinkedBoard['widgets'] {
  const row = countdowns === 1
    ? [{ widget: 'countdown', columns: 4 }, { widget: 'between', columns: 4 }, { widget: 'holidays', columns: 4 }]
    : [...Array.from({ length: countdowns }, () => ({ widget: 'countdown', columns: countdowns === 2 ? 6 : countdowns % 3 ? 3 : 4 })), { widget: 'between' }, { widget: 'holidays' }];
  return [
    { widget: 'converter' }, { widget: 'add-time' }, { widget: 'clocks' },
    ...(clocks ? [{ widget: 'shared-hours' }, { widget: 'gap-changes' }] : []),
    ...row,
  ] as LinkedBoard['widgets'];
}

/** Turns a link into a board. `mine` fills in whatever the link leaves out. */
export function openBoard(link: LinkedBoard, mine: Settings): { settings: Settings; at: Instant | null; problems: string[] } {
  const problems = [...link.problems];
  const find = (text: string) => {
    const place = findPlace(text);
    if (!place) problems.push(`Couldn't find “${text}”, so it was left out.`);
    return place;
  };

  const picked = link.home ? find(link.home) : undefined;
  const home = picked ?? mine.home;
  const homePicked = picked ? picked.zone !== placeForZone(deviceZone()).zone : mine.homePicked;

  const clocks = link.clocks.flatMap(({ place, name }): Place[] => {
    const found = find(place);
    return found ? [{ ...found, label: name }] : [];
  });
  const countdowns = [...link.countdowns];
  const waiting = [...clocks];

  const widgets: WidgetInstance[] = [];
  for (const { widget, columns, folded } of link.widgets.length ? link.widgets : usualWidgets(clocks.length, countdowns.length)) {
    const type = TYPES[widget];
    const spec = WIDGETS[type];
    const look: Partial<WidgetInstance> = {
      ...(columns && { size: { 12: { w: Math.max(spec.min[12], columns) }, 6: { w: Math.min(6, Math.max(spec.min[6], Math.round(columns / 2))) } } }),
      ...(folded && { folded: { 12: true, 6: true } }),
    };
    if (type === 'clock') {
      for (const place of waiting.splice(0, widget === 'clocks' ? waiting.length : 1)) widgets.push({ ...clockFor(place), ...look });
    } else if (type === 'countdown') {
      for (const data of countdowns.splice(0, widget === 'countdowns' ? countdowns.length : 1)) widgets.push({ id: newId(type), type, data, ...look });
    } else if (spec.many || !widgets.some((w) => w.type === type)) {
      widgets.push({ id: newId(type), type, ...look });
    }
  }
  // Anything the widget list forgot still gets a spot.
  if (waiting.length) {
    const last = widgets.findLastIndex((w) => w.type === 'clock');
    const after = last >= 0 ? last : widgets.findIndex((w) => w.type === 'convert');
    widgets.splice(after + 1, 0, ...waiting.map(clockFor));
  }
  for (const data of countdowns) widgets.push({ id: newId('countdown'), type: 'countdown', data });

  const regions = link.businessDays.flatMap((country) => find(country)?.region || []);
  const compare = link.compare ? find(link.compare) : undefined;
  // Prefer the clock on the board, which may carry a client's name.
  const them = clocks.find((p) => p.id === compare?.id) || compare || clocks.find((p) => p.zone !== home.zone) || (mine.them.zone !== home.zone ? mine.them : mine.home);

  let at: Instant | null = null;
  if (link.at) {
    try {
      at = /(?:z|[+-]\d{2}:?\d{2})$/i.test(link.at) ? Temporal.Instant.from(link.at) : resolveWall(Temporal.PlainDateTime.from(link.at), home.zone).instant;
    } catch {
      problems.push(`Couldn't read the time “${link.at}”, so the board shows now.`);
    }
  }
  return {
    settings: {
      ...mine, home, homePicked, them, widgets, sittingOut: [],
      regions: regions.length ? [...new Set(regions)] : home.region ? [home.region] : [],
      hour12: link.hour12 ?? mine.hour12,
      workStart: link.hours?.[0] ?? mine.workStart,
      workEnd: link.hours?.[1] ?? mine.workEnd,
    },
    at,
    problems,
  };
}

/**
 * Describes a board so it can go in a link. Your own city never goes in, so everyone who opens it sees
 * their own time. Names only go in when asked for.
 */
export function describeBoard(board: Settings, { at, names }: { at: Instant | null; names: boolean }): Omit<LinkedBoard, 'problems'> {
  const say = (place: Place) => (findPlace(place.city)?.id === place.id ? { place: place.city } : { place: place.zone, name: place.city });
  const clocks = board.widgets.filter((w) => w.type === 'clock');
  const plainRun = (type: WidgetType) => {
    const all = board.widgets.filter((w) => w.type === type);
    const first = board.widgets.findIndex((w) => w.type === type);
    return all.every((w, i) => board.widgets[first + i] === w && !w.size?.[12]?.w && !w.folded?.[12]);
  };
  const together: Partial<Record<WidgetType, LinkWidget>> = {
    ...(plainRun('clock') && { clock: 'clocks' }), ...(plainRun('countdown') && { countdown: 'countdowns' }),
  };
  const word = (type: WidgetType) => (Object.keys(TYPES) as LinkWidget[]).find((k) => TYPES[k] === type && !['clocks', 'countdowns'].includes(k))!;
  const regionName = (code: string) => REGION_NAMES[code]?.replace(/ \(.*/, '') ?? board.widgets.filter((w) => w.type === 'clock').map(placeOf).concat(board.home).find((p) => p.region === code)?.country;

  return {
    compare: say(board.them).place,
    clocks: clocks.map((w) => {
      const place = placeOf(w);
      const plain = say(place);
      return names && place.label?.trim() ? { place: plain.place, name: nameOf(place) } : plain;
    }),
    countdowns: board.widgets.filter((w) => w.type === 'countdown').map((w) => ({ name: names ? String(w.data?.name ?? '') : '', date: String(w.data?.date) })),
    widgets: board.widgets.flatMap((w, i) => {
      const group = together[w.type];
      if (group) return board.widgets.findIndex((o) => o.type === w.type) === i ? [{ widget: group }] : [];
      return [{ widget: word(w.type), columns: w.size?.[12]?.w, folded: w.folded?.[12] || undefined }];
    }),
    // The default is wherever the person opening it is, so only mention countries when there's a choice to keep.
    businessDays: board.regions.length === 1 && board.regions[0] === board.home.region ? [] : board.regions.flatMap((r) => regionName(r) ?? []),
    hours: [board.workStart, board.workEnd],
    at: at?.toString({ smallestUnit: 'minute' }),
  };
}

export const hasNames = (board: Settings) => board.widgets.some((w) => (w.type === 'clock' && placeOf(w).label?.trim()) || (w.type === 'countdown' && w.data?.name));
