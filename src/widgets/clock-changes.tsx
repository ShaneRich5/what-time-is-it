import { useMemo } from 'react';
import { useBoard } from '../board-context';
import { listNames } from '../lib/day';
import { nameOf, type Place } from '../lib/places';
import { clockChanges, formatDate, formatGap, formatLength, gapMinutes, inZone, Temporal, type Instant } from '../lib/time';
import { Widget } from '../ui/widget';
import { useWidget } from '../widget-context';

const describe = (movers: [string, Place[]][]) => movers.map(([move, who]) => `${listNames(who)} ${who.length > 1 ? 'go' : 'goes'} ${move}`).join(', ');

/** The weeks when "they're 5 hours ahead" quietly stops being true. */
export function ClockChangesWidget() {
  const { now, home, places } = useBoard();
  const { tall } = useWidget();
  const rows = tall ? Math.min(8, Math.max(2, Math.floor((tall - 60) / 115))) : 3;
  const events = useMemo(() => {
    const byDate = new Map<string, { first: Instant; last: Instant; movers: Map<string, Place[]> }>();
    const end = now.add({ hours: 24 * 366 });
    const all = [home, ...places].flatMap((place) => clockChanges(place.zone, now, end).map((change) => ({ ...change, place })));
    all.sort((a, b) => a.at.epochMilliseconds - b.at.epochMilliseconds);
    for (const { at, minutes, place } of all) {
      // The date where it happens. London's Sunday change is still Saturday night in New York.
      const date = inZone(at, place.zone).toPlainDate().toString();
      const event = byDate.get(date) ?? { first: at, last: at, movers: new Map<string, Place[]>() };
      const move = `${minutes > 0 ? 'forward' : 'back'} ${formatLength(minutes)}`;
      const group = event.movers.get(move) ?? [];
      if (!group.some((p) => p.zone === place.zone)) event.movers.set(move, [...group, place]);
      byDate.set(date, { ...event, last: at });
    }
    return [...byDate].slice(0, rows).map(([date, { first, last, movers }]) => {
      const before = first.subtract({ minutes: 1 }), after = last.add({ minutes: 1 });
      return {
        date: Temporal.PlainDate.from(date), movers: [...movers],
        gaps: places.map((place) => ({ place, was: gapMinutes(before, home.zone, place.zone), will: gapMinutes(after, home.zone, place.zone) })).filter((g) => g.was !== g.will),
      };
    });
  }, [now, home, places, rows]);

  return (
    <Widget title="When the gap changes" summary={events[0] ? `${formatDate(events[0].date)}, in ${listNames(events[0].movers.flatMap(([, who]) => who))}` : 'Not in the next year'}>
      {!events.length && <p className="mt-2 text-soft">Nobody on your board changes their clocks in the next year.</p>}
      <ol className="mt-1 grid gap-x-6 gap-y-4 @xl:grid-cols-2 @4xl:grid-cols-3">
        {events.map((e) => (
          <li key={e.date.toString()} className="border-t border-line pt-3">
            <p className="font-semibold">{formatDate(e.date)}</p>
            <p className="text-[15px] text-soft">{describe(e.movers)}</p>
            <ul className="mt-1 text-[15px]">
              {e.gaps.map((g) => <li key={g.place.id} className="flex justify-between gap-3"><span className="truncate">{nameOf(g.place)}</span><span className="shrink-0 tabular-nums">{formatGap(g.will)}</span></li>)}
            </ul>
          </li>
        ))}
      </ol>
    </Widget>
  );
}
