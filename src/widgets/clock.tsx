import { useBoard } from '../board-context';
import { describePresence } from '../lib/day';
import { nameOf, type Place } from '../lib/places';
import { formatDate, formatGap, formatTime, gapMinutes, inZone, shortGap, skyAt, Temporal, weekday } from '../lib/time';
import { hasCalendar, upcomingHolidays } from '../lib/workdays';
import { SkyDisc } from '../ui/sky-disc';
import { WidgetShell } from '../ui/widget';
import { useSaved, useWidget } from '../widget-context';

/** One place, painted with its own sky. Wider ones also say how their day lines up with yours. */
export function ClockWidget() {
  const board = useBoard();
  const { at, now, home, hour12, workStart, workEnd } = board;
  const { widget, grab, clear } = useWidget();
  const [place, savePlace] = useSaved<Place>('place', home);
  const local = inZone(at, place.zone);
  const sky = `sky sky-${skyAt(local.hour)} rounded-[22px]`;
  // Ahead or behind by a calendar day.
  const shift = Temporal.PlainDate.compare(local.toPlainDate(), inZone(at, home.zone).toPlainDate());
  const gap = formatGap(gapMinutes(at, home.zone, place.zone));

  if (widget.collapsed) {
    return (
      <WidgetShell label={nameOf(place)} className={`${sky} px-4 py-3.5`}>
        <div onPointerDown={grab} className={clear.startsWith('pb') ? clear : ''}>
          <p className="flex justify-between gap-2 text-sm">
            <span role="heading" aria-level={2} className="truncate">{nameOf(place)}</span>
            <span className="shrink-0">{shortGap(gapMinutes(at, home.zone, place.zone))}</span>
          </p>
          <p className="flex items-baseline justify-between gap-2 whitespace-nowrap">
            <span className="text-[17px] font-semibold tabular-nums">{formatTime(local, hour12)}</span>
            {shift !== 0 && <span className="text-sm">{weekday(local)}</span>}
          </p>
        </div>
      </WidgetShell>
    );
  }

  const hourHere = (hour: number) => formatTime(inZone(local.startOfDay().add({ hours: hour }).toInstant(), home.zone), hour12);
  const [holiday] = place.region ? upcomingHolidays([{ code: place.region, name: '' }], inZone(now, place.zone).toPlainDate().add({ days: 1 }), 180) : [];

  return (
    <WidgetShell label={nameOf(place)} className={`${sky} px-4 pt-[calc(62px+var(--extra))] pb-4`}>
      <SkyDisc hour={local.hour + local.minute / 60} size={34} height="calc(14px + var(--extra) * 0.8)" />
      <div aria-hidden className="absolute inset-x-0 top-0 h-[calc(56px+var(--extra))]" onPointerDown={grab} />
      <h2 className="sr-only">{nameOf(place)}</h2>
      <input
        aria-label={`Name for ${place.city}`}
        title="Rename, for example to a client's name"
        className="-mx-1.5 w-[calc(100%+12px)] truncate rounded-md bg-transparent px-1.5 font-semibold placeholder:text-current hover:bg-white/25 focus:bg-white/25"
        value={place.label ?? ''}
        placeholder={place.city}
        onChange={(e) => savePlace({ ...place, label: e.target.value })}
      />
      {place.label?.trim() && <p className="truncate text-sm">{place.city}</p>}
      <div className="grid gap-x-8 @md:grid-cols-[auto_minmax(0,1fr)] @md:items-end">
        <div>
          <p className="clock my-1.5 text-[clamp(1.6rem,15cqi,4.5rem)]">{formatTime(local, hour12)}</p>
          <p className="text-[15px] leading-snug">
            <span className="block font-semibold">{gap}</span>
            <span className="block">{formatDate(local)}{shift > 0 ? ', next day' : shift < 0 ? ', day before' : ''}</span>
            <span className="block">{describePresence(at, place, board, hour12)}</span>
          </p>
        </div>
        <div className="hidden text-[15px] leading-snug @md:block">
          <p>Their {formatTime({ hour: workStart, minute: 0 }, hour12)} to {formatTime({ hour: workEnd, minute: 0 }, hour12)} is <strong className="font-semibold">{hourHere(workStart)} to {hourHere(workEnd)}</strong> for you.</p>
          {holiday && <p className="mt-1.5">Next day off: {holiday.items[0].name}, {formatDate(holiday.date)}.</p>}
          {!holiday && !hasCalendar(place.region) && <p className="mt-1.5">No holiday calendar for {place.country || place.city}.</p>}
        </div>
      </div>
    </WidgetShell>
  );
}
