import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { useBoard } from '../board-context';
import { formatTime } from '../lib/time';
import { Icon } from './icon';
import { Segments } from './segments';

export function SettingsMenu() {
  const { hour12, workStart, workEnd, set } = useBoard();
  const hours = Array.from({ length: 25 }, (_, i) => i);
  return (
    <Popover>
      <PopoverButton className="button max-xl:!px-3" aria-label="Settings" title="Settings">
        <Icon name="settings" className="size-5 xl:hidden" />
        <span className="max-xl:hidden">Settings</span>
      </PopoverButton>
      <PopoverPanel transition anchor={{ to: 'bottom end', gap: 8, padding: 12 }} className="pop origin-top-right z-40 grid w-[min(340px,calc(100vw-24px))] gap-4 rounded-2xl border border-line bg-card p-5 text-ink shadow-xl">
        <div>
          <p className="mb-1.5 text-sm text-soft">Clock</p>
          <Segments label="Clock style" value={hour12 ? '12' : '24'} options={{ 12: '3:00 PM', 24: '15:00' }} onChange={(v) => set({ hour12: v === '12' })} />
        </div>
        <div>
          <p className="mb-1.5 text-sm text-soft">Working hours, everywhere</p>
          <div className="grid grid-cols-2 gap-1.5">
            <select aria-label="Work starts" className="field" value={workStart} onChange={(e) => set({ workStart: +e.target.value })}>
              {hours.filter((h) => h < workEnd).map((h) => <option key={h} value={h}>{formatTime({ hour: h, minute: 0 }, hour12)}</option>)}
            </select>
            <select aria-label="Work ends" className="field" value={workEnd} onChange={(e) => set({ workEnd: +e.target.value })}>
              {hours.filter((h) => h > workStart && h < 24).map((h) => <option key={h} value={h}>{formatTime({ hour: h, minute: 0 }, hour12)}</option>)}
            </select>
          </div>
        </div>
      </PopoverPanel>
    </Popover>
  );
}
