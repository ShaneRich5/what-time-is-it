import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { useBoard } from '../board-context';
import { formatDate, formatTime, inZone, utcOffset, zoneName } from '../lib/time';
import { Icon } from './icon';
import { PlacePicker } from './place-picker';

/** Says which timezone counts as yours, where that came from, and lets you change it. */
export function HomeMenu() {
  const { now, home, homePicked, device, hour12, setHome } = useBoard();
  const local = inZone(now, home.zone);
  const elsewhere = homePicked && home.zone !== device.zone;
  return (
    <Popover className="min-w-0">
      <PopoverButton className="button max-w-full min-w-0 gap-1.5 !px-3 xl:!px-4" aria-label={`Your timezone is ${home.city}. Change it`} title="Your timezone">
        <span className="truncate">{home.city}</span>
        <span className="font-normal text-soft max-xl:hidden">{zoneName(now, home.zone, 'short') ?? utcOffset(now, home.zone)}</span>
        <Icon name="down" className="-mr-1 size-4 shrink-0" />
      </PopoverButton>
      <PopoverPanel transition anchor={{ to: 'bottom end', gap: 8, padding: 12 }} className="pop origin-top-right z-40 w-[min(340px,calc(100vw-24px))] rounded-2xl border border-line bg-card p-5 text-ink shadow-xl">
        {({ close }) => (
          <>
            <p className="text-sm text-soft">Your timezone</p>
            <p className="text-2xl leading-tight font-[650] tracking-tight">{home.city}</p>
            <p className="mt-1">{[zoneName(now, home.zone, 'long'), utcOffset(now, home.zone)].filter(Boolean).join(', ')}</p>
            <p className="tabular-nums">It's {formatTime(local, hour12)}, {formatDate(local)}.</p>
            <p className="mt-3 rounded-[10px] bg-field px-3 py-2 text-[15px]">
              {!homePicked ? 'This is your default, set by this device. It updates if you travel.'
                : elsewhere ? <>You picked this. Your default from this device is <strong className="font-semibold">{device.city}</strong>.</>
                  : 'You picked this. It matches the time on this device.'}
            </p>
            <p className="mt-4 mb-1.5 text-sm text-soft">Change it to</p>
            <PlacePicker label="Change your timezone to" value={null} placeholder="City or country" onChange={(p) => { setHome(p); close(); }} />
            {homePicked && (
              <button type="button" className="button mt-2 w-full !px-3" onClick={() => { setHome(null); close(); }}>
                <span className="truncate">Use my default, {device.city}</span>
              </button>
            )}
          </>
        )}
      </PopoverPanel>
    </Popover>
  );
}
