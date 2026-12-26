import { describe, expect, it } from 'vitest';
import { currentHome, moveHome } from '../src/lib/home';
import { placeByCity, placeForZone } from '../src/lib/places';
import { Temporal, utcOffset, zoneName } from '../src/lib/time';

const place = (city: string) => placeByCity(city)!;
const newYork = { home: placeForZone('America/New_York'), homePicked: false, them: place('London'), regions: ['US', 'IN'] };

describe('your timezone', () => {
  it('takes your holiday calendar along and keeps the others', () => {
    expect(moveHome(newYork, place('Tokyo'), true)).toMatchObject({ homePicked: true, them: { city: 'London' }, regions: ['JP', 'IN'] });
  });
  it('compares with where you were when you move to the place you were converting', () => {
    expect(moveHome(newYork, place('London'), true).them.city).toBe('New York');
  });
  it('follows the device until you pick one', () => {
    expect(currentHome(newYork, 'Asia/Tokyo').home.city).toBe('Tokyo');
    expect(currentHome({ ...newYork, homePicked: true }, 'Asia/Tokyo').home.city).toBe('New York');
  });
  it('works out older boards, which never said', () => {
    const old = { ...newYork, homePicked: undefined };
    expect(currentHome(old, 'America/New_York').homePicked).toBe(false);
    expect(currentHome({ ...old, home: place('Boston') }, 'America/New_York')).toMatchObject({ homePicked: true, home: { city: 'Boston' } });
  });
  it('names timezones', () => {
    const now = Temporal.Instant.from('2026-12-25T08:00:00Z');
    expect(zoneName(now, 'America/New_York', 'long')).toBe('Eastern Standard Time');
    expect(zoneName(now, '+02:00', 'long')).toBeUndefined();
    expect(['America/New_York', 'Asia/Kolkata', 'UTC', 'America/St_Johns'].map((z) => utcOffset(now, z))).toEqual(['UTC−5', 'UTC+5:30', 'UTC', 'UTC−3:30']);
  });
});
