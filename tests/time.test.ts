import { describe, expect, it } from 'vitest';
import { ask, type AskContext } from '../src/lib/ask';
import { describePresence, planDay } from '../src/lib/day';
import { lookupPhrase, placeByCity, placeForZone, searchPlaces } from '../src/lib/places';
import { clockChanges, formatGap, gapMinutes, inZone, resolveWall, Temporal } from '../src/lib/time';
import { addBusinessDays, businessDaysBetween, holidayOn, nextWorkday, regionsOf } from '../src/lib/workdays';

const place = (city: string) => placeByCity(city)!;
const date = (s: string) => Temporal.PlainDate.from(s);
const now = Temporal.Instant.from('2026-12-24T22:26:00Z'); // Thu 5:26 PM in New York
const context: AskContext = { now, home: place('New York'), them: place('London'), saved: [], workStart: 9, workEnd: 17 };

/** What the text means on your clock (New York), as "2026-12-29 10:00". */
const mine = (text: string, extra: Partial<AskContext> = {}) => {
  const result = ask(text, { ...context, ...extra });
  return result.ok ? inZone(result.instant, 'America/New_York').toPlainDateTime().toString({ smallestUnit: 'minute' }).replace('T', ' ') : 'unread';
};

describe('gaps between places', () => {
  it('changes while only one side has moved its clocks', () => {
    const gap = (day: string) => gapMinutes(Temporal.Instant.from(`${day}T12:00:00Z`), 'America/New_York', 'Europe/London');
    expect(gap('2027-03-01')).toBe(300);
    expect(gap('2027-03-20')).toBe(240);
    expect(gap('2027-04-01')).toBe(300);
  });
  it('handles half and quarter hours', () => {
    expect(formatGap(gapMinutes(now, 'America/New_York', 'Asia/Kolkata'))).toBe('10 h 30 min ahead');
    expect(formatGap(gapMinutes(now, 'Asia/Kathmandu', 'UTC'))).toBe('5 h 45 min behind');
  });
  it('finds clock changes', () => {
    const changes = clockChanges('Europe/London', now, now.add({ hours: 24 * 365 }));
    expect(changes.map((c) => [c.at.toString().slice(0, 10), c.minutes])).toEqual([['2027-03-28', 60], ['2027-10-31', -60]]);
    expect(clockChanges('Asia/Tokyo', now, now.add({ hours: 24 * 365 }))).toEqual([]);
  });
  it('flags times that do not exist or happen twice', () => {
    const at = (s: string) => resolveWall(Temporal.PlainDateTime.from(s), 'America/New_York').oddity;
    expect(at('2027-03-14T02:30')).toBe('skipped');
    expect(at('2026-11-01T01:30')).toBe('repeated');
    expect(at('2026-12-24T12:00')).toBe('none');
  });
});

describe('reading what someone said', () => {
  it.each([
    ['3pm Tuesday London', '2026-12-29 10:00'],
    ['3pm Tuesday', '2026-12-29 10:00'],
    ['tuesday at 3pm in london', '2026-12-29 10:00'],
    ["Tuesday 15:00 London time", '2026-12-29 10:00'],
    ['9:30am tomorrow Tokyo', '2026-12-25 19:30'],
    ['noon Friday in Sydney', '2026-12-24 20:00'], // already Friday morning there
    ['14:00 Jan 5 London', '2027-01-05 09:00'],
    ['14:00 CET on 5 January', '2027-01-05 08:00'],
    ['Jan 5 at 2pm CET', '2027-01-05 08:00'],
    ['9am PT Monday', '2026-12-28 12:00'],
    ['4pm GMT+2 tomorrow', '2026-12-26 09:00'], // already past midnight there
    ['10:00 UTC-5:30 Jan 5', '2027-01-05 10:30'],
    ['9.30am Monday Mumbai', '2026-12-27 23:00'],
    ['EOD Tuesday San Francisco', '2026-12-29 20:00'],
    ['now in Tokyo', '2026-12-24 17:26'],
    ['3pm Monday my time', '2026-12-28 15:00'],
    ['2 weeks from now', '2027-01-07 17:26'],
    ['in 90 minutes', '2026-12-24 18:56'],
    ['3 days ago', '2026-12-21 17:26'],
    ['10 business days from now', '2027-01-11 17:26'],
    ['march 3 at 4pm UK', '2027-03-03 11:00'],
    ['8pm Sat Dubai', '2026-12-26 11:00'],
  ])('%s', (text, expected) => expect(mine(text)).toBe(expected));

  it('knows your own names for clients', () => {
    const saved = [{ ...place('Singapore'), label: 'Acme' }];
    expect(mine('10am Tuesday Acme', { saved })).toBe('2026-12-28 21:00');
  });
  it('offers other readings of ambiguous abbreviations', () => {
    const result = ask('3pm Tuesday IST', context);
    expect(result.ok && [result.place.city, ...result.alternatives.map((p) => p.city)]).toEqual(['Mumbai', 'Dublin', 'Jerusalem']);
    expect(mine('3pm Tuesday IST', { override: place('Dublin') })).toBe('2026-12-29 10:00');
  });
  it('says when it had to assume a time, and gives up on nonsense', () => {
    const result = ask('Tuesday London', context);
    expect(result.ok && result.assumedTime).toBe(true);
    expect(mine('Tuesday London')).toBe('2026-12-29 04:00');
    expect(mine('hello there')).toBe('unread');
  });
});

describe('business days', () => {
  it('skips weekends and holidays', () => {
    const { date: end, skipped } = addBusinessDays(date('2026-12-24'), 10, ['US']);
    // 28 29 30 31 | 4 5 6 7 8 | 11
    expect(end.toString()).toBe('2027-01-11');
    expect(skipped.filter((s) => s.kind === 'holiday').map((s) => s.name)).toEqual(['Christmas Day', 'New Year’s Day']);
  });
  it('waits for every country picked', () => {
    // Boxing Day is observed on Monday 28 December in England.
    expect(addBusinessDays(date('2026-12-24'), 1, ['US']).date.toString()).toBe('2026-12-28');
    expect(addBusinessDays(date('2026-12-24'), 1, ['US', 'GB-ENG']).date.toString()).toBe('2026-12-29');
  });
  it('goes backwards', () => expect(addBusinessDays(date('2026-12-28'), -1, ['US']).date.toString()).toBe('2026-12-24'));
  it('uses each country’s own weekend', () => {
    expect(addBusinessDays(date('2027-01-07'), 1, ['SA']).date.toString()).toBe('2027-01-10'); // Thu to Sun
    expect(addBusinessDays(date('2027-01-07'), 1, ['US']).date.toString()).toBe('2027-01-08');
  });
  it('counts between dates as the reverse of adding', () => {
    for (const n of [1, 7, 10, 42]) {
      const start = date('2026-12-24');
      const { date: end } = addBusinessDays(start, n, ['US', 'GB-ENG']);
      expect(businessDaysBetween(start, end, ['US', 'GB-ENG']).count).toBe(n);
      expect(businessDaysBetween(end, start, ['US', 'GB-ENG']).count).toBeLessThan(0);
    }
  });
  it('rolls a day off to the next working day', () => expect(nextWorkday(date('2026-12-25'), ['US']).date.toString()).toBe('2026-12-28'));
  it('has regional holidays', () => {
    expect(holidayOn(date('2027-08-30'), 'GB-ENG')).toMatch(/Summer/);
    expect(holidayOn(date('2027-02-06'), 'CN')).toBe('Spring Festival');
    expect(regionsOf([place('London'), place('Edinburgh'), place('Leeds')]).map((r) => r.name)).toEqual(['England', 'Scotland']);
  });
});

describe('the shared day', () => {
  const hours = { workStart: 9, workEnd: 17 };
  it('finds shared working hours', () => {
    const plan = planDay(date('2027-01-05'), place('New York'), [place('London')], hours);
    expect(plan.shared).toEqual([{ from: 9 * 60, to: 12 * 60 }]);
  });
  it('has none on a holiday', () => {
    expect(planDay(date('2026-12-28'), place('New York'), [place('London')], hours).shared).toEqual([]);
  });
  it('covers 23 and 25 hour days', () => {
    expect(planDay(date('2027-03-14'), place('New York'), [], hours).minutes).toBe(23 * 60);
    expect(planDay(date('2027-11-07'), place('New York'), [], hours).minutes).toBe(25 * 60);
  });
  it('describes people', () => {
    expect(describePresence(now, place('Sydney'), hours, true)).toBe('Day off: Christmas Day');
    expect(describePresence(now, place('London'), hours, true)).toBe('Probably asleep');
    expect(describePresence(now, place('San Francisco'), hours, true)).toBe('At work until 5:00 PM');
  });
});

describe('places', () => {
  it('searches cities, countries and nicknames', () => {
    expect(searchPlaces('bangalore')[0].city).toBe('Bengaluru');
    expect(searchPlaces('germ')[0].country).toBe('Germany');
    expect(searchPlaces('sf')[0].city).toBe('San Francisco');
    expect(lookupPhrase('UK', [])[0].city).toBe('London');
  });
  it('recognises old zone names', () => expect(placeForZone('Asia/Calcutta').zone).toBe('Asia/Kolkata'));
  it('picks the Sydney people mean', () => expect(place('Sydney').countryCode).toBe('AU'));
  it('names home after its zone', () => expect(placeForZone('America/New_York').city).toBe('New York'));
});
