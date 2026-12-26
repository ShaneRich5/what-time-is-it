import { REGION_NAMES, PLACES } from '../lib/places';
import { formatDate } from '../lib/time';
import type { DayOff } from '../lib/workdays';

const regionName = (code: string) => REGION_NAMES[code] ?? PLACES.find((p) => p.region === code)?.country ?? '';

/** Shows its working: a business-day answer is only useful if you can see what it skipped. */
export function SkippedDays({ days }: { days: DayOff[] }) {
  if (!days.length) return null;
  const holidays = days.filter((d) => d.kind === 'holiday');
  const weekend = days.length - holidays.length;
  const listed = holidays.slice(0, 6);
  return (
    <div data-glide className="mt-2 text-[15px]">
      <p>Skipped {[weekend && `${weekend} weekend ${weekend === 1 ? 'day' : 'days'}`, holidays.length && `${holidays.length} ${holidays.length === 1 ? 'holiday' : 'holidays'}`].filter(Boolean).join(' and ')}{holidays.length ? ':' : '.'}</p>
      {listed.length > 0 && (
        <ul className="text-soft">
          {listed.map((d) => <li key={d.date.toString()}>{formatDate(d.date)}, {d.name} ({regionName(d.region)})</li>)}
          {holidays.length > listed.length && <li>and {holidays.length - listed.length} more</li>}
        </ul>
      )}
    </div>
  );
}
