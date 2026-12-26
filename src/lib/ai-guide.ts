/**
 * What an AI needs to set up a board for someone. One text, used three ways: llms.txt on the site,
 * the plain text in the page itself (most AIs never run the app), and the prompt under Share.
 * Every example is checked by tests/link.test.ts.
 */
export const EXAMPLES = [
  ['In Toronto, with clients in Berlin and Singapore, launching March 1', 'home=Toronto&clocks=Berlin,Singapore&countdown=Launch,2027-03-01'],
  ['Clients by name, and only what’s needed for scheduling calls', 'clocks=London:Acme,Mumbai:Globex%20India,Sydney&widgets=converter:full,clocks,shared-hours:full&hours=9-18'],
  ['Counting business days that skip holidays in both countries', 'home=New%20York&clocks=London&business-days=United%20States,England&widgets=add-time:half,between:half,clock:half,holidays:half'],
  ['Showing one meeting time to someone in their own timezone', 'clocks=New%20York,Paris&at=2027-01-12T15:00Z&widgets=converter:full,clocks'],
] as const;

export function aiGuide(site: string) {
  return `# TimeStack

TimeStack is a free time board for people who work across timezones. It runs in the browser, with no account.
You can set up a board for someone by writing them a link. When they open it they see the board, and choose whether to keep it.

## Before you write the link

Find out what you don't already know: where they are, which cities their clients or teammates are in, and any dates they're counting down to. Ask in one short message. Don't invent clients or dates.

## Link format

${site}#key=value&key=value

- Put everything after the #.
- Separate items in a list with commas.
- Write a space as %20. Inside a name, write a comma as %2C, & as %26, # as %23 and % as %25.
- Leave out any key that isn't needed.

| Key | What it sets | Example |
| --- | --- | --- |
| home | The person's own city. Leave it out to use their device's timezone, which is best when others will open the link. | home=Toronto |
| clocks | Cities to show, each with an optional name after a colon. | clocks=Berlin:Acme,Singapore |
| countdown | A name and a date as YYYY-MM-DD. Repeat the key for more. | countdown=Launch,2027-03-01 |
| widgets | Which widgets to show, in order. Leave it out for a good default. | widgets=converter,clocks,shared-hours |
| hours | Working hours for everyone, in whole hours on a 24-hour clock. | hours=9-17 |
| business-days | Countries whose weekends and holidays are skipped when counting business days. The default is the person's own country. | business-days=Canada,Germany |
| format | 12 or 24 hour clock. | format=24 |
| compare | The city the converter starts with. The default is the first clock. | compare=Berlin |
| at | A moment to show instead of now, in ISO format. With no Z or offset, it's read on the person's own clock. | at=2027-01-12T15:00Z |

Places can be a large city, a country, or a timezone name such as Europe/Berlin. For a smaller town, use the timezone name and give the town as the name: clocks=Europe/Berlin:Potsdam

## Widgets

- converter: type what someone said ("3pm Tuesday London") and see it in your time
- add-time: the date some days, weeks, months or business days away
- clocks: all the clocks. Use clock instead to place them one at a time
- countdowns: all the countdowns. Use countdown instead to place them one at a time
- shared-hours: when everyone is at work
- gap-changes: when daylight saving changes the time difference
- between: the time between two dates, with business days
- holidays: public holidays coming up in each place
- quick-dates: 1 week, 30 days, end of quarter and so on
- timestamps: Unix and ISO times

Each can have a width after a colon: full, wide (two thirds), half, third or quarter. Widths in a row should add up to full. Two or more clocks share a row evenly by themselves. Add :folded to show only its one-line answer. For example: converter:wide,add-time:third,clocks,holidays:half:folded

## Examples

${EXAMPLES.map(([need, link]) => `${need}:\n${site}#${link}`).join('\n\n')}

## When you reply

Give the finished link on its own line, then say in a sentence or two what's on the board. Mention that anyone with the link can read the names in it. You can't add new kinds of widgets, colours or code through a link.
`;
}

export function aiPrompt(site: string) {
  return `Set up a TimeStack board for me by writing me a link. Use only the instructions below. If you're missing something, ask me first.

About me:
- I'm in:
- My clients or teammates are in (add their names if you like):
- Dates I'm counting down to:
- What I mostly need it for:

--- Instructions ---

${aiGuide(site)}`;
}
