import { useState } from 'react';
import { useBoard } from '../board-context';
import { inZone, Temporal, type Instant } from '../lib/time';
import { useCopy } from '../ui/use-copy';
import { Widget } from '../ui/widget';

/** Accepts Unix seconds or milliseconds, or an ISO date and time. Without an offset it's read on your clock. */
function read(text: string, zone: string): Instant | null {
  const value = text.trim();
  try {
    if (/^-?\d{9,11}$/.test(value)) return Temporal.Instant.fromEpochMilliseconds(+value * 1000);
    if (/^-?\d{12,14}$/.test(value)) return Temporal.Instant.fromEpochMilliseconds(+value);
    if (/(?:z|[+-]\d{2}:?\d{2})$/i.test(value) && /\d[t ]\d/i.test(value)) return Temporal.Instant.from(value);
    return Temporal.PlainDateTime.from(value).toZonedDateTime(zone).toInstant();
  } catch {
    return null;
  }
}

export function TimestampWidget() {
  const { at, home, show } = useBoard();
  const { copied, copy } = useCopy();
  const [text, setText] = useState('');
  const [failed, setFailed] = useState(false);
  const unix = String(Math.floor(at.epochMilliseconds / 1000));
  const rows = [
    ['Unix', unix],
    ['UTC', at.toString({ smallestUnit: 'second' })],
    ['Your time', inZone(at, home.zone).toString({ smallestUnit: 'second', timeZoneName: 'never' })],
  ];
  return (
    <Widget title="Timestamps" summary={unix}>
      <form
        className="flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          const instant = read(text, home.zone);
          setFailed(!instant);
          if (instant) show(instant);
        }}
      >
        <input className="field" aria-label="Unix or ISO time" placeholder="1798581600 or 2026-12-29T15:00Z" value={text} onChange={(e) => { setText(e.target.value); setFailed(false); }} spellCheck={false} />
        <button className="button shrink-0">Show</button>
      </form>
      {failed && <p role="alert" className="mt-2 text-[15px]">That isn't a Unix time or an ISO date. Try 1798581600 or 2026-12-29T15:00Z.</p>}
      <dl className="mt-3">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-t border-line py-1.5">
            <div className="min-w-0">
              <dt className="text-sm text-soft">{label}</dt>
              <dd className="font-semibold break-all tabular-nums select-all">{value}</dd>
            </div>
            <button type="button" className="button !px-3" aria-label={`Copy ${label}`} onClick={() => copy(value)}>{copied?.ok && copied.text === value ? 'Copied' : 'Copy'}</button>
          </div>
        ))}
      </dl>
    </Widget>
  );
}
