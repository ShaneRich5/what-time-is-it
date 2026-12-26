import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { useBoard, type WidgetType } from '../board-context';
import { WIDGETS } from '../widgets';
import { Icon } from './icon';
import { PlacePicker } from './place-picker';

/** Everything that can go on the board, and what's already there. */
export function AddWidgetMenu() {
  const { widgets, phone, addWidget, addClock, removeWidget, resetLayout } = useBoard();
  return (
    <Popover>
      {phone
        ? <PopoverButton className="bar-button" aria-label="Add widget"><Icon name="plus" />Add</PopoverButton>
        : <PopoverButton className="button max-xl:!px-3" aria-label="Add widget">Add<span className="max-xl:hidden">&nbsp;widget</span></PopoverButton>}
      <PopoverPanel transition anchor={{ to: phone ? 'top end' : 'bottom end', gap: 8, padding: 12 }} className="pop origin-bottom-right sm:origin-top-right z-40 w-[min(420px,calc(100vw-24px))] rounded-2xl border border-line bg-card p-5 text-ink shadow-xl">
        {({ close }) => (
          <>
            <p className="font-semibold">Clock</p>
            <p className="mb-2 text-sm text-soft">{WIDGETS.clock.about}</p>
            <PlacePicker label="Add a clock for" value={null} placeholder="City or country" onChange={(p) => { addClock(p); close(); }} />
            <ul className="mt-3">
              {(Object.keys(WIDGETS) as WidgetType[]).filter((t) => t !== 'clock').map((type) => {
                const { title, about, many } = WIDGETS[type];
                const there = widgets.filter((w) => w.type === type);
                const remove = there.length > 0 && !many;
                return (
                  <li key={type} className="flex items-center justify-between gap-4 border-t border-line py-2.5">
                    <span className="min-w-0">
                      <span className="block font-semibold">{title}</span>
                      <span className="block text-sm text-soft">{about}</span>
                    </span>
                    <button
                      type="button"
                      className={`button shrink-0 !px-3 ${remove ? '' : 'button-strong'}`}
                      aria-label={`${remove ? 'Remove' : 'Add'} ${title}`}
                      onClick={() => {
                        if (remove) return removeWidget(there[0].id);
                        addWidget(type);
                        close();
                      }}
                    >
                      {remove ? 'Remove' : there.length ? 'Add another' : 'Add'}
                    </button>
                  </li>
                );
              })}
            </ul>
            <button type="button" className="mt-2 min-h-11 text-sm font-semibold underline underline-offset-4" onClick={() => { resetLayout(); close(); }}>Reset the layout, keep my clocks</button>
          </>
        )}
      </PopoverPanel>
    </Popover>
  );
}
