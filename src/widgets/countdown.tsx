import { useBoard } from '../board-context';
import { formatDate, inZone, Temporal } from '../lib/time';
import { businessDaysBetween } from '../lib/workdays';
import { Widget } from '../ui/widget';
import { useSaved } from '../widget-context';

export function CountdownWidget() {
  const { now, home, regions } = useBoard();
  const today = inZone(now, home.zone).toPlainDate();
  const [name, setName] = useSaved('name', '');
  const [saved, setSaved] = useSaved('date', today.toString());
  const date = Temporal.PlainDate.from(saved);
  const days = today.until(date).days;
  const business = Math.abs(businessDaysBetween(today, date, regions).count);
  const count = `${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'}`;
  const headline = days === 0 ? 'Today' : days > 0 ? count : `${count} ago`;
  return (
    <Widget title={name || 'Countdown'} summary={`${headline}, ${formatDate(date)}`}>
      <p className="text-[clamp(1.7rem,13cqi,3.5rem)] leading-none font-[650] tracking-tight tabular-nums">{headline}</p>
      <p className="mt-2 text-soft">{days === 0 ? formatDate(date, 'long') : `${business} business ${business === 1 ? 'day' : 'days'}`}</p>
      <div className="mt-4 grid gap-1.5 @md:grid-cols-2">
        <input className="field" aria-label="What you're counting to" placeholder="Name it, like Launch" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="field" type="date" aria-label="Date" value={saved} onChange={(e) => e.target.value && setSaved(e.target.value)} />
      </div>
    </Widget>
  );
}
