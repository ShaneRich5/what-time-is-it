import type { ReactNode } from 'react';
import { useBoard } from '../board-context';
import { useWidget } from '../widget-context';

/** The outer element of every widget. Its height must come from its content plus var(--extra), which the board sets. */
export function WidgetShell({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  const { widget, frame, toggle } = useWidget();
  const { arranging } = useBoard();
  const opens = widget.collapsed && !arranging;
  return (
    <section
      ref={frame}
      aria-label={label}
      className={`@container ${className} ${opens ? 'cursor-pointer' : ''}`}
      onClick={opens ? toggle : undefined}
    >
      {children}
    </section>
  );
}

interface Props {
  title: string;
  /** Wraps the title, for example to make it a label. */
  heading?: ReactNode;
  /** The answer in a few words. All that's left when the widget is collapsed. */
  summary: ReactNode;
  className?: string;
  /** Set when something inside already uses the spare height through var(--extra). */
  fills?: boolean;
  children: ReactNode;
}

/** The usual widget: a card with a title, which folds down to its title and its answer. */
export function Widget({ title, heading, summary, className = '', fills, children }: Props) {
  const { widget, grab, clear } = useWidget();
  if (widget.collapsed) {
    return (
      <WidgetShell label={title} className="card !py-3.5">
        <div onPointerDown={grab} className={clear}>
          <h2 className="truncate !text-sm !font-normal text-soft">{title}</h2>
          <p className="truncate text-[17px] font-semibold tabular-nums">{summary}</p>
        </div>
      </WidgetShell>
    );
  }
  return (
    <WidgetShell label={title} className={`card ${fills ? '' : 'pads'} ${className}`}>
      <div onPointerDown={grab} className="widget-head"><h2>{heading ?? title}</h2></div>
      {children}
    </WidgetShell>
  );
}
