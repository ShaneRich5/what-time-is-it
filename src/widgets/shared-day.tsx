import { useMemo } from 'react';
import { useBoard } from '../board-context';
import { listNames, nextSharedDay, planDay, STEP, type Span } from '../lib/day';
import { nameOf, type Place } from '../lib/places';
import { formatDate, formatTime, inZone, Temporal, type Instant } from '../lib/time';
import { Widget } from '../ui/widget';

/** Working out a day is slow enough to skip while the slider moves within it. */
function useDayPlan(day: string, home: Place, joining: Place[], workStart: number, workEnd: number) {
  return useMemo(() => {
    const date = Temporal.PlainDate.from(day);
    const hours = { workStart, workEnd };
    const plan = planDay(date, home, joining, hours);
    return { plan, next: plan.shared.length ? undefined : nextSharedDay(date, home, joining, hours) };
  }, [day, home, joining, workStart, workEnd]);
}

export function SharedDayWidget() {
  const { at, home, places, sittingOut, hour12, workStart, workEnd, set, show } = useBoard();
  const today = inZone(at, home.zone);
  const day = today.toPlainDate().toString();
  const joining = useMemo(() => places.filter((p) => !sittingOut.includes(p.id)), [places, sittingOut]);

  const { plan, next } = useDayPlan(day, home, joining, workStart, workEnd);

  const midnight = today.startOfDay().toInstant();
  const minute = Math.round((at.epochMilliseconds - midnight.epochMilliseconds) / 60_000);
  const share = (m: number) => `${(m / plan.minutes) * 100}%`;
  const box = (s: Span) => ({ left: share(s.from), width: share(s.to - s.from) });
  const moment = (m: number): Instant => midnight.add({ minutes: m });
  const slide = (m: number) => show(moment(Math.min(Math.max(Math.round(m / STEP) * STEP, 0), plan.minutes - STEP)));
  const clock = (m: number) => formatTime(inZone(moment(m), home.zone), hour12);
  const read = (list: Span[]) => new Intl.ListFormat('en').format(list.map((s) => `${clock(s.from)} to ${clock(s.to)}`));

  const title = !joining.length ? 'Pick at least one place to compare'
    : plan.shared.length ? `Everyone's at work ${read(plan.shared)}`
      : `No shared working hours on ${formatDate(today)}`;
  const fallback = plan.shared.length || !joining.length ? 'Your time. Tap a name to leave them out.'
    : plan.awake.length ? `Everyone's awake ${read(plan.awake)}, your time.`
      : plan.most.count > 1 ? `While you're up, the most at work together is ${plan.most.count} of ${joining.length + 1}: ${read(plan.most.spans)}.`
        : `There's no hour when ${listNames([home, ...joining])} are all awake.`;

  return (
    <Widget title="Shared working hours" heading={title} summary={plan.shared.length ? `${read(plan.shared)}, your time` : `None on ${formatDate(today)}`} fills>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="min-w-0 flex-1 basis-72 text-soft">{fallback}</p>
        <div className="flex flex-wrap gap-2">
          {next && <button type="button" className="button" onClick={() => show(startOfShared(next, home.zone, planDay(next, home, joining, { workStart, workEnd }).shared[0].from))}>Next chance: {formatDate(next)}</button>}
          <button type="button" className="button !px-4" aria-label="Day before" onClick={() => show(today.subtract({ days: 1 }).toInstant())}>‹</button>
          <button type="button" className="button !px-4" aria-label="Day after" onClick={() => show(today.add({ days: 1 }).toInstant())}>›</button>
        </div>
      </div>

      <div className="mt-3 @xl:pl-[172px]">
        <input
          type="range"
          className="scrub"
          min={0}
          max={plan.minutes}
          value={minute}
          aria-label="Time of day, on your clock"
          aria-valuetext={clock(minute)}
          onChange={(e) => slide(+e.target.value)}
          onKeyDown={(e) => {
            const step = { ArrowLeft: -STEP, ArrowDown: -STEP, ArrowRight: STEP, ArrowUp: STEP }[e.key];
            if (!step) return;
            e.preventDefault();
            slide(minute + step);
          }}
        />
      </div>
      <div className="ribbons" style={{ '--rows': places.length + 1 } as React.CSSProperties}>
        {[home, ...places].map((place) => {
          const row = plan.rows.find((r) => r.place.id === place.id);
          const isHome = place.id === home.id;
          const name = <><span className="min-w-0 truncate font-semibold">{nameOf(place)}</span><span className="shrink-0 text-soft tabular-nums">{formatTime(inZone(at, place.zone), hour12)}</span></>;
          return (
            <div key={place.id} className="ribbon-row">
              {isHome
                ? <p className="flex items-center justify-between gap-2 text-[15px]">{name}</p>
                : (
                  <button
                    type="button"
                    aria-pressed={!!row}
                    title={row ? 'Leave out' : 'Include'}
                    className={`relative z-10 flex min-h-9 items-center justify-between gap-2 text-left text-[15px] ${row ? '' : 'line-through opacity-60'}`}
                    onClick={() => set({ sittingOut: row ? [...sittingOut, place.id] : sittingOut.filter((id) => id !== place.id) })}
                  >
                    {name}
                  </button>
                )}
              <div className="ribbon bg-field">
                {row?.skies.map((s) => <span key={`s${s.from}`} className={`sky-${s.sky}`} style={box(s)} />)}
                {row?.work.map((s) => (
                  <span key={`w${s.from}`} className={`work ${s.off ? 'off' : ''}`} style={box(s)} title={s.off?.name ?? 'At work'}>
                    {s.to - s.from >= 150 && (s.off?.name ?? `${formatTime({ hour: workStart, minute: 0 }, hour12).replace(':00', '')} to ${formatTime({ hour: workEnd, minute: 0 }, hour12).replace(':00', '')}`)}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
        <div className="overlay" aria-hidden>
          {joining.length > 0 && plan.shared.map((s) => <span key={s.from} className="absolute -inset-y-1 rounded-lg border-[3px] border-ink" style={box(s)} />)}
          <span className="absolute -top-4 bottom-0 w-[3px] -translate-x-1/2 rounded bg-hand" style={{ left: share(minute) }} />
        </div>
      </div>
      <div aria-hidden className="mt-2 flex justify-between text-[13px] text-soft tabular-nums @xl:pl-[172px]">
        {[0, 6, 12, 18, 24].map((h) => <span key={h}>{formatTime({ hour: h % 24, minute: 0 }, hour12).replace(':00 ', ' ')}</span>)}
      </div>
    </Widget>
  );
}

const startOfShared = (date: Temporal.PlainDate, zone: string, minutes: number) => date.toZonedDateTime(zone).toInstant().add({ minutes });
