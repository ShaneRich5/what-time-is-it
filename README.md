# TimeStack

A time board for working with people in other timezones. Type what a client said ("3pm Tuesday London") and every clock on the board moves to that moment.

## Widgets

| Widget | What it answers |
| --- | --- |
| What did they say? | What time is that for me? Reads plain phrases: `3pm Tuesday London`, `EOD Friday PT`, `14:00 CET on 5 January`, `2 weeks from now`, `10 business days from now`, or your own name for a client. |
| Clock | What time is it there, and are they at work, asleep or off? Rename one to the client's name. Wide ones show their working day in your time. |
| Add or subtract time | What date is 2 weeks, 10 business days or 36 hours from a given moment? Lists every holiday it skipped. |
| Time between two dates | How long is that, in hours and business days, across timezones? |
| Shared working hours | When is everyone at work? Drag the red marker to try a time. |
| When the gap changes | Which weeks is London 4 hours ahead instead of 5? |
| Days off coming up | Which public holidays are next where my clocks are? |
| Quick dates | What are 1 week, 30 days, end of quarter and so on? |
| Countdown | How many days and business days until a date I name? |
| Timestamps | What is this Unix or ISO time, and what's the moment on show in that form? |

### Arranging the board

- **Add or remove:** use **Add widget**, or the × on a widget. Both can be undone.
- **Move:** drag the dotted handle, or the title with a mouse.
- **Stretch:** drag the bottom right corner. Double-click it for the usual size.
- **Collapse:** use the arrow. A collapsed widget still shows its answer.
- **Without dragging:** click the dotted handle for the same options as buttons.

Desktop, tablet and phone widths each remember their own sizes, and what's collapsed.

### On a phone

Same app and widgets, set up for a quick answer:

- Everything but the converter starts collapsed. Tap a widget to open it.
- The bar at the bottom shows which moment you're looking at, and takes you back to now.
- **Arrange** collapses the whole board and brings out the controls for moving, removing and, for the smaller widgets, half or full width.

A widget can start open with `openOnPhone` in `WIDGETS`.

### Your timezone

The button at the top shows which timezone counts as yours. By default it follows your device, so it updates when you travel. Pick another and it stays put until you choose **Use my default**.

### Board links

A link can hold a whole board, in plain words:

```
https://shanerich5.github.io/what-time-is-it/#home=Toronto&clocks=Berlin:Acme,Singapore&countdown=Launch,2027-03-01
```

- **Set up with AI:** give an AI the site's address, or use **Share > Copy the prompt**, and say where you and your clients are. It replies with a link.
- **Share a board:** **Share > Copy link**, or scan the code to open it on your phone. Everyone sees it in their own timezone. Names you gave clocks and countdowns are left out unless you tick the box.
- Opening a link never replaces your board. You choose **Keep this board** or **Go back to mine**, and keeping it can be undone.
- Anything a link gets wrong is listed at the top, not guessed.

The full format is in [`src/lib/ai-guide.ts`](src/lib/ai-guide.ts). That one text becomes `llms.txt`, the page's own text for AIs that don't run scripts, and the prompt. Links hold only places, names, dates and sizes, never code. Settings inside a widget, such as the amount in Add or subtract time, aren't included.

If you host a copy, change `homepage` in `package.json` so the instructions point to it. When you add a widget, add its name to `LINK_WIDGETS`, `src/widgets/link.ts` and the guide.

Your board and settings are saved in your browser. Nothing is sent anywhere.

## Run it

```sh
npm install
npm run dev
npm test
npm run build
```

Pushing to `main` runs the checks and publishes to GitHub Pages.

## Add a widget

1. Write a component in `src/widgets/` that renders `<Widget title="..." summary="...">`. The summary is what's left when it's collapsed.
2. Add its name to `WidgetType` in `src/board-context.ts` and a line to `WIDGETS` in `src/widgets/index.ts`. It then appears under **Add widget**, and moving, stretching, collapsing and undo all work.

Useful hooks:

- `useBoard()` has the moment on show (`at`), your place (`home`), the clocks (`places`) and `show(instant)`, which moves every clock.
- `useSaved(key, initial)` is `useState` that's remembered for that widget.
- `useWidget().tall` is the height someone stretched it to, so a list can show more rows.

A widget's height comes from its content. When the board needs it a little taller it sets `--extra`, which `Widget` uses as bottom padding. To use that space for something better, pass `fills` and add `var(--extra)` to one height, margin or padding inside.

Moving, resizing and folding animate on their own. If part of a widget shifts when something above it appears, add `data-glide` to that part so it slides instead of jumping.

Keep date logic in `src/lib/` as plain functions with a test in `tests/`.

## How it counts

- All date math uses [Temporal](https://tc39.es/proposal-temporal/docs/), so clock changes, half-hour zones and 23-hour days are handled.
- Business days don't include the start day: 1 business day after Friday is Monday.
- 1 week in business days is 5 days. Months land on the same date, then move off any weekend or holiday.
- With several countries picked, a day only counts if it's a working day in all of them.
- Weekends follow the country (Friday and Saturday in Saudi Arabia, for example).
- An abbreviation is read as the place, not the fixed offset: "3pm EST" in July means 3pm in New York.

## Holiday data

Holidays come from [date-holidays](https://github.com/commenthol/date-holidays) at build time and cover last year to five years ahead. Rebuild now and then to move the window and pick up corrections.

- These are national holidays. India's state holidays, such as Diwali, are not included.
- Dates set by the moon, such as Eid, are estimates.
- England, Scotland, Northern Ireland and the larger Canadian provinces and Australian states have their own calendars.
- Some countries have no calendar (Qatar and Kuwait, for example). The board says so and skips weekends only.
