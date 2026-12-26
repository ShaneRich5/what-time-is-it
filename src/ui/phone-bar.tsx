import { useBoard } from '../board-context';
import { formatDate, formatTime, inZone } from '../lib/time';
import { AddWidgetMenu } from './add-widget-menu';
import { Icon } from './icon';
import { ShareMenu } from './share-menu';

/** On a phone, the moment on show and the board's actions stay within thumb's reach. */
export function PhoneBar() {
  const { at, live, home, hour12, arranging, setArranging, show, widgets } = useBoard();
  const local = inZone(at, home.zone);
  const time = formatTime(local, hour12);
  return (
    <div role="toolbar" aria-label="Board" className="phone-bar">
      {arranging ? <p className="min-w-0 flex-1 pl-2 text-[15px] leading-snug">Drag the dots to move things around.</p>
        : live ? (
          <p className="min-w-0 flex-1 pl-2 leading-tight">
            <span className="block font-semibold tabular-nums">{time}</span>
            <span className="block text-sm text-soft">Showing now</span>
          </p>
        ) : (
          <div className="min-w-0 flex-1">
            <button type="button" className="button button-strong !block !h-auto max-w-full !px-3.5 py-1.5 text-left leading-tight" onClick={() => show(null)}>
              <span className="block truncate tabular-nums">{time} {formatDate(local)}</span>
              <span className="block text-sm font-normal underline underline-offset-3">Back to now</span>
            </button>
          </div>
        )}
      <AddWidgetMenu />
      {!arranging && <ShareMenu />}
      {arranging
        ? <button type="button" className="button button-strong" onClick={() => setArranging(false)}>Done</button>
        : widgets.length > 0 && <button type="button" className="bar-button" onClick={() => setArranging(true)}><Icon name="arrange" />Arrange</button>}
    </div>
  );
}
