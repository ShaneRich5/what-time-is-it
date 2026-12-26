import { useBoard } from '../board-context';
import { hasCalendar, regionsOf } from '../lib/workdays';

/** Which countries have to be at work for a day to count. Shared by every card that counts business days. */
export function RegionChips() {
  const { home, them, places, regions, set } = useBoard();
  const available = regionsOf([home, ...places, them]);
  const missing = available.filter((r) => regions.includes(r.code) && !hasCalendar(r.code));
  return (
    <div data-glide>
      <p id="regions-label" className="mb-2 text-sm text-soft">Skip weekends and holidays in</p>
      <div role="group" aria-labelledby="regions-label" className="flex flex-wrap gap-1.5">
        {available.map(({ code, name }) => {
          const on = regions.includes(code);
          return (
            <button
              key={code}
              type="button"
              className="chip"
              aria-pressed={on}
              onClick={() => set({ regions: on ? regions.filter((r) => r !== code) : [...regions, code] })}
            >
              {name}
            </button>
          );
        })}
      </div>
      {missing.length > 0 && (
        <p className="mt-2 text-sm">There's no holiday calendar for {missing.map((r) => r.name).join(' or ')}, so only weekends are skipped there.</p>
      )}
    </div>
  );
}
