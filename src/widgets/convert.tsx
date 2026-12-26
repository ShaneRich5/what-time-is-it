import { useBoard } from '../board-context';
import { nameOf, type Place } from '../lib/places';
import { formatDate, formatGap, formatRelative, formatTime, gapMinutes, inZone, resolveWall, skyAt, type Instant } from '../lib/time';
import { PlacePicker } from '../ui/place-picker';
import { SkyDisc } from '../ui/sky-disc';
import { useCopy } from '../ui/use-copy';
import { Widget } from '../ui/widget';

function SkyPanel({ place, note }: { place: Place; note: string }) {
  const { at, hour12 } = useBoard();
  const local = inZone(at, place.zone);
  return (
    <div className={`sky sky-${skyAt(local.hour)} @container px-4 pt-[calc(6.5rem+var(--extra))] pb-5 @lg:px-[22px]`}>
      <SkyDisc hour={local.hour + local.minute / 60} size={56} height="calc(28px + var(--extra) * 0.7)" />
      <p className="flex font-semibold"><span className="truncate">{nameOf(place)}</span><span className="shrink-0 whitespace-pre">{note}</span></p>
      <p className="clock my-1.5 text-[min(20cqi,5.5rem)]">{formatTime(local, hour12)}</p>
      <p className="text-balance">{formatDate(local, 'long')}</p>
    </div>
  );
}

/** Explains the gap, and warns when today's gap is not the one that applies on that date. */
function gapSentence(at: Instant, now: Instant, home: Place, them: Place) {
  const then = gapMinutes(at, them.zone, home.zone);
  const today = gapMinutes(now, them.zone, home.zone);
  const sentence = then === 0 ? `You're on the same time as ${nameOf(them)}` : `You're ${formatGap(then)}${then > 0 ? ' of' : ''} ${nameOf(them)}`;
  if (then === today) return { sentence: `${sentence}.` };
  return { sentence: `${sentence} on that date.`, warning: `That's not the usual gap: today it's ${formatGap(today).toLowerCase()}, because the clocks change in between.` };
}

export function ConvertWidget() {
  const { at, now, live, home, them, places, hour12, said, workStart, set, show, say, addClock } = useBoard();
  const { copied, copy } = useCopy();
  const { text, result } = said;
  const theirs = inZone(at, them.zone);
  const ours = inZone(at, home.zone);
  const { sentence, warning } = gapSentence(at, now, home, them);

  const read = result?.ok ? result : undefined;
  const hints = [
    text.trim() && !read && 'Not sure what time that is yet. Try “3pm Tuesday London” or “2 weeks from now”.',
    read?.assumedTime && `No time given, so this uses ${formatTime({ hour: workStart, minute: 0 }, hour12)}.`,
    read?.oddity === 'skipped' && `The clocks jump over that time in ${nameOf(read.place)}, so this uses the next real one.`,
    read?.oddity === 'repeated' && `That time happens twice in ${nameOf(read.place)} because the clocks go back. This is the first one.`,
  ].filter(Boolean);

  const line = `${formatTime(theirs, hour12)} ${formatDate(theirs)} in ${them.city} = ${formatTime(ours, hour12)} ${formatDate(ours)} in ${home.city}`;
  const everyone = [home, ...places].map((p) => {
    const local = inZone(at, p.zone);
    return `${formatTime(local, hour12)} ${formatDate(local)} (${p.city})`;
  }).join('\n');

  return (
    <Widget
      title="What did they say?"
      heading={<label htmlFor="said">What did they say?</label>}
      summary={<>{formatTime(theirs, hour12)} in {nameOf(them)} is {formatTime(ours, hour12)} for you</>}
      fills
    >
      <div className="pb-4">
        <div className="relative mt-1">
          <input
            id="said"
            className="field !h-14 !pr-20 !text-[clamp(1.125rem,1rem+0.7vw,1.4rem)] font-medium placeholder:font-normal placeholder:text-soft"
            value={text}
            onChange={(e) => say(e.target.value)}
            placeholder="3pm Tuesday in London"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="done"
          />
          {text && <button type="button" className="absolute inset-y-0 right-0 px-4 font-semibold text-soft hover:text-ink" onClick={() => say('')}>Clear</button>}
        </div>
        <div aria-live="polite" className="text-[15px]">
          {hints.map((hint) => <p key={hint as string} className="mt-2">{hint}</p>)}
        </div>
        {read && (read.alternatives.length > 0 || (read.assumedDay && at.epochMilliseconds < now.epochMilliseconds)) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {read.alternatives.map((p) => (
              <button key={p.id} type="button" className="chip" onClick={() => say(text, p)}>Did they mean {p.city} time?</button>
            ))}
            {read.assumedDay && at.epochMilliseconds < now.epochMilliseconds && (
              <button type="button" className="chip" onClick={() => show(theirs.add({ days: 1 }).toInstant())}>That's already gone. Use the next day</button>
            )}
          </div>
        )}
      </div>

      <div className="-mx-[22px] grid grid-cols-2 gap-[3px]">
        <SkyPanel place={them} note={live ? ' now' : ''} />
        <SkyPanel place={home} note=", you" />
      </div>

      <div className="grid gap-4 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 flex-1 basis-60">
            <strong className="font-semibold">{sentence}</strong> {!live && `That's ${formatRelative(at, now)}.`}
            {warning && <span className="mt-1 block">{warning}</span>}
          </p>
          <div className="flex flex-wrap gap-2">
            {!places.some((p) => p.id === them.id) && <button type="button" className="button" onClick={() => addClock(them)}>Add a {them.city} clock</button>}
            {places.length > 1 && <button type="button" className="button" onClick={() => copy(everyone)}>{copied?.ok && copied.text === everyone ? 'Copied' : 'Copy all clocks'}</button>}
            <button type="button" className="button button-strong" onClick={() => copy(line)}>{copied?.ok && copied.text === line ? 'Copied' : 'Copy both times'}</button>
          </div>
        </div>
        {copied && !copied.ok && <p className="rounded-[10px] bg-field px-3 py-2 whitespace-pre-line select-all">{copied.text}</p>}
        <div className="grid grid-cols-2 gap-1.5 @lg:grid-cols-[1fr_1fr_1.3fr]">
          <input
            type="date"
            aria-label={`Date in ${them.city}`}
            className="field"
            value={theirs.toPlainDate().toString()}
            onChange={(e) => e.target.value && show(resolveWall(theirs.toPlainDateTime().with(dateParts(e.target.value)), them.zone).instant)}
          />
          <input
            type="time"
            aria-label={`Time in ${them.city}`}
            className="field"
            value={theirs.toPlainTime().toString({ smallestUnit: 'minute' })}
            onChange={(e) => {
              const [hour, minute] = e.target.value.split(':').map(Number);
              if (e.target.value) show(resolveWall(theirs.toPlainDateTime().with({ hour, minute, second: 0, millisecond: 0, microsecond: 0, nanosecond: 0 }), them.zone).instant);
            }}
          />
          <div className="col-span-2 @lg:col-span-1">
            <PlacePicker
              label="Their place"
              value={them}
              onChange={(p) => {
                // Keep the time they said and move it to the new place, unless we're just showing now.
                if (!live) show(resolveWall(theirs.toPlainDateTime(), p.zone).instant);
                set({ them: p });
              }}
            />
          </div>
        </div>
      </div>
    </Widget>
  );
}

function dateParts(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return { year, month, day };
}
