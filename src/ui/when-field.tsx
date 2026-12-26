import { useId } from 'react';
import type { Place } from '../lib/places';
import { inZone, resolveWall, Temporal, type Instant } from '../lib/time';
import { PlacePicker } from './place-picker';

interface Props {
  label: string;
  at: Instant;
  place: Place;
  onChange: (at: Instant, place: Place) => void;
}

/** A date, a time and the place whose clock they're on. */
export function WhenField({ label, at, place, onChange }: Props) {
  const id = useId();
  const wall = inZone(at, place.zone).toPlainDateTime();
  const move = (next: Temporal.PlainDateTime, on: Place) => onChange(resolveWall(next, on.zone).instant, on);
  return (
    <div className="@container">
      <label htmlFor={id} className="mb-1.5 block text-sm text-soft">{label}</label>
      <div className="grid gap-1.5 @md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <input
          id={id}
          type="datetime-local"
          className="field"
          value={wall.toString({ smallestUnit: 'minute' })}
          onChange={(e) => e.target.value && move(Temporal.PlainDateTime.from(e.target.value), place)}
        />
        <PlacePicker label={`${label}: place`} value={place} onChange={(p) => move(wall, p)} />
      </div>
    </div>
  );
}
