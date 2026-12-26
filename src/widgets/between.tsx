import { useBoard } from '../board-context';
import type { Place } from '../lib/places';
import { formatLength, inZone, Temporal, type Instant } from '../lib/time';
import { businessDaysBetween } from '../lib/workdays';
import { RegionChips } from '../ui/region-chips';
import { SkippedDays } from '../ui/skipped-days';
import { WhenField } from '../ui/when-field';
import { Widget } from '../ui/widget';
import { useSaved } from '../widget-context';

interface SavedEnd { at: string; place: Place }
const read = ({ at, place }: SavedEnd) => ({ at: Temporal.Instant.from(at), place });
const write = (at: Instant, place: Place): SavedEnd => ({ at: at.toString(), place });

export function BetweenWidget() {
  const { now, home, them, regions } = useBoard();
  // Saved as text, and empty until picked: the start is now and the end is two weeks out.
  const [savedFrom, saveFrom] = useSaved<SavedEnd | null>('from', null);
  const [savedTo, saveTo] = useSaved<SavedEnd | null>('to', null);
  const start = savedFrom ? read(savedFrom) : { at: now, place: home };
  const to = savedTo ? read(savedTo) : {
    at: inZone(now, them.zone).add({ days: 14 }).round({ smallestUnit: 'day', roundingMode: 'floor' }).add({ hours: 17 }).toInstant(),
    place: them,
  };
  const minuteOf = (i: Instant) => Math.floor(i.epochMilliseconds / 60_000);
  const minutes = minuteOf(to.at) - minuteOf(start.at);
  const back = minutes < 0;
  const [first, last] = back ? [to, start] : [start, to];
  // Whole days are counted on your calendar, so a day with a clock change is still one day.
  const zoned = (i: Instant) => inZone(Temporal.Instant.fromEpochMilliseconds(minuteOf(i) * 60_000), home.zone);
  const length = zoned(first.at).until(zoned(last.at), { largestUnit: 'days' });
  const { count, skipped } = businessDaysBetween(inZone(first.at, first.place.zone).toPlainDate(), inZone(last.at, last.place.zone).toPlainDate(), regions);
  const rest = length.hours * 60 + length.minutes;
  const days = `${length.days} ${length.days === 1 ? 'day' : 'days'}`;
  const headline = length.days === 0 ? formatLength(rest) : rest ? `${days}, ${formatLength(rest)}` : days;

  return (
    <Widget title="Time between two dates" summary={length.days === 0 ? headline : `${days}, ${count} business ${count === 1 ? 'day' : 'days'}`} fills>
      <div className="grid gap-4">
      <div className="grid gap-4 @3xl:grid-cols-2">
        <WhenField label={savedFrom ? 'From' : 'From now'} at={start.at} place={start.place} onChange={(at, place) => saveFrom(write(at, place))} />
        <WhenField label="To" at={to.at} place={to.place} onChange={(at, place) => saveTo(write(at, place))} />
      </div>
      <RegionChips />
      <div data-glide className="mt-(--extra) border-t border-line pt-4" aria-live="polite">
        <p className="text-[clamp(1.6rem,1.2rem+1.2vw,2.1rem)] leading-[1.1] font-[650] tracking-tight">{headline}</p>
        <p className="mt-1.5">{count} business {count === 1 ? 'day' : 'days'}, not counting the first day. {Math.round(Math.abs(minutes) / 6) / 10} hours in all.</p>
        {back && <p className="mt-1">The second date is the earlier one, so this counts backwards.</p>}
        <SkippedDays days={skipped} />
        {savedFrom && <button type="button" className="mt-1 min-h-9 text-sm font-semibold underline underline-offset-4" onClick={() => saveFrom(null)}>Count from now instead</button>}
      </div>
      </div>
    </Widget>
  );
}
