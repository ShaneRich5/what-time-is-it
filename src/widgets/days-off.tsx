import { useBoard } from '../board-context';
import { formatDate, inZone } from '../lib/time';
import { hasCalendar, HOLIDAY_YEARS, regionsOf, upcomingHolidays } from '../lib/workdays';
import { Widget } from '../ui/widget';
import { useWidget } from '../widget-context';

const inDays = (n: number) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);

export function DaysOffWidget() {
  const { now, home, places } = useBoard();
  const { tall } = useWidget();
  const rows = tall ? Math.min(24, Math.max(3, Math.floor((tall - 130) / 66))) : 6;
  const regions = regionsOf([home, ...places]);
  const today = inZone(now, home.zone);
  const list = upcomingHolidays(regions, today.toPlainDate(), 365).slice(0, rows);
  const missing = regions.filter((r) => !hasCalendar(r.code));
  return (
    <Widget title="Days off coming up" summary={list[0] ? `${list[0].items[0].name}, ${inDays(today.toPlainDate().until(list[0].date).days)}` : 'Nothing in the next year'}>
      <ul className="mt-1 @2xl:grid @2xl:grid-cols-2 @2xl:gap-x-8">
        {list.map(({ date, items }) => (
          <li key={date.toString()} className="grid grid-cols-[104px_minmax(0,1fr)] gap-x-3 border-t border-line py-2.5">
            <span className="font-semibold tabular-nums">
              {formatDate(date)}
              <span className="block text-sm font-normal text-soft">{inDays(today.toPlainDate().until(date).days)}</span>
            </span>
            <span className="grid gap-0.5">
              {[...new Set(items.map((i) => i.name))].map((name) => (
                <span key={name}>{name}<span className="block text-sm text-soft">{items.filter((i) => i.name === name).map((i) => i.region.name).join(', ')}</span></span>
              ))}
            </span>
          </li>
        ))}
        {!list.length && <li className="border-t border-line pt-3 text-soft">Nothing in the next year.</li>}
      </ul>
      <p className="mt-2 text-sm text-soft">
        {missing.length > 0 && `No calendar for ${missing.map((r) => r.name).join(' or ')}. `}
        National holidays through {HOLIDAY_YEARS.to}. Regional ones and dates set by the moon can differ, so check before you promise a deadline.
      </p>
    </Widget>
  );
}
