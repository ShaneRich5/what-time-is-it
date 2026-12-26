import * as chrono from 'chrono-node';
import { lookupPhrase, offsetPlace, type Place } from './places';
import { inZone, prefersDayFirst, resolveWall, Temporal, type Instant, type Zoned } from './time';
import { addBusinessDays } from './workdays';

export interface AskContext {
  now: Instant;
  home: Place;
  /** Used when the text doesn't name a place. */
  them: Place;
  saved: Place[];
  workStart: number;
  workEnd: number;
  /** Set when the person picks another reading of an ambiguous abbreviation. */
  override?: Place;
}

export type AskResult =
  | { ok: false }
  | {
    ok: true;
    instant: Instant;
    /** The place whose clock the time was read on. */
    place: Place;
    /** True when the text said "my time" or similar. */
    mine: boolean;
    /** Other places the same abbreviation could mean. */
    alternatives: Place[];
    oddity: 'none' | 'skipped' | 'repeated';
    assumedTime: boolean;
    assumedDay: boolean;
  };

const MINE = /\b(?:in )?(?:my time(?:zone)?|my end|our time|local time|for me|here)\b/i;
const OFFSET = /\b(?:utc|gmt)\s*([+\-−])\s*(\d{1,2})(?::?(\d{2}))?\b/i;
const RELATIVE = /^(?:in\s+)?(an?|\d+(?:\.\d+)?)\s*(business|working|work|week)?\s*(minutes?|mins?|hours?|hrs?|h|days?|weeks?|wks?|months?|years?)\s*(?:from now|from today|later|(ago))?$/i;
/** Date words that are also places or abbreviations somewhere. */
const DATE_WORDS = new Set('jan feb mar march apr april may jun june jul july aug august sep sept oct nov dec mon tue tues wed thu thur fri sat sun am pm at on in the to of a an now today tomorrow tonight noon midnight next last this day date time week eod cob'.split(' '));

/** Finds the longest run of words that names a place, preferring the one furthest along. */
function findPlace(text: string, saved: Place[]) {
  const words = [...text.matchAll(/[\p{L}\p{M}\d.'’&-]+/gu)].map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length }));
  for (let size = Math.min(5, words.length); size > 0; size--) {
    for (let i = words.length - size; i >= 0; i--) {
      const start = words[i].start, end = words[i + size - 1].end;
      const phrase = text.slice(start, end).replace(/[.']+$/, '');
      if (size === 1 && (DATE_WORDS.has(phrase.toLowerCase()) || /^\d/.test(phrase))) continue;
      const places = lookupPhrase(phrase.replace(/['’]s$/, ''), saved);
      if (places.length) return { places, start, end };
    }
  }
}

export function ask(input: string, context: AskContext): AskResult {
  const { now, home, them, saved, override } = context;
  let text = input.trim();
  if (!text) return { ok: false };

  let place: Place | undefined;
  let mine = false;
  let alternatives: Place[] = [];

  const offset = text.match(OFFSET);
  if (offset && +offset[2] <= 14) {
    place = offsetPlace(offset[1] === '+' ? '+' : '-', +offset[2], +(offset[3] ?? 0));
    text = text.replace(offset[0], ' ');
  } else {
    const found = findPlace(text, saved);
    if (found) {
      place = override && found.places.some((p) => p.id === override.id) ? override : found.places[0];
      alternatives = found.places.filter((p) => p.id !== place!.id);
      text = `${text.slice(0, found.start)} ${text.slice(found.end)}`;
    } else if (MINE.test(text)) {
      place = home;
      mine = true;
      text = text.replace(MINE, ' ');
    }
  }
  // "2 weeks from now" is about your day; "3pm Tuesday" is something they said.
  text = text.replace(/\b(?:time|(?:in|at|for|on|by)\s*$)/gi, ' ').replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '').replace(/\s(?:in|at|for|on|by)$/i, '');

  const relative = text.match(RELATIVE);
  if (relative) {
    const on = place ?? home;
    const amount = (/^an?$/i.test(relative[1]) ? 1 : +relative[1]) * (relative[4] ? -1 : 1);
    const unit = relative[3].toLowerCase();
    const start = inZone(now, on.zone);
    let end: Zoned;
    if (relative[2]) {
      if (!/^(d|w)/.test(unit)) return { ok: false };
      const days = Math.round(amount * (unit.startsWith('w') ? 5 : 1));
      end = addBusinessDays(start.toPlainDate(), days, [on.region]).date.toZonedDateTime({ timeZone: on.zone, plainTime: start.toPlainTime() });
    } else if (unit.startsWith('h')) end = start.add({ minutes: Math.round(amount * 60) });
    else if (/^min/.test(unit)) end = start.add({ minutes: Math.round(amount) });
    else {
      const whole = Math.round(amount);
      end = start.add(unit.startsWith('d') ? { days: whole } : unit.startsWith('w') ? { weeks: whole } : unit.startsWith('mo') ? { months: whole } : { years: whole });
    }
    return { ok: true, instant: end.toInstant(), place: on, mine: mine || !place, alternatives, oddity: 'none', assumedTime: false, assumedDay: false };
  }

  const on = place ?? them;
  text = text.replace(/\b(?:eod|cob|end of (?:the )?day|close of (?:business|play))\b/i, `${context.workEnd}:00`)
    .replace(/\b(\d{1,2})\.(\d{2})\s*(am|pm)?\b/i, '$1:$2$3')
    .replace(/^(\d{1,2})$/, '$1:00')
    // Chrono reads "2pm Jan 5" but not "14:00 Jan 5" unless there is an "on".
    .replace(/(\d:\d{2})\s+(?=(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))/i, '$1 on ');
  if (/^now$/i.test(text) || (!text && place)) {
    return { ok: true, instant: now, place: on, mine, alternatives, oddity: 'none', assumedTime: false, assumedDay: false };
  }

  // Chrono reads words against a reference date, so hand it the wall clock in that place.
  const wall = inZone(now, on.zone);
  const reference = new Date(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute);
  const parser = prefersDayFirst ? chrono.en.GB : chrono.en.casual;
  const [hit] = parser.parse(text, reference, { forwardDate: true });
  if (!hit) return { ok: false };

  const c = hit.start;
  const assumedTime = !c.isCertain('hour') && !/\b(?:morning|noon|afternoon|evening|night|midnight|tonight)\b/i.test(text);
  const assumedDay = !c.isCertain('day') && !c.isCertain('weekday') && !/\b(?:today|tonight|tomorrow|yesterday|morning|afternoon|evening)\b/i.test(text);
  const { instant, oddity } = resolveWall(new Temporal.PlainDateTime(
    c.get('year')!, c.get('month')!, c.get('day')!,
    assumedTime ? context.workStart : c.get('hour')!, assumedTime ? 0 : c.get('minute') ?? 0,
  ), on.zone);
  return { ok: true, instant, place: on, mine, alternatives, oddity, assumedTime, assumedDay };
}
