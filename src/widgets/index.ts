import type { ComponentType } from 'react';
import type { Cols, WidgetInstance, WidgetType } from '../board-context';
import { nameOf, type Place } from '../lib/places';
import type { Zoned } from '../lib/time';
import { AddTimeWidget } from './add-time';
import { BetweenWidget } from './between';
import { ClockWidget } from './clock';
import { ClockChangesWidget } from './clock-changes';
import { ConvertWidget } from './convert';
import { CountdownWidget } from './countdown';
import { DaysOffWidget } from './days-off';
import { QuickDatesWidget } from './quick-dates';
import { SharedDayWidget } from './shared-day';
import { TimestampWidget } from './timestamp';

export interface WidgetSpec {
  title: string;
  /** One line for the "Add widget" list. */
  about: string;
  /** Usual and narrowest width on the desktop (12), tablet (6) and phone (2) grids. */
  w: Record<Cols, number>;
  min: Record<Cols, number>;
  /** Can be on the board more than once. */
  many?: boolean;
  /** Everything else starts folded on a phone. */
  openOnPhone?: boolean;
  /** What a new one starts with. */
  create?: (now: Zoned) => Record<string, unknown>;
  Widget: ComponentType;
}

/**
 * Every widget there is. To add one, write a component that renders <Widget title summary>,
 * give it a line here, and add its name to WidgetType. It then shows up under "Add widget".
 */
export const WIDGETS: Record<WidgetType, WidgetSpec> = {
  convert: {
    title: 'What did they say?', about: 'Turn “3pm Tuesday London” into your time.',
    w: { 12: 8, 6: 6, 2: 2 }, min: { 12: 4, 6: 3, 2: 2 }, openOnPhone: true, Widget: ConvertWidget,
  },
  clock: {
    title: 'Clock', about: 'The time in one place, and whether they’re at work.', many: true,
    w: { 12: 3, 6: 2, 2: 1 }, min: { 12: 2, 6: 2, 2: 1 }, Widget: ClockWidget,
  },
  'add-time': {
    title: 'Add or subtract time', about: 'What date is 2 weeks or 10 business days away.', many: true,
    w: { 12: 4, 6: 3, 2: 2 }, min: { 12: 3, 6: 3, 2: 2 }, Widget: AddTimeWidget,
  },
  between: {
    title: 'Time between two dates', about: 'How long it is, in hours and business days.', many: true,
    w: { 12: 6, 6: 3, 2: 2 }, min: { 12: 3, 6: 3, 2: 2 }, Widget: BetweenWidget,
  },
  'shared-day': {
    title: 'Shared working hours', about: 'When everyone is at work, with a slider to try times.',
    w: { 12: 8, 6: 6, 2: 2 }, min: { 12: 4, 6: 3, 2: 2 }, Widget: SharedDayWidget,
  },
  'clock-changes': {
    title: 'When the gap changes', about: 'Daylight saving dates that shift your time difference.',
    w: { 12: 4, 6: 3, 2: 2 }, min: { 12: 3, 6: 2, 2: 2 }, Widget: ClockChangesWidget,
  },
  'days-off': {
    title: 'Days off coming up', about: 'Public holidays wherever your clocks are.',
    w: { 12: 6, 6: 3, 2: 2 }, min: { 12: 3, 6: 2, 2: 2 }, Widget: DaysOffWidget,
  },
  'quick-dates': {
    title: 'Quick dates', about: '1 week, 30 days, end of quarter and so on, all at once.',
    w: { 12: 4, 6: 3, 2: 2 }, min: { 12: 3, 6: 2, 2: 2 }, Widget: QuickDatesWidget,
  },
  countdown: {
    title: 'Countdown', about: 'Days and business days left until a date you name.', many: true,
    w: { 12: 3, 6: 2, 2: 2 }, min: { 12: 2, 6: 2, 2: 1 },
    create: (now) => ({ date: now.toPlainDate().add({ days: 30 }).toString() }), Widget: CountdownWidget,
  },
  timestamp: {
    title: 'Timestamps', about: 'Read a Unix or ISO time, or copy the moment on show as one.',
    w: { 12: 4, 6: 3, 2: 2 }, min: { 12: 3, 6: 2, 2: 2 }, Widget: TimestampWidget,
  },
};

export const COLS: Cols[] = [12, 6, 2];

export const isFolded = (w: WidgetInstance, cols: Cols) =>
  w.folded?.[cols] ?? (cols === 2 ? !WIDGETS[w.type].openOnPhone : !!w.collapsed);

export const placeOf = (w: WidgetInstance) => w.data?.place as Place;

export function widgetName(w: WidgetInstance) {
  if (w.type === 'clock') return nameOf(placeOf(w));
  if (w.type === 'countdown' && w.data?.name) return String(w.data.name);
  return WIDGETS[w.type].title;
}

export const newId = (type: WidgetType) => `${type}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const clockFor = (place: Place): WidgetInstance => ({ id: newId('clock'), type: 'clock', data: { place } });

/** Reuses widgets that are already on the board, so resetting moves them home instead of swapping them out. */
export function usualBoard(places: Place[], current: WidgetInstance[] = []): WidgetInstance[] {
  const one = (type: WidgetType): WidgetInstance => {
    const { id, data } = current.find((w) => w.type === type) ?? { id: newId(type) };
    return { id, type, data };
  };
  const clocks = current.filter((w) => w.type === 'clock').map(({ id, type, data }) => ({ id, type, data }));
  return [
    one('convert'), one('add-time'),
    ...(clocks.length ? clocks : places.map(clockFor)),
    one('shared-day'), one('clock-changes'),
    one('between'), one('days-off'),
  ];
}
