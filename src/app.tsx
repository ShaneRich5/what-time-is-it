import { useBoard } from './board-context';
import { formatDate, formatTime, inZone } from './lib/time';
import { AddWidgetMenu } from './ui/add-widget-menu';
import { HomeMenu } from './ui/home-menu';
import { Notice } from './ui/notice';
import { PhoneBar } from './ui/phone-bar';
import { SettingsMenu } from './ui/settings-menu';
import { ShareMenu } from './ui/share-menu';
import { TrialBanner } from './ui/trial-banner';
import { WidgetGrid } from './ui/widget-grid';

export function App() {
  const { at, live, home, hour12, widgets, phone, show, resetLayout } = useBoard();
  const local = inZone(at, home.zone);
  return (
    <div className="mx-auto max-w-[1320px] px-3 pb-32 sm:px-5 sm:pb-24">
      <header className="top-0 z-30 -mx-3 mb-1 bg-(--ground) px-4 py-3 text-(--on-ground) transition-colors duration-600 sm:sticky sm:-mx-5 sm:px-6">
        <div className="flex min-h-11 items-center gap-2 sm:flex-wrap xl:gap-3">
          <h1 className="mr-auto shrink-0 text-xl xl:text-2xl font-[680] tracking-tight [font-stretch:112%]">TimeStack</h1>
          {!phone && (
            <>
              <p className="tabular-nums">{live ? 'Showing now' : <><span className="max-xl:hidden">Showing </span>{formatDate(local)}, {formatTime(local, hour12)}</>}</p>
              {!live && <button type="button" className="button button-strong" onClick={() => show(null)}>Back to now</button>}
            </>
          )}
          <HomeMenu />
          {!phone && <><AddWidgetMenu /><ShareMenu /></>}
          <SettingsMenu />
        </div>
      </header>
      <main>
        <TrialBanner />
        <WidgetGrid />
        {!widgets.length && (
          <div className="card mx-auto mt-6 max-w-md text-center">
            <h2>Your board is empty</h2>
            <p className="mt-2 text-soft">Pick what you need from Add widget, or start again from the usual board.</p>
            <button type="button" className="button button-strong mt-4" onClick={resetLayout}>Bring back the usual board</button>
          </div>
        )}
      </main>
      {phone && <PhoneBar />}
      <Notice />
    </div>
  );
}
