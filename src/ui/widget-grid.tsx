import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { useBoard, type Cols, type Size, type WidgetInstance } from '../board-context';
import { arrange, shareRow, type Slot } from '../lib/layout';
import { WidgetContext } from '../widget-context';
import { isFolded, WIDGETS, widgetName } from '../widgets';
import { Crossfade } from './crossfade';
import { calm, GLIDE, topsIn } from './motion';
import { WidgetControls } from './widget-controls';

const GAP = 12;
const START_DRAG = 5;

/** Lets the stylesheet switch the cursor and stop text selection while something is being dragged. */
function setBusy(what?: 'moving' | 'stretching') {
  if (what) document.documentElement.dataset.busy = what;
  else delete document.documentElement.dataset.busy;
}

/** The width of every widget in columns. Clocks share their rows evenly while they're all side by side. */
function widthsOf(widgets: WidgetInstance[], cols: Cols) {
  const widths = new Map<string, number>();
  const clocks = widgets.filter((w) => w.type === 'clock').length;
  for (let i = 0; i < widgets.length; i++) {
    const spec = WIDGETS[widgets[i].type];
    let end = i;
    while (widgets[i].type === 'clock' && widgets[end + 1]?.type === 'clock') end++;
    if (widgets[i].type !== 'clock' || end - i + 1 < clocks) {
      widths.set(widgets[i].id, widgets[i].size?.[cols]?.w ?? spec.w[cols]);
      continue;
    }
    const run = widgets.slice(i, end + 1);
    shareRow(run.map((w) => w.size?.[cols]?.w), cols, spec.w[cols], spec.min[cols]).forEach((w, k) => widths.set(run[k].id, w));
    i = end;
  }
  return widths;
}

function layOut(widgets: WidgetInstance[], heights: Record<string, number>, cols: Cols) {
  const widths = widthsOf(widgets, cols);
  return arrange(widgets.map((w) => {
    const content = heights[w.id] ?? 200;
    const tall = w.collapsed ? undefined : w.size?.[cols]?.h;
    return { id: w.id, w: widths.get(w.id)!, h: Math.max(content, tall ?? 0), stretch: !w.collapsed && tall === undefined };
  }), cols, GAP);
}

export function WidgetGrid() {
  const { widgets: saved, fresh, phone, arranging, changeWidget, removeWidget, orderWidgets } = useBoard();
  const board = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; order: string[] } | null>(null);
  /** While stretching, `size` is where it will settle and `live` is where the pointer has it. */
  const [sizing, setSizing] = useState<{ id: string; size: Size; live: Live } | null>(null);
  /** The order in the page. It trails the order on screen, because moving an element would cut its animation short. */
  const [pageOrder, setPageOrder] = useState(() => saved.map((w) => w.id));

  const cols: Cols = phone ? 2 : width >= 940 ? 12 : 6;
  // Arranging folds everything, so the whole board is in reach while you move things.
  const widgets = useMemo(() => saved.map((w) => ({ ...w, collapsed: arranging || isFolded(w, cols) })), [saved, cols, arranging]);
  const column = (width - GAP * (cols - 1)) / cols;
  const left = (x: number) => x * (column + GAP);
  const across = (w: number) => w * column + (w - 1) * GAP;

  useLayoutEffect(() => {
    const el = board.current!;
    let timer = 0;
    let last = el.clientWidth;
    const watch = new ResizeObserver(() => {
      // The board's height changes all the time. Only a new width means the window was resized.
      if (el.clientWidth === last) return;
      last = el.clientWidth;
      // Keep up with the window directly instead of gliding after it.
      el.dataset.still = '';
      clearTimeout(timer);
      timer = window.setTimeout(() => delete el.dataset.still, 150);
      flushSync(() => setWidth(last));
    });
    setWidth(last);
    watch.observe(el);
    return () => {
      clearTimeout(timer);
      watch.disconnect();
    };
  }, []);

  const report = useCallback((id: string, h: number) => {
    setHeights((old) => (Math.abs((old[id] ?? -9) - h) < 0.75 ? old : { ...old, [id]: h }));
  }, []);

  // What the board looks like right now, including a drag or resize that isn't finished.
  const shown = useMemo(() => {
    const list = drag ? drag.order.flatMap((id) => widgets.find((w) => w.id === id) ?? []) : widgets;
    return sizing ? list.map((w) => (w.id === sizing.id ? { ...w, size: { ...w.size, [cols]: sizing.size } } : w)) : list;
  }, [widgets, drag, sizing, cols]);
  const { slots, height } = useMemo(() => layOut(shown, heights, cols), [shown, heights, cols]);

  // Widgets that were just taken off stay a moment longer to fade out. Undo picks them up mid-fade.
  const [track, setTrack] = useState<{ widgets: WidgetInstance[]; leaving: { widget: WidgetInstance; slot: Slot }[] }>({ widgets, leaving: [] });
  if (track.widgets !== widgets) {
    const here = new Set(widgets.map((w) => w.id));
    const gone = track.widgets.filter((w) => !here.has(w.id));
    const last = gone.length ? layOut(track.widgets, heights, cols).slots : undefined;
    setTrack({
      widgets,
      leaving: [...track.leaving.filter((l) => !here.has(l.widget.id)), ...gone.map((widget) => ({ widget, slot: last!.get(widget.id)! }))],
    });
  }
  const { leaving } = track;
  useEffect(() => {
    if (!leaving.length) return;
    const timer = setTimeout(() => setTrack((t) => ({ ...t, leaving: t.leaving.filter((l) => !leaving.includes(l)) })), 260);
    return () => clearTimeout(timer);
  }, [leaving]);

  // Once everything has settled, match the page to the screen so Tab and screen readers follow what's shown.
  useEffect(() => {
    const ids = widgets.map((w) => w.id);
    if (drag || sizing || ids.join() === pageOrder.join()) return;
    const timer = setTimeout(() => {
      const focused = document.activeElement as HTMLElement | null;
      flushSync(() => setPageOrder(ids));
      if (focused?.isConnected && focused !== document.activeElement) focused.focus({ preventScroll: true });
    }, GLIDE.duration + 160);
    return () => clearTimeout(timer);
  }, [widgets, drag, sizing, pageOrder]);

  const rank = (id: string) => (pageOrder.includes(id) ? pageOrder.indexOf(id) : pageOrder.length);
  const inPage = [
    ...widgets.map((widget) => ({ widget, slot: slots.get(widget.id)!, gone: false })),
    ...leaving.map((l) => ({ ...l, gone: true })),
  ].sort((a, b) => rank(a.widget.id) - rank(b.widget.id));

  function follow(e: PointerEvent, onMove: (x: number, y: number) => void, onEnd: (done: boolean) => void) {
    const origin = board.current!;
    let last = { x: e.clientX, y: e.clientY };
    let frame = 0;
    const update = () => {
      const box = origin.getBoundingClientRect();
      onMove(last.x - box.left, last.y - box.top);
    };
    // Keep scrolling while the pointer rests near the top or bottom of the window.
    const floor = innerHeight - (phone ? 140 : 70);
    const scroll = () => {
      const speed = last.y < 90 ? (last.y - 90) / 5 : last.y > floor ? (last.y - floor) / 5 : 0;
      if (speed) {
        scrollBy(0, speed);
        update();
      }
      frame = requestAnimationFrame(scroll);
    };
    const move = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      last = { x: ev.clientX, y: ev.clientY };
      update();
    };
    const finish = (done: boolean) => {
      cancelAnimationFrame(frame);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', cancel);
      removeEventListener('keydown', key);
      setBusy();
      onEnd(done);
    };
    const up = (ev: globalThis.PointerEvent) => ev.pointerId === e.pointerId && finish(true);
    const cancel = () => finish(false);
    const key = (ev: KeyboardEvent) => ev.key === 'Escape' && finish(false);
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', cancel);
    addEventListener('keydown', key);
    frame = requestAnimationFrame(scroll);
  }

  function startDrag(id: string, e: PointerEvent, onTap?: () => void) {
    if (e.button !== 0) return;
    const box = board.current!.getBoundingClientRect();
    // Take hold of it where it is now, which may be halfway to somewhere else.
    const now = e.currentTarget.closest('.slot')!.getBoundingClientRect();
    const hold = { x: e.clientX - now.left, y: e.clientY - now.top };
    const from = { x: e.clientX - box.left, y: e.clientY - box.top };
    const others = widgets.filter((w) => w.id !== id);
    const moving = widgets.find((w) => w.id === id)!;
    // Try the widget in every position once. The best one is wherever it lands closest to the pointer.
    const options = Array.from({ length: others.length + 1 }, (_, i) => {
      const order = others.toSpliced(i, 0, moving);
      const at = layOut(order, heights, cols).slots.get(id)!;
      return { order: order.map((w) => w.id), x: left(at.x), y: at.y };
    });
    let order: string[] | null = null;
    follow(e, (px, py) => {
      if (!order && Math.hypot(px - from.x, py - from.y) < START_DRAG) return;
      setBusy('moving');
      const x = px - hold.x, y = py - hold.y;
      const away = (o: { x: number; y: number }) => Math.hypot(o.x - x, o.y - y);
      order = options.reduce((best, o) => (away(o) < away(best) - 1 ? o : best)).order;
      setDrag({ id, x, y, order });
    }, (done) => {
      if (order) {
        // Letting go also counts as a click, which would unfold a collapsed widget.
        const swallow = (ev: Event) => ev.stopPropagation();
        addEventListener('click', swallow, { capture: true, once: true });
        setTimeout(() => removeEventListener('click', swallow, { capture: true }));
      }
      if (done && order) orderWidgets(order);
      else if (done) onTap?.();
      setDrag(null);
    });
  }

  function startStretch(widget: WidgetInstance, e: PointerEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    const slot = slots.get(widget.id)!;
    const box = board.current!.getBoundingClientRect();
    const from = { x: e.clientX - box.left, y: e.clientY - box.top };
    const before = widget.size?.[cols] ?? {};
    let size: Size | null = null;
    setBusy('stretching');
    follow(e, (px, py) => {
      const dx = px - from.x, dy = py - from.y;
      const w = Math.min(cols - slot.x, Math.max(WIDGETS[widget.type].min[cols], Math.round((across(slot.w) + dx + GAP) / (column + GAP))));
      size = { ...before };
      if (w !== slot.w) size.w = w;
      if (Math.abs(dy) > 14) size.h = Math.max(60, Math.round((slot.h + dy) / 8) * 8);
      const least = across(WIDGETS[widget.type].min[cols]) - 24, most = width - left(slot.x);
      setSizing({ id: widget.id, size, live: { w: Math.min(most, Math.max(least, across(slot.w) + dx)), h: Math.max(60, slot.h + dy) } });
    }, (done) => {
      if (done && size) resize(widget, size);
      setSizing(null);
    });
  }

  /** The widget someone just opened on a phone, and how tall it was before. */
  const opened = useRef<{ id: string; h: number } | null>(null);
  function toggle(widget: WidgetInstance) {
    if (phone && widget.collapsed) opened.current = { id: widget.id, h: slots.get(widget.id)!.h };
    changeWidget(widget.id, { folded: { ...widget.folded, [cols]: !widget.collapsed } });
  }
  // Bring the rest of it into view if it opened below the edge of the screen.
  useEffect(() => {
    const slot = opened.current && slots.get(opened.current.id);
    if (!slot || slot.h === opened.current!.h) return;
    opened.current = null;
    const top = board.current!.getBoundingClientRect().top + slot.y;
    const by = Math.min(top - 12, top + slot.h - (innerHeight - 96));
    if (by > 0) scrollBy({ top: by, behavior: calm() ? 'auto' : 'smooth' });
  }, [slots]);

  // Growing makes room at once, so there's somewhere to scroll to. Shrinking glides, so the page doesn't lurch.
  const total = widgets.length ? height : 0;
  useLayoutEffect(() => {
    const el = board.current!;
    el.style.transition = total > (parseFloat(el.style.height) || 0) ? 'none' : '';
    el.style.height = `${total}px`;
  }, [total]);

  const resize = (widget: WidgetInstance, size: Size | undefined) => changeWidget(widget.id, { size: { ...widget.size, [cols]: size } });

  function move(id: string, by: -1 | 1) {
    const ids = widgets.map((w) => w.id);
    const i = ids.indexOf(id);
    if (i + by < 0 || i + by >= ids.length) return;
    orderWidgets(ids.toSpliced(i, 1).toSpliced(i + by, 0, id));
  }

  // Hold still until the first layout has settled, so the board doesn't assemble itself on load.
  useEffect(() => {
    const el = board.current!;
    let timer = 0;
    document.fonts.ready.then(() => { timer = window.setTimeout(() => (el.dataset.ready = ''), 60); });
    return () => clearTimeout(timer);
  }, []);

  const target = drag?.id ?? sizing?.id;
  return (
    <div ref={board} className="board">
      {target && <div aria-hidden className="target" style={place(slots.get(target)!)} />}
      {width > 0 && inPage.map(({ widget, slot, gone }) => {
        const held = drag?.id === widget.id;
        const below = arranging && WIDGETS[widget.type].min[cols] === 1;
        return (
          <WidgetSlot
            key={widget.id}
            widget={widget}
            extra={Math.max(0, slot.h - (heights[widget.id] ?? slot.h))}
            contentWidth={across(slot.w)}
            look={`${cols}/${slot.w}`}
            live={sizing?.id === widget.id ? sizing.live : undefined}
            gone={gone}
            tall={(sizing?.id === widget.id ? sizing.size : widget.size?.[cols])?.h}
            style={held ? { ...place(slot), transform: `translate(${drag.x}px, ${drag.y}px)` } : place(slot)}
            held={held}
            clear={below ? 'pb-13' : phone && !arranging ? 'pr-9' : 'pr-24'}
            fresh={fresh === widget.id}
            onHeight={report}
            onToggle={() => toggle(widget)}
            onGrab={(e) => startDrag(widget.id, e)}
          >
            <WidgetControls
              name={widgetName(widget)}
              mode={arranging ? 'arrange' : phone ? 'phone' : 'desk'}
              collapsed={!!widget.collapsed}
              quiet={widget.type === 'clock'}
              nearLeft={left(slot.x) + across(slot.w) < 260}
              size={{ w: slot.w, min: WIDGETS[widget.type].min[cols], cols }}
              onDragStart={(e, onTap) => startDrag(widget.id, e, onTap)}
              onToggle={() => toggle(widget)}
              onRemove={() => removeWidget(widget.id)}
              onWidth={(w) => resize(widget, { ...widget.size?.[cols], w })}
              onHeight={(by) => resize(widget, { ...widget.size?.[cols], h: Math.max(heights[widget.id] ?? 60, slot.h + by) })}
              onUsualSize={() => resize(widget, undefined)}
              onMove={(by) => move(widget.id, by)}
            />
            {!widget.collapsed && !phone && (
              <div
                className="stretch"
                title="Drag to stretch. Double-click for the usual size."
                onPointerDown={(e) => startStretch(widget, e)}
                onDoubleClick={() => resize(widget, undefined)}
              />
            )}
          </WidgetSlot>
        );
      })}
    </div>
  );

  function place(slot: Slot) {
    return { width: across(slot.w), height: slot.h, transform: `translate(${left(slot.x)}px, ${slot.y}px)` };
  }
}

interface Live { w: number; h: number }

interface SlotProps {
  widget: WidgetInstance;
  /** Height to use up beyond what the content needs. */
  extra: number;
  /** The width the content is laid out at. It changes at once and dissolves, while the edges glide. */
  contentWidth: number;
  look: string;
  live?: Live;
  tall?: number;
  style: React.CSSProperties & { height: number };
  held: boolean;
  clear: string;
  gone: boolean;
  fresh: boolean;
  onHeight: (id: string, h: number) => void;
  onToggle: () => void;
  onGrab: (e: PointerEvent) => void;
  children: React.ReactNode;
}

function WidgetSlot({ widget, extra, contentWidth, look, live, tall, style, held, clear, gone, fresh, onHeight, onToggle, onGrab, children }: SlotProps) {
  const outer = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLElement>(null);
  const known = useRef<number | null>(null);
  const before = useRef<Map<Element, number>>(new Map());
  const settle = useRef(() => {});
  const { id, type, collapsed } = widget;
  const { Widget } = WIDGETS[type];

  /**
   * Finds the height the content needs and hands out the spare height. When the content itself grows or
   * shrinks, the spare height first makes up the difference, so nothing below the change jumps.
   */
  useLayoutEffect(() => {
    settle.current = () => {
      const section = frame.current, box = content.current, slot = outer.current;
      if (!section || !box || !slot || gone) return;
      const spare = (px: number, glide: boolean) => {
        section.style.transition = glide ? '' : 'none';
        section.style.setProperty('--extra', `${px}px`);
        if (glide) return;
        void getComputedStyle(section).paddingBottom;
        section.style.transition = '';
      };
      const need = () => {
        const css = getComputedStyle(section);
        const used = collapsed ? 0 : parseFloat(css.getPropertyValue('--extra')) || 0;
        return { used, height: parseFloat(css.height) - used };
      };
      if (collapsed) spare(0, false);

      if (live) {
        const now = need().height;
        box.style.width = `${contentWidth}px`;
        const settled = need().height;
        box.style.width = `${live.w}px`;
        spare(Math.max(0, live.h - now), false);
        slot.style.height = `${Math.max(now, live.h)}px`;
        known.current = settled;
        onHeight(id, settled);
        return;
      }
      const { used, height } = need();
      const change = known.current === null ? 0 : height - known.current;
      if (!collapsed && Math.abs(change) >= 0.75) spare(Math.max(0, used - change), false);
      if (known.current === null || Math.abs(change) >= 0.75) known.current = height;
      slot.style.height = `${style.height}px`;
      onHeight(id, height);
      if (!collapsed) spare(extra, true);
    };
    settle.current();

    // Slide whatever moved inside, and fade in whatever is new.
    const was = before.current;
    before.current = new Map();
    if (!was.size || live || calm()) return;
    for (const [el, top] of topsIn(content.current!)) {
      const old = was.get(el);
      if (old === undefined) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
      else if (Math.abs(old - top) > 1) el.animate([{ translate: `0 ${old - top}px` }, { translate: '0 0' }], GLIDE);
    }
  });

  useLayoutEffect(() => {
    // Content can also change on its own, for example when the font loads.
    const watch = new ResizeObserver(() => flushSync(() => settle.current()));
    watch.observe(frame.current!);
    return () => watch.disconnect();
  }, [collapsed]);

  useLayoutEffect(() => {
    if (calm() || !outer.current!.closest('[data-ready]')) return;
    const el = outer.current!;
    // Appear in place rather than flying in from the corner.
    el.style.transition = 'none';
    void el.offsetWidth;
    const timer = requestAnimationFrame(() => (el.style.transition = ''));
    pane.current!.animate([{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], GLIDE);
    return () => cancelAnimationFrame(timer);
  }, []);

  useEffect(() => {
    if (!fresh) return;
    // Wait a frame, so the page has grown to fit the new widget before scrolling to it.
    const timer = requestAnimationFrame(() => outer.current?.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }));
    const ring = (color: string) => ({ outline: `4px solid ${color}`, outlineOffset: '0px' });
    pane.current!.animate([ring('var(--focus)'), { ...ring('var(--focus)'), offset: 0.55 }, ring('transparent')], { duration: 1900, easing: 'ease-out' });
    return () => cancelAnimationFrame(timer);
  }, [fresh]);

  return (
    <div ref={outer} inert={gone} className={`slot ${held ? 'slot-held' : ''} ${live ? 'slot-live' : ''} ${gone ? 'slot-gone' : ''}`} style={live ? { ...style, width: live.w, height: live.h } : style}>
      <div ref={pane} className="pane">
        <Crossfade box={content} look={live ? 'live' : `${look}/${!!collapsed}`} quietLook="live" onBefore={(tops) => { before.current = tops; }}>
          <div ref={content} className="content" style={{ width: live ? live.w : contentWidth }}>
            <WidgetContext
              value={{
                widget, tall, clear, frame, toggle: onToggle,
                grab(e) {
                  // A mouse can drag from the title. Touch needs the title for scrolling, so it uses the handle.
                  if (e.pointerType === 'mouse' && !(e.target as Element).closest('input, button, a, select, label')) onGrab(e);
                },
              }}
            >
              <Widget />
            </WidgetContext>
          </div>
        </Crossfade>
      </div>
      {children}
    </div>
  );
}
