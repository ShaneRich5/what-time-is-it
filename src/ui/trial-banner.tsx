import { useBoard } from '../board-context';

/** Shown over a board that came from a link, until it's kept or put aside. */
export function TrialBanner() {
  const { trial, keepBoard, dropBoard } = useBoard();
  if (!trial) return null;
  return (
    <section aria-label="Board from a link" className="card mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 !py-4">
      <div className="min-w-0 flex-1 basis-72">
        <h2>This board came from a link</h2>
        <p className="mt-0.5 text-soft">{trial.hadBoard ? 'Your own board is still saved. Keeping this one replaces it.' : 'Keep it and it will be here next time.'}</p>
        {trial.problems.length > 0 && (
          <ul className="mt-2 grid gap-0.5">
            {trial.problems.map((p) => <li key={p}>{p}</li>)}
          </ul>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="button" onClick={dropBoard}>{trial.hadBoard ? 'Go back to mine' : 'Use the usual board'}</button>
        <button type="button" className="button button-strong" onClick={keepBoard}>Keep this board</button>
      </div>
    </section>
  );
}
