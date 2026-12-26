import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { useState } from 'react';
import { encode } from 'uqr';
import { useBoard } from '../board-context';
import { aiPrompt } from '../lib/ai-guide';
import { writeLink } from '../lib/board-link';
import { describeBoard, hasNames } from '../widgets/link';
import { Icon } from './icon';
import { useCopy } from './use-copy';

/** This page's own address, or the live site's when the board is embedded somewhere else. */
const siteUrl = () => (window.self === window.top && /^https?:$/.test(location.protocol) ? location.origin + location.pathname : __SITE__);

function QrCode({ text }: { text: string }) {
  const { size, data } = encode(text, { border: 2 });
  const d = data.flatMap((row, y) => row.flatMap((on, x) => (on ? `M${x} ${y}h1v1h-1z` : []))).join('');
  return (
    <svg role="img" aria-label="QR code for this board" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" className="size-32 shrink-0 rounded-lg bg-white">
      <path d={d} fill="#17122b" />
    </svg>
  );
}

function ShareLink() {
  const board = useBoard();
  const { copied, copy } = useCopy();
  const [names, setNames] = useState(false);
  const link = `${siteUrl()}#${writeLink(describeBoard(board, { at: board.live ? null : board.at, names }))}`;
  return (
    <section className="border-t border-line pt-4">
      <p className="font-semibold">Share this board</p>
      <p className="text-sm text-soft">
        They see it in their own timezone and choose whether to keep it.{!board.live && ' It opens at the time you’re showing now.'}
      </p>
      {hasNames(board) && (
        <label className="mt-2 flex min-h-11 items-center gap-2.5 text-[15px]">
          <input type="checkbox" className="size-5 accent-(--ink)" checked={names} onChange={(e) => setNames(e.target.checked)} />
          Include the names I gave clocks and countdowns
        </label>
      )}
      <div className="mt-2 flex items-center gap-4">
        {!board.phone && <QrCode text={link} />}
        <div className="min-w-0 flex-1">
          {!board.phone && <p className="mb-2 text-sm text-soft">Scan it to open this board on your phone.</p>}
          <button type="button" className="button w-full" onClick={() => copy(link)}>{copied?.ok ? 'Copied' : 'Copy link'}</button>
        </div>
      </div>
      {copied && !copied.ok && <p className="mt-2 rounded-[10px] bg-field px-3 py-2 text-sm break-all select-all">{link}</p>}
    </section>
  );
}

function SetUpWithAi() {
  const { copied, copy } = useCopy();
  return (
    <section>
      <p className="font-semibold">Set up with AI</p>
      <p className="text-sm text-soft">Paste this into any AI chat, add where you and your clients are, and it replies with a link to your board.</p>
      <button type="button" className="button button-strong mt-2.5 w-full" onClick={() => copy(aiPrompt(siteUrl()))}>{copied?.ok ? 'Copied. Now paste it into your AI' : 'Copy the prompt'}</button>
      {copied && !copied.ok && <textarea readOnly aria-label="Prompt for your AI" className="field mt-2 !h-32 py-2 text-sm" value={copied.text} onFocus={(e) => e.target.select()} />}
    </section>
  );
}

function OpenLink({ done }: { done: () => void }) {
  const { openLink } = useBoard();
  const [text, setText] = useState('');
  const [failed, setFailed] = useState(false);
  return (
    <form
      className="border-t border-line pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (openLink(text)) done();
        else setFailed(true);
      }}
    >
      <label htmlFor="board-link" className="font-semibold">Open a board link</label>
      <div className="mt-2 flex gap-1.5">
        <input id="board-link" className="field" placeholder="Paste it here" autoComplete="off" spellCheck={false} value={text} onChange={(e) => { setText(e.target.value); setFailed(false); }} />
        <button className="button shrink-0">Open</button>
      </div>
      {failed && <p role="alert" className="mt-2 text-[15px]">There's no board in that link. It should have something like #clocks=Berlin,Singapore at the end.</p>}
    </form>
  );
}

export function ShareMenu() {
  const { phone } = useBoard();
  return (
    <Popover>
      {phone
        ? <PopoverButton className="bar-button"><Icon name="share" />Share</PopoverButton>
        : (
          <PopoverButton className="button max-xl:!px-3" aria-label="Share" title="Share">
            <Icon name="share" className="size-5 xl:hidden" />
            <span className="max-xl:hidden">Share</span>
          </PopoverButton>
        )}
      <PopoverPanel transition anchor={{ to: phone ? 'top end' : 'bottom end', gap: 8, padding: 12 }} className="pop z-40 grid w-[min(400px,calc(100vw-24px))] origin-bottom-right gap-4 rounded-2xl border border-line bg-card p-5 text-ink shadow-xl sm:origin-top-right">
        {({ close }) => (
          <>
            <SetUpWithAi />
            <ShareLink />
            <OpenLink done={() => close()} />
          </>
        )}
      </PopoverPanel>
    </Popover>
  );
}
