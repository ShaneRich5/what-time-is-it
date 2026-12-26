import type { Settings } from '../board-context';
import { placeForZone, type Place } from './places';

export const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

type HomeSettings = Pick<Settings, 'home' | 'homePicked' | 'them' | 'regions'>;

/** Everything that has to change together when you're somewhere else. */
export function moveHome(from: HomeSettings, place: Place, homePicked: boolean): HomeSettings {
  const home = { ...place, label: undefined };
  return {
    home,
    homePicked,
    // Moving to the place you were converting from would compare it with itself, so compare with where you were.
    them: from.them.zone === home.zone && from.home.zone !== home.zone ? from.home : from.them,
    // Business days follow you, and any other countries you picked stay.
    regions: [...new Set(from.regions.map((r) => (r === from.home.region ? home.region : r)))].filter(Boolean),
  };
}

/** Where you are: what you picked, or else whatever the device says today, even if that changed since last time. */
export function currentHome(saved: Omit<HomeSettings, 'homePicked'> & { homePicked?: boolean }, zone: string): HomeSettings {
  const device = placeForZone(zone);
  const picked = saved.homePicked ?? saved.home.id !== device.id;
  if (picked || saved.home.zone === device.zone) return { ...saved, homePicked: picked };
  return moveHome({ ...saved, homePicked: false }, device, false);
}
