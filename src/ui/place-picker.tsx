import { Combobox, ComboboxInput, ComboboxOption, ComboboxOptions } from '@headlessui/react';
import { useState } from 'react';
import { useBoard } from '../board-context';
import { nameOf, searchPlaces, type Place } from '../lib/places';
import { formatTime, inZone } from '../lib/time';

interface Props {
  label: string;
  value: Place | null;
  onChange: (place: Place) => void;
  placeholder?: string;
}

export function PlacePicker({ label, value, onChange, placeholder }: Props) {
  const { at, hour12, places } = useBoard();
  const [query, setQuery] = useState('');
  const mine = places.filter((p) => p.label && nameOf(p).toLowerCase().includes(query.toLowerCase().trim()));
  const options = [...new Map([...mine, ...searchPlaces(query)].map((p) => [p.id, p])).values()];

  return (
    <Combobox immediate value={value} by="id" onChange={(p: Place | null) => p && onChange(p)} onClose={() => setQuery('')}>
      <ComboboxInput
        aria-label={label}
        autoComplete="off"
        className="field"
        displayValue={(p: Place | null) => (p ? nameOf(p) : '')}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={(e) => e.target.select()}
        placeholder={placeholder}
      />
      <ComboboxOptions
        transition
        anchor={{ to: 'bottom start', gap: 6, padding: 12 }}
        className="pop origin-top z-50 w-[max(var(--input-width),280px)] rounded-xl border border-line bg-card p-1.5 text-ink shadow-xl empty:hidden"
      >
        {options.map((p) => (
          <ComboboxOption key={p.id} value={p} className="flex min-h-11 items-center justify-between gap-4 rounded-lg px-3 py-1.5 data-focus:bg-field">
            <span className="min-w-0">
              <span className="block truncate font-semibold">{nameOf(p)}</span>
              <span className="block truncate text-sm text-soft">{p.label ? `${p.city}, ${p.country}` : p.country}</span>
            </span>
            <span className="shrink-0 text-soft tabular-nums">{formatTime(inZone(at, p.zone), hour12)}</span>
          </ComboboxOption>
        ))}
        {!options.length && <p className="px-3 py-2 text-soft">No match. Try a bigger city nearby or the country.</p>}
      </ComboboxOptions>
    </Combobox>
  );
}
