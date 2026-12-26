const PATHS = {
  up: 'M5 12l5-5 5 5',
  down: 'M5 8l5 5 5-5',
  close: 'M5.5 5.5l9 9m0-9l-9 9',
  plus: 'M10 4v12M4 10h12',
  wide: 'M3 10h14M6 7l-3 3 3 3M14 7l3 3-3 3',
  settings: 'M3 6h8M15 6h2M3 14h2M9 14h8M11 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M5 14a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  share: 'M10 12V3M6.5 6L10 2.5 13.5 6M5 9H4v8h12V9h-1',
  arrange: 'M6 16V4M3 7l3-3 3 3M14 4v12M11 13l3 3 3-3',
};

/** Six dots for a drag handle, or one of the line icons above. */
export function Icon({ name, className = 'size-5' }: { name: keyof typeof PATHS | 'dots'; className?: string }) {
  const dots = name === 'dots';
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className} fill={dots ? 'currentColor' : 'none'} stroke={dots ? 'none' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {dots ? [5, 10, 15].flatMap((y) => [7, 13].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.5" />)) : <path d={PATHS[name]} />}
    </svg>
  );
}
