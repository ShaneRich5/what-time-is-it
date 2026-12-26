import { useEffect, useState } from 'react';
import { useBoard } from '../board-context';

export function Notice() {
  const { notice, dismiss } = useBoard();
  // Keep the last words on screen while the message slides away.
  const [last, setLast] = useState(notice);
  if (notice && notice !== last) setLast(notice);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(dismiss, 8000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new notice restarts the clock, a new board doesn't
  }, [notice]);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-3 top-3 z-50 sm:top-auto sm:bottom-4 flex justify-center">
      {last && (
        <p inert={!notice} className={`notice ${notice ? 'notice-on' : ''} flex max-w-full items-center gap-2 rounded-2xl bg-ink py-1.5 pr-1.5 pl-5 text-card shadow-xl`}>
          <span className="truncate">{last.text}</span>
          {last.undo && <button type="button" className="min-h-11 rounded-xl px-4 font-semibold underline underline-offset-4" onClick={last.undo}>Undo</button>}
        </p>
      )}
    </div>
  );
}
