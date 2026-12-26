import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { BoardContext, type Board, type Settings, type WidgetInstance } from './board-context';
import { ask, type AskResult } from './lib/ask';
import { readLink } from './lib/board-link';
import { currentHome, deviceZone, moveHome } from './lib/home';
import { nameOf, placeByCity, placeForZone, type Place } from './lib/places';
import { inZone, now as readClock, prefersHour12, skyAt, type Instant } from './lib/time';
import { clockFor, newId, placeOf, usualBoard, widgetName, WIDGETS } from './widgets';
import { openBoard } from './widgets/link';

const KEY = 'timestack.v1';

const placesOn = (widgets: WidgetInstance[]) => widgets.filter((w) => w.type === 'clock').map(placeOf);

const phoneScreen = matchMedia('(max-width: 639.98px)');
function watchScreen(changed: () => void) {
  phoneScreen.addEventListener('change', changed);
  return () => phoneScreen.removeEventListener('change', changed);
}

function load(): Settings {
  const home = placeForZone(deviceZone());
  const places = ['London', 'Dubai', 'Mumbai', 'Sydney'].flatMap((c) => placeByCity(c) ?? []).filter((p) => p.zone !== home.zone);
  const first: Settings = { home, homePicked: false, them: places[0], widgets: usualBoard(places), sittingOut: [], hour12: prefersHour12, workStart: 9, workEnd: 17, regions: home.region ? [home.region] : [] };
  try {
    // Boards saved before widgets existed have a list of places instead.
    const { places: saved, ...rest } = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings> & { places?: Place[] };
    const widgets = rest.widgets?.filter((w) => w.type in WIDGETS && (w.type !== 'clock' || w.data?.place)) ?? (saved ? usualBoard(saved) : first.widgets);
    const all = { ...first, ...rest, widgets };
    return { ...all, ...currentHome({ ...all, homePicked: rest.home ? rest.homePicked : false }, deviceZone()) };
  } catch {
    return first;
  }
}

function hasSavedBoard() {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

/** The board in an address, on trial until someone decides to keep it. */
function fromLink(address: string) {
  const link = readLink(address);
  if (!link) return null;
  const { settings, at, problems } = openBoard(link, load());
  return { settings, at, trial: { problems, hadBoard: hasSavedBoard() } };
}

/** Takes the board out of the address bar once it's been dealt with, so a reload doesn't bring it back. */
function clearAddress() {
  if (!location.hash && !location.search) return;
  try {
    history.replaceState(null, '', location.pathname);
  } catch {
    // Some embedded pages can't change their address.
  }
}

export function BoardProvider({ children }: { children: ReactNode }) {
  const [first] = useState(() => fromLink(location.hash || location.search) ?? { settings: load(), at: null, trial: null });
  const [settings, setSettings] = useState(first.settings);
  const [trial, setTrial] = useState<Board['trial']>(first.trial);
  const [now, setNow] = useState(readClock);
  const [picked, setPicked] = useState<Instant | null>(first.at);
  const [said, setSaid] = useState<{ text: string; result?: AskResult }>({ text: '' });
  const [notice, setNotice] = useState<Board['notice']>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const phone = useSyncExternalStore(watchScreen, () => phoneScreen.matches);
  const [arrangingOn, setArranging] = useState(false);
  const at = picked ?? now;
  const [zone, setZone] = useState(deviceZone);
  const device = useMemo(() => placeForZone(zone), [zone]);
  // Land somewhere new with the board open, and it comes along unless you picked a home yourself.
  if (!settings.homePicked && settings.home.zone !== device.zone) setSettings({ ...settings, ...moveHome(settings, device, false) });

  // Nothing on the board shows seconds, so only re-render when the minute turns.
  useEffect(() => {
    const tick = () => {
      setZone(deviceZone());
      setNow((old) => {
        const next = readClock();
        return Math.floor(next.epochMilliseconds / 60_000) === Math.floor(old.epochMilliseconds / 60_000) ? old : next;
      });
    };
    const timer = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  useEffect(() => {
    if (trial) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      // Private windows can refuse storage. The board still works, it just won't be remembered.
    }
  }, [settings, trial]);

  const openLink = useCallback((address: string) => {
    const next = fromLink(address);
    if (!next) return false;
    setSettings(next.settings);
    setPicked(next.at);
    setTrial(next.trial);
    setSaid({ text: '' });
    setNotice(null);
    setArranging(false);
    scrollTo({ top: 0 });
    return true;
  }, []);
  useEffect(() => {
    const changed = () => openLink(location.hash);
    addEventListener('hashchange', changed);
    return () => removeEventListener('hashchange', changed);
  }, [openLink]);

  const sky = skyAt(inZone(at, settings.home.zone).hour);
  useEffect(() => {
    document.documentElement.dataset.sky = sky;
  }, [sky]);

  const set = useCallback((change: Partial<Settings>) => setSettings((s) => ({ ...s, ...change })), []);

  const show = useCallback((next: Instant | null) => {
    setPicked(next);
    setSaid({ text: '' });
  }, []);

  const changeWidget = useCallback((id: string, change: Partial<WidgetInstance>) => setSettings((s) => ({
    ...s, widgets: s.widgets.map((w) => (w.id === id ? { ...w, ...change } : w)),
  })), []);

  const saveInWidget = useCallback((id: string, data: Record<string, unknown>) => setSettings((s) => ({
    ...s, widgets: s.widgets.map((w) => (w.id === id ? { ...w, data: { ...w.data, ...data } } : w)),
  })), []);

  const { widgets } = settings;
  // Keep the same list until a clock really changes. Working out shared hours is the slowest thing here,
  // and folding or stretching a widget shouldn't set it off.
  const [places, setPlaces] = useState(() => placesOn(widgets));
  const placesNow = placesOn(widgets);
  if (placesNow.length !== places.length || placesNow.some((p, i) => p !== places[i])) setPlaces(placesNow);

  const arranging = phone && arrangingOn && widgets.length > 0;
  const board = useMemo((): Board => {
    const undo = (text: string) => setNotice({ text, undo: () => { set({ widgets }); setNotice(null); } });
    const add = (widget: WidgetInstance) => {
      // A new clock joins the other clocks. Anything else goes at the end.
      const lastClock = widget.type === 'clock' ? widgets.findLastIndex((w) => w.type === 'clock') : -1;
      set({ widgets: lastClock < 0 ? [...widgets, widget] : widgets.toSpliced(lastClock + 1, 0, widget) });
      setFresh(widget.id);
      undo(`Added ${widgetName(widget)}`);
    };
    return {
      ...settings, now, at, live: !picked, trial, openLink, places, said, notice, fresh, device, phone, arranging, set, show, changeWidget, saveInWidget, setArranging,
      say(text, reading) {
        const result = text.trim() ? ask(text, { ...settings, now: readClock(), saved: places, override: reading }) : undefined;
        setSaid({ text, result });
        if (!text.trim()) setPicked(null);
        if (!result?.ok) return;
        setPicked(result.instant);
        if (result.place.zone !== settings.home.zone) set({ them: result.place });
      },
      setHome(place) {
        const { home, homePicked, them, regions } = settings;
        const next = moveHome(settings, place ?? device, !!place && place.id !== device.id);
        set(next);
        setNotice({
          text: `Now on ${nameOf(next.home)} time`,
          undo: () => { set({ home, homePicked, them, regions }); setNotice(null); },
        });
      },
      addWidget(type, data) {
        const start = WIDGETS[type].create?.(inZone(now, settings.home.zone));
        // Open it even on a phone, since a new one usually needs setting up.
        add({ id: newId(type), type, folded: { 2: false }, data: start || data ? { ...start, ...data } : undefined });
        setArranging(false);
      },
      addClock(place) {
        const there = widgets.find((w) => w.type === 'clock' && placeOf(w).id === place.id);
        if (there) setFresh(there.id);
        else add(clockFor(place));
      },
      removeWidget(id) {
        const gone = widgets.find((w) => w.id === id);
        if (!gone) return;
        set({ widgets: widgets.filter((w) => w.id !== id) });
        undo(`Removed ${widgetName(gone)}`);
      },
      orderWidgets: (ids) => set({ widgets: ids.flatMap((id) => widgets.find((w) => w.id === id) ?? []) }),
      resetLayout() {
        set({ widgets: usualBoard([settings.them], widgets) });
        undo('Put the board back to how it started');
      },
      keepBoard() {
        const before = trial?.hadBoard ? load() : null;
        setTrial(null);
        clearAddress();
        setNotice({ text: 'This is your board now', undo: before ? () => { setSettings(before); setNotice(null); } : undefined });
      },
      dropBoard() {
        setSettings(load());
        setPicked(null);
        setTrial(null);
        setNotice(null);
        clearAddress();
      },
      dismiss: () => setNotice(null),
    };
  }, [settings, trial, openLink, widgets, places, now, at, picked, said, notice, fresh, device, phone, arranging, set, show, changeWidget, saveInWidget]);

  return <BoardContext value={board}>{children}</BoardContext>;
}
