import { createContext, useCallback, useContext, type PointerEvent, type RefObject } from 'react';
import { useBoard, type WidgetInstance } from './board-context';

export interface WidgetFrame {
  widget: WidgetInstance;
  /** Height set by hand, if any. Lists use it to decide how much to show. */
  tall?: number;
  /** Classes that keep a folded widget's text clear of its buttons. */
  clear: string;
  frame: RefObject<HTMLElement | null>;
  toggle: () => void;
  grab: (e: PointerEvent) => void;
}

export const WidgetContext = createContext<WidgetFrame | null>(null);

export function useWidget() {
  const widget = useContext(WidgetContext);
  if (!widget) throw new Error('useWidget only works inside a widget on the board');
  return widget;
}

/** Like useState, but remembered with this widget between visits. */
export function useSaved<T>(key: string, initial: T): [T, (value: T) => void] {
  const { widget } = useWidget();
  const { saveInWidget } = useBoard();
  const { id } = widget;
  const save = useCallback((value: T) => saveInWidget(id, { [key]: value }), [saveInWidget, id, key]);
  return [(widget.data?.[key] as T | undefined) ?? initial, save];
}
