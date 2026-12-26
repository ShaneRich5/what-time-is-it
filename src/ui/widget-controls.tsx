import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Icon } from './icon';

interface Props {
  name: string;
  /** A phone shows one button per widget, and the rest only while arranging. */
  mode: 'desk' | 'phone' | 'arrange';
  collapsed: boolean;
  /** Clocks are small, so their buttons stay out of the way until needed. */
  quiet: boolean;
  /** Too close to the left edge for the options to open that way. */
  nearLeft: boolean;
  size: { w: number; min: number; cols: number };
  onDragStart: (e: PointerEvent, onTap: () => void) => void;
  onToggle: () => void;
  onRemove: () => void;
  onWidth: (w: number) => void;
  onHeight: (by: number) => void;
  onMove: (by: -1 | 1) => void;
  onUsualSize: () => void;
}

/** Move, collapse and remove. The drag handle also opens every option as buttons, for keyboards and small screens. */
export function WidgetControls({ name, mode, collapsed, quiet, nearLeft, size, onDragStart, onToggle, onRemove, onWidth, onHeight, onMove, onUsualSize }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLButtonElement>(null);

  const toggleOptions = () => setOpen((o) => !o);

  useEffect(() => {
    if (!open) return;
    const panel = root.current?.querySelector('[data-options]');
    panel?.querySelector<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true });
    panel?.scrollIntoView({ block: 'nearest' });
    const outside = (e: Event) => !root.current?.contains(e.target as Node) && setOpen(false);
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      handle.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const then = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  const fold = `${collapsed ? 'Expand' : 'Collapse'} ${name}`;
  if (mode === 'phone') {
    // Folded, the whole widget is the button. Open, it shrinks to the arrow so the content can be used.
    return (
      <button type="button" className={collapsed ? 'phone-open' : 'phone-fold'} aria-label={fold} aria-expanded={!collapsed} onClick={onToggle}>
        {!(quiet && collapsed) && <span className="phone-arrow"><Icon name="down" className={`size-5 transition-transform duration-300 ${collapsed ? '' : 'rotate-180'}`} /></span>}
      </button>
    );
  }

  const arranging = mode === 'arrange';
  const halves = arranging && size.min === 1;
  const full = size.w === size.cols;
  return (
    <div ref={root} className={`controls ${arranging ? (halves ? 'controls-below' : 'controls-side') : quiet ? 'controls-quiet' : ''} ${open ? 'controls-open' : ''}`}>
      <button
        ref={handle}
        type="button"
        className="control cursor-grab touch-none"
        aria-label={arranging ? `Move ${name}` : `Move or resize ${name}`}
        aria-expanded={open}
        title="Drag to move, click for options"
        onPointerDown={(e) => onDragStart(e, toggleOptions)}
        // Pointer taps are handled above, so this only answers the keyboard.
        onClick={(e) => e.detail === 0 && toggleOptions()}
      >
        <Icon name="dots" />
      </button>
      {!arranging && (
        <button type="button" className="control control-extra" aria-label={fold} aria-expanded={!collapsed} title={collapsed ? 'Expand' : 'Collapse'} onClick={onToggle}>
          <Icon name={collapsed ? 'down' : 'up'} />
        </button>
      )}
      {halves && (
        <button type="button" className="control" aria-pressed={full} aria-label={`${name} at full width`} onClick={() => onWidth(full ? 1 : size.cols)}>
          <Icon name="wide" />
        </button>
      )}
      <button type="button" className="control control-extra" aria-label={`Remove ${name}`} title="Remove" onClick={onRemove}>
        <Icon name="close" />
      </button>

      {open && (
        <div data-options role="group" aria-label={`Options for ${name}`} className={`options absolute top-full z-30 mt-1.5 grid w-60 scroll-m-4 gap-1 ${nearLeft ? 'left-0 origin-top-left' : 'right-0 origin-top-right'} rounded-2xl border border-line bg-card p-2 text-ink shadow-xl`}>
          {!collapsed && !arranging && (
            <>
              <Stepper label="Width" less="Narrower" more="Wider" canLess={size.w > size.min} canMore={size.w < size.cols} onStep={(by) => onWidth(size.w + by)} />
              <Stepper label="Height" less="Shorter" more="Taller" canLess canMore onStep={(by) => onHeight(by * 48)} />
              <button type="button" className="option" onClick={then(onUsualSize)}>Usual size</button>
              <hr className="mx-2 my-1 border-line" />
            </>
          )}
          <button type="button" className="option" onClick={() => onMove(-1)}>Move earlier</button>
          <button type="button" className="option" onClick={() => onMove(1)}>Move later</button>
          {!arranging && (
            <>
              <hr className="mx-2 my-1 border-line" />
              <button type="button" className="option" onClick={then(onToggle)}>{collapsed ? 'Expand' : 'Collapse'}</button>
              <button type="button" className="option" onClick={then(onRemove)}>Remove</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Stepper({ label, less, more, canLess, canMore, onStep }: { label: string; less: string; more: string; canLess: boolean; canMore: boolean; onStep: (by: -1 | 1) => void }) {
  return (
    <div className="flex items-center justify-between pl-3">
      <span>{label}</span>
      <span className="flex gap-1">
        <button type="button" className="step" aria-label={less} title={less} disabled={!canLess} onClick={() => onStep(-1)}>−</button>
        <button type="button" className="step" aria-label={more} title={more} disabled={!canMore} onClick={() => onStep(1)}>+</button>
      </span>
    </div>
  );
}
