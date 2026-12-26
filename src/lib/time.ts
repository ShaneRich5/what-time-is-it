import { Temporal } from 'temporal-polyfill';

export { Temporal };
export type Instant = Temporal.Instant;
export type Zoned = Temporal.ZonedDateTime;
export type PlainDate = Temporal.PlainDate;

export const now = () => Temporal.Now.instant();
export const inZone = (at: Instant, zone: string): Zoned => at.toZonedDateTimeISO(zone);

/** Minutes that `to` is ahead of `from` at a given moment. Negative means behind. */
export function gapMinutes(at: Instant, from: string, to: string) {
  return (inZone(at, to).offsetNanoseconds - inZone(at, from).offsetNanoseconds) / 6e10;
}

export function formatLength(minutes: number) {
  const m = Math.abs(Math.round(minutes));
  const h = Math.floor(m / 60);
  return [h && `${h} h`, m % 60 && `${m % 60} min`].filter(Boolean).join(' ') || '0 min';
}

export function formatGap(minutes: number) {
  if (minutes === 0) return 'Same time';
  return `${formatLength(minutes)} ${minutes > 0 ? 'ahead' : 'behind'}`;
}

/** "+5 h", "−3 h 30", for tight spots. */
export function shortGap(minutes: number) {
  if (minutes === 0) return 'Same';
  return `${minutes > 0 ? '+' : '−'}${formatLength(minutes).replace(' min', '')}`;
}

/** What a wall-clock time in a zone really means, including the two hours a year when it is odd. */
export function resolveWall(wall: Temporal.PlainDateTime, zone: string) {
  const earlier = wall.toZonedDateTime(zone, { disambiguation: 'earlier' });
  const later = wall.toZonedDateTime(zone, { disambiguation: 'later' });
  const picked = wall.toZonedDateTime(zone);
  const oddity: 'none' | 'skipped' | 'repeated' = earlier.epochMilliseconds === later.epochMilliseconds
    ? 'none'
    : picked.toPlainDateTime().equals(wall) ? 'repeated' : 'skipped';
  return { instant: picked.toInstant(), oddity };
}

const locale = typeof navigator !== 'undefined' && navigator.language?.startsWith('en') ? navigator.language : 'en-US';

export const prefersDayFirst = !/^en(-US)?$/.test(locale);
export const prefersHour12 = new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hour12 ?? true;

export function formatTime(t: { hour: number; minute: number }, hour12: boolean) {
  const mm = String(t.minute).padStart(2, '0');
  if (!hour12) return `${String(t.hour).padStart(2, '0')}:${mm}`;
  return `${t.hour % 12 || 12}:${mm} ${t.hour < 12 ? 'AM' : 'PM'}`;
}

const formats = {
  short: new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }),
  long: new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }),
  full: new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
};

/** Months are always written as words, because 03/04 means two different days to two clients. */
export function formatDate(d: { year: number; month: number; day: number }, style: keyof typeof formats = 'short') {
  return formats[style].format(Date.UTC(d.year, d.month - 1, d.day));
}

/** "EST" or "Eastern Standard Time". Browsers give a bare offset where they know no name, which isn't one. */
export function zoneName(at: Instant, zone: string, style: 'short' | 'long') {
  try {
    const name = new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: style })
      .formatToParts(at.epochMilliseconds).find((p) => p.type === 'timeZoneName')?.value;
    return name && !/^(GMT|UTC)[+−-]/.test(name) ? name : undefined;
  } catch {
    // Fixed offsets such as +02:00 aren't known to every browser.
  }
}

/** "UTC−5", "UTC+5:30". */
export function utcOffset(at: Instant, zone: string) {
  const minutes = Math.round(inZone(at, zone).offsetNanoseconds / 6e10);
  const size = Math.abs(minutes);
  return minutes === 0 ? 'UTC' : `UTC${minutes > 0 ? '+' : '−'}${Math.floor(size / 60)}${size % 60 ? `:${String(size % 60).padStart(2, '0')}` : ''}`;
}

export const weekday = (d: { year: number; month: number; day: number }) =>
  new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'short' }).format(Date.UTC(d.year, d.month - 1, d.day));

/** "in 3 h", "2 days ago". */
export function formatRelative(at: Instant, from: Instant) {
  const minutes = Math.round((at.epochMilliseconds - from.epochMilliseconds) / 60_000);
  const size = Math.abs(minutes);
  if (size < 1) return 'right now';
  const text = size < 60 ? `${size} min`
    : size < 48 * 60 ? formatLength(size < 600 ? size : Math.round(size / 60) * 60)
      : `${Math.round(size / 1440)} days`;
  return minutes > 0 ? `in ${text}` : `${text} ago`;
}

export type Sky = 'night' | 'dawn' | 'day' | 'dusk';

export function skyAt(hour: number): Sky {
  if (hour < 5 || hour >= 21) return 'night';
  if (hour < 8) return 'dawn';
  return hour < 17 ? 'day' : 'dusk';
}

/** Clock changes for a zone between two moments. */
export function clockChanges(zone: string, from: Instant, to: Instant) {
  const changes: { at: Instant; minutes: number }[] = [];
  let cursor = inZone(from, zone);
  for (let i = 0; i < 8; i++) {
    const next = cursor.getTimeZoneTransition('next');
    if (!next || Temporal.Instant.compare(next.toInstant(), to) > 0) break;
    const before = next.subtract({ nanoseconds: 1 });
    const minutes = (next.offsetNanoseconds - before.offsetNanoseconds) / 6e10;
    if (minutes) changes.push({ at: next.toInstant(), minutes });
    cursor = next;
  }
  return changes;
}
