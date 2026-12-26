import { useBoard } from '../board-context';
import { formatDate, inZone, type PlainDate } from '../lib/time';
import { addBusinessDays, dayOff } from '../lib/workdays';
import { Widget } from '../ui/widget';

/** The dates people ask for most, counted from the moment on show. */
export function QuickDatesWidget() {
  const { at, live, home, regions } = useBoard();
  const today = inZone(at, home.zone).toPlainDate();
  const quarterEnd = today.with({ month: Math.ceil(today.month / 3) * 3, day: 1 });
  const lastDay = (d: PlainDate) => d.with({ day: d.daysInMonth });
  const rows: [string, PlainDate][] = [
    ['1 week', today.add({ weeks: 1 })],
    ['2 weeks', today.add({ weeks: 2 })],
    ['10 business days', addBusinessDays(today, 10, regions).date],
    ['30 days', today.add({ days: 30 })],
    ['60 days', today.add({ days: 60 })],
    ['90 days', today.add({ days: 90 })],
    ['End of month', lastDay(today)],
    ['End of quarter', lastDay(quarterEnd)],
  ];
  return (
    <Widget title={live ? 'Quick dates' : `Quick dates from ${formatDate(today)}`} summary={`2 weeks: ${formatDate(rows[1][1])}`}>
      <dl className="mt-1 @md:grid @md:grid-cols-2 @md:gap-x-8">
        {rows.map(([label, date]) => {
          const off = dayOff(date, [home.region]);
          return (
            <div key={label} className="flex items-baseline justify-between gap-3 border-t border-line py-2">
              <dt className="text-soft">{label}</dt>
              <dd className="text-right font-semibold tabular-nums">
                {formatDate(date)}{date.year !== today.year && `, ${date.year}`}
                {off?.kind === 'holiday' && <span className="block text-sm font-normal text-soft">{off.name}</span>}
              </dd>
            </div>
          );
        })}
      </dl>
    </Widget>
  );
}
