import { createContext, useContext } from 'react';
import type { AskResult } from './lib/ask';
import type { Hours } from './lib/day';
import type { Place } from './lib/places';
import type { Instant } from './lib/time';

export type WidgetType =
  | 'convert' | 'add-time' | 'clock' | 'shared-day' | 'clock-changes' | 'between' | 'days-off'
  | 'quick-dates' | 'countdown' | 'timestamp';

/** Columns on the board: desktop, tablet, phone. Each remembers its own sizes. */
export type Cols = 12 | 6 | 2;

/** Only what was changed by hand. Anything missing uses the widget's usual size. */
export interface Size { w?: number; h?: number }

export interface WidgetInstance {
  id: string;
  type: WidgetType;
  /** Folded or not, for each screen size. Phones start folded, so they only show answers. */
  folded?: Partial<Record<Cols, boolean>>;
  /** Whether it's folded right now. The board works this out; saved boards from before `folded` have it too. */
  collapsed?: boolean;
  size?: Partial<Record<Cols, Size>>;
  /** Whatever the widget itself wants to remember. */
  data?: Record<string, unknown>;
}

/** Everything that is remembered between visits. */
export interface Settings extends Hours {
  home: Place;
  /** True once you choose a home yourself. Until then it follows the device. */
  homePicked: boolean;
  /** The place on the left of the converter. */
  them: Place;
  /** The board, in reading order. */
  widgets: WidgetInstance[];
  /** Places left out of the shared working day. */
  sittingOut: string[];
  hour12: boolean;
  /** Holiday calendars that count when working out business days. */
  regions: string[];
}

/** Every widget reads the same moment, so changing it in one place moves the whole board. */
export interface Board extends Settings {
  now: Instant;
  /** The moment on show: a picked one, or now. */
  at: Instant;
  live: boolean;
  /** One for each clock on the board, in order. */
  places: Place[];
  said: { text: string; result?: AskResult };
  notice: { text: string; undo?: () => void } | null;
  /** Where the device says you are, which is home by default. */
  device: Place;
  /** A phone-sized screen, which gets a simpler board. */
  phone: boolean;
  /** On a phone, the controls for moving things only show while arranging. */
  arranging: boolean;
  /** Set while showing a board from a link. Nothing is saved until it's kept. */
  trial: { problems: string[]; hadBoard: boolean } | null;
  /** The widget that was just added, so the board can bring it into view. */
  fresh: string | null;

  set: (change: Partial<Settings>) => void;
  /** Pass null to go back to following the device. */
  setHome: (place: Place | null) => void;
  show: (at: Instant | null) => void;
  say: (text: string, reading?: Place) => void;
  addWidget: (type: WidgetType, data?: Record<string, unknown>) => void;
  addClock: (place: Place) => void;
  removeWidget: (id: string) => void;
  changeWidget: (id: string, change: Partial<WidgetInstance>) => void;
  saveInWidget: (id: string, data: Record<string, unknown>) => void;
  orderWidgets: (ids: string[]) => void;
  resetLayout: () => void;
  /** Shows the board in a link, and says whether there was one. */
  openLink: (address: string) => boolean;
  keepBoard: () => void;
  dropBoard: () => void;
  dismiss: () => void;
  setArranging: (on: boolean) => void;
}

export const BoardContext = createContext<Board | null>(null);

export function useBoard() {
  const board = useContext(BoardContext);
  if (!board) throw new Error('useBoard needs a BoardProvider above it');
  return board;
}
