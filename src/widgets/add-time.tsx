import { useState } from 'react';
import { useBoard } from '../board-context';
import { nameOf, type Place } from '../lib/places';
import { formatDate, formatRelative, formatTime, inZone, type Instant, type Zoned } from '../lib/time';
import { addBusinessDays, dayOff, nextWorkday, type DayOff } from '../lib/workdays';
import { RegionChips } from '../ui/region-chips';
import { Segments } from '../ui/segments';
import { SkippedDays } from '../ui/skipped-days';
import { WhenField } from '../ui/when-field';
import { Widget } from '../ui/widget';
import { useSaved } from '../widget-context';

type Unit = 'minutes' | 'hours' | 'days' | 'weeks' | 'months';

export function AddTimeWidget() {
  const { now, home, hour12, regions, places, show } = useBoard();
  const [amount, setAmount] = useSaved('amount', '2');
  const [unit, setUnit] = useSaved<Unit>('unit', 'weeks');
  const [direction, setDirection] = useSaved<'after' | 'before'>('direction', 'after');
  const [counting, setCounting] = useSaved<'all' | 'business'>('counting', 'all');
  const [custom, setCustom] = useState<{ at: Instant; place: Place } | null>(null);

  const place = custom?.place ?? home;
  const start = inZone(custom?.at ?? now, place.zone);
  const sign = direction === 'after' ? 1 : -1;
  const count = Math.min(Math.abs(Math.trunc(Number(amount) || 0)), 100_000) * sign;
  const units: Unit[] = counting === 'business' ? ['days', 'weeks', 'months'] : ['minutes', 'hours', 'days', 'weeks', 'months'];

  let end: Zoned;
  let skipped: DayOff[] = [];
  if (counting === 'all') {
    end = start.add({ [unit]: count });
  } else {
    // Months land on the same date, then move off any weekend or holiday.
    const counted = unit === 'months'
      ? nextWorkday(start.toPlainDate().add({ months: count }), regions, sign as 1 | -1)
      : addBusinessDays(start.toPlainDate(), unit === 'weeks' ? count * 5 : count, regions);
    skipped = counted.skipped;
    end = counted.date.toZonedDateTime({ timeZone: place.zone, plainTime: start.toPlainTime() });
  }

  const at = end.toInstant();
  const mine = inZone(at, home.zone);
  const off = counting === 'all' && ['days', 'weeks', 'months'].includes(unit) ? dayOff(mine.toPlainDate(), [home.region]) : undefined;
  const sameYear = mine.year === inZone(now, home.zone).year;
  const elsewhere = place.zone === home.zone ? places.find((p) => p.zone !== home.zone) : place;

  const step = `${Math.abs(count)} ${counting === 'business' && unit === 'days' ? 'business ' : ''}${Math.abs(count) === 1 ? unit.slice(0, -1) : unit}`;
  const summary = `${step} ${direction} ${custom ? formatDate(inZone(start.toInstant(), home.zone)) : 'now'}: ${['hours', 'minutes'].includes(unit) ? `${formatTime(mine, hour12)} ` : ''}${formatDate(mine)}`;

  return (
    <Widget title="Add or subtract time" summary={summary} fills>
      <div className="grid gap-4 @2xl:grid-cols-2 @2xl:gap-8 @2xl:pb-(--extra)">
      <div className="grid content-start gap-4">
      <div className="grid grid-cols-[72px_minmax(0,1fr)_minmax(0,1fr)] gap-1.5">
        <input type="number" inputMode="numeric" min={0} step={1} aria-label="How many" className="field" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <select aria-label="Unit" className="field" value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
          {units.map((u) => <option key={u} value={u}>{u}</option>)}
        </select>
        <select aria-label="Direction" className="field" value={direction} onChange={(e) => setDirection(e.target.value as 'after' | 'before')}>
          <option value="after">after</option>
          <option value="before">before</option>
        </select>
      </div>
      <div>
        <WhenField label={custom ? 'Starting from' : 'Starting now'} at={start.toInstant()} place={place} onChange={(next, on) => setCustom({ at: next, place: on })} />
        {custom && <button type="button" className="mt-1 min-h-9 text-sm font-semibold underline underline-offset-4" onClick={() => setCustom(null)}>Start from now instead</button>}
      </div>
      <Segments
        label="Which days count"
        value={counting}
        options={{ all: 'Every day', business: 'Business days' }}
        onChange={(next) => {
          setCounting(next);
          if (next === 'business' && (unit === 'minutes' || unit === 'hours')) setUnit('days');
        }}
      />
      {counting === 'business' && <RegionChips />}

      </div>
      <div data-glide className="mt-(--extra) border-t border-line pt-4 @2xl:mt-0 @2xl:border-t-0 @2xl:pt-0" aria-live="polite">
        <p className="text-[clamp(1.6rem,1.2rem+1.2vw,2.1rem)] leading-[1.1] font-[650] tracking-tight text-balance">{formatDate(mine, sameYear ? 'long' : 'full')}</p>
        <p className="mt-1.5">
          {formatTime(mine, hour12)} your time, {formatRelative(at, now)}
          {elsewhere && <span className="block text-soft">{formatTime(inZone(at, elsewhere.zone), hour12)} {formatDate(inZone(at, elsewhere.zone))} in {nameOf(elsewhere)}</span>}
        </p>
        {counting === 'business' && unit === 'weeks' && <p className="mt-1 text-sm text-soft">Counted as {Math.abs(count) * 5} business days, not including the start day.</p>}
        {off && <p className="mt-2">Heads up: that's {off.kind === 'weekend' ? 'a weekend' : off.name}. The next working day is {formatDate(nextWorkday(mine.toPlainDate(), [home.region]).date)}.</p>}
        <SkippedDays days={skipped} />
        <button type="button" className="button mt-3 w-full" onClick={() => show(at)}>Show this on every clock</button>
      </div>
      </div>
    </Widget>
  );
}
