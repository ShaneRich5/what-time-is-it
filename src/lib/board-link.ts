/**
 * Board links: a whole board written in plain words after the # of the address, such as
 *   #home=Toronto&clocks=Berlin:Acme,Singapore&countdown=Launch,2027-03-01
 * People and AIs write these by hand, so reading is forgiving and anything unclear is reported, not guessed.
 * A link only ever holds names, places, dates and sizes. It can never carry code.
 */

export const LINK_WIDGETS = [
  'converter', 'add-time', 'clocks', 'clock', 'countdowns', 'countdown', 'shared-hours', 'gap-changes', 'between', 'holidays', 'quick-dates', 'timestamps',
] as const;
export type LinkWidget = (typeof LINK_WIDGETS)[number];

/** Widths in words, as columns out of 12. */
export const WIDTHS: Record<string, number> = { full: 12, wide: 8, half: 6, third: 4, quarter: 3 };

export interface LinkedBoard {
  home?: string;
  compare?: string;
  clocks: { place: string; name?: string }[];
  countdowns: { name: string; date: string }[];
  widgets: { widget: LinkWidget; columns?: number; folded?: boolean }[];
  businessDays: string[];
  hours?: [start: number, end: number];
  hour12?: boolean;
  /** An ISO date and time. */
  at?: string;
  /** What couldn't be read, in words for the person opening the link. */
  problems: string[];
}

const MOST = { clocks: 24, countdowns: 12, widgets: 40, letters: 60 };

const OTHER_NAMES: Record<string, LinkWidget> = {
  convert: 'converter', 'time-converter': 'converter', 'what-did-they-say': 'converter',
  'add-or-subtract-time': 'add-time', 'date-calculator': 'add-time', 'business-days': 'add-time',
  'world-clock': 'clocks', 'world-clocks': 'clocks',
  'shared-day': 'shared-hours', 'shared-working-hours': 'shared-hours', 'working-hours': 'shared-hours', overlap: 'shared-hours',
  'clock-changes': 'gap-changes', 'when-the-gap-changes': 'gap-changes', dst: 'gap-changes', 'daylight-saving': 'gap-changes',
  'between-dates': 'between', 'time-between': 'between', 'time-between-two-dates': 'between', 'date-difference': 'between',
  holiday: 'holidays', 'public-holidays': 'holidays', 'days-off': 'holidays', 'days-off-coming-up': 'holidays',
  timestamp: 'timestamps', 'quick-date': 'quick-dates',
};

const OTHER_KEYS: Record<string, string> = {
  clock: 'clocks', countdowns: 'countdown', widget: 'widgets', 'work-hours': 'hours', 'working-hours': 'hours', them: 'compare', time: 'at', 'business-day': 'business-days', holidays: 'business-days',
};
const KEYS = ['home', 'compare', 'clocks', 'countdown', 'widgets', 'business-days', 'hours', 'format', 'at'];

const slug = (s: string) => s.toLowerCase().trim().replace(/[\s_]+/g, '-');

function decode(raw: string) {
  let text = raw;
  try {
    text = decodeURIComponent(raw);
  } catch {
    // A stray % is just a %.
  }
  // Some tools write spaces as +. UTC+2 keeps its plus.
  return text.replace(/(?<=[\p{L}\d])\+(?=\p{L})/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, MOST.letters);
}

function readHour(text: string) {
  const m = text.trim().match(/^(\d{1,2})(?::00)?\s*(am|pm)?$/i);
  if (!m) return NaN;
  const hour = +m[1];
  return m[2] ? (hour % 12) + (m[2].toLowerCase() === 'pm' ? 12 : 0) : hour;
}

const isDate = (s: string) => {
  const date = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(+date) && date.toISOString().startsWith(s);
};

/** Reads a full address, or just the part after the #. Returns null when there's no board in it. */
export function readLink(address: string): LinkedBoard | null {
  const text = address.trim();
  const start = text.includes('#') ? text.indexOf('#') + 1 : text.includes('?') ? text.indexOf('?') + 1 : 0;
  const board: LinkedBoard = { clocks: [], countdowns: [], widgets: [], businessDays: [], problems: [] };
  let found = false;

  for (const pair of text.slice(start).split('&')) {
    const cut = pair.indexOf('=');
    if (cut < 1) continue;
    const name = slug(decode(pair.slice(0, cut)));
    const key = OTHER_KEYS[name] ?? name;
    if (!KEYS.includes(key)) continue;
    found = true;
    const raw = pair.slice(cut + 1);
    const value = decode(raw);
    // Split before decoding, so a comma inside a name can be written as %2C. A list with no plain
    // punctuation at all was encoded whole by some tool, and there %2C is the separator.
    const items = raw.split(/[,:]/.test(raw) ? ',' : /%2C/i).map((s) => s.trim()).filter(Boolean);
    if (!value) continue;

    if (key === 'home') board.home = value;
    else if (key === 'compare') board.compare = value;
    else if (key === 'at') board.at = value;
    else if (key === 'business-days') board.businessDays.push(...items.map(decode));
    else if (key === 'clocks') {
      for (const item of items) {
        const colon = /^(?:utc|gmt)(?:[+-]|%2B)/i.test(item) ? item.search(/(?<=\d:?\d\d):|(?<=[+B-]\d{1,2}):(?!\d\d\b)/) : item.search(/:|%3A/i);
        const place = decode(colon < 0 ? item : item.slice(0, colon));
        const label = colon < 0 ? '' : decode(item.slice(colon).replace(/^(:|%3A)/i, ''));
        if (place) board.clocks.push({ place, ...(label && { name: label }) });
      }
    } else if (key === 'countdown') {
      let whole = raw;
      try { whole = decodeURIComponent(raw); } catch { /* as it is */ }
      const each = [...whole.matchAll(/([^]*?)[\s,:;|]*(\d{4}-\d{2}-\d{2})/g)];
      if (!each.length) board.problems.push(`The countdown “${value}” needs a date like 2027-03-01.`);
      for (const [, before, date] of each) {
        const label = decode(before.replace(/^[\s,:;|]+/, ''));
        if (isDate(date)) board.countdowns.push({ name: label, date });
        else board.problems.push(`${date} isn't a real date, so ${label ? `the countdown “${label}”` : 'that countdown'} was left out.`);
      }
    } else if (key === 'widgets') {
      for (const item of items) {
        const [word, ...options] = decode(item).split(':').map(slug);
        const widget = OTHER_NAMES[word] ?? LINK_WIDGETS.find((w) => w === word);
        if (!widget) {
          board.problems.push(`There's no widget called “${decode(item)}”.`);
          continue;
        }
        const columns = options.map((o) => WIDTHS[o] ?? (/^\d{1,2}$/.test(o) ? +o : NaN)).find((n) => n >= 2 && n <= 12);
        const folded = options.some((o) => ['folded', 'collapsed'].includes(o));
        board.widgets.push({ widget, ...(columns && { columns }), ...(folded && { folded }) });
      }
    } else if (key === 'hours') {
      const [from, to] = value.split(/\s*(?:-|–|to)\s*/i).map(readHour);
      if (from >= 0 && to > from && to <= 23) board.hours = [from, to];
      else board.problems.push(`The working hours “${value}” should look like 9-17, in whole hours.`);
    } else if (key === 'format') board.hour12 = !value.startsWith('24');
  }
  if (!found) return null;

  for (const [key, most] of [['clocks', MOST.clocks], ['countdowns', MOST.countdowns], ['widgets', MOST.widgets]] as const) {
    if (board[key].length > most) {
      board[key].length = most;
      board.problems.push(`Only the first ${most} ${key} were used.`);
    }
  }
  return board;
}

const atom = (s: string) => encodeURIComponent(s).replace(/%2F/gi, '/');

/** The part of the address after the #. */
export function writeLink(board: Omit<LinkedBoard, 'problems'>): string {
  const parts: [string, string | undefined][] = [
    ['home', board.home && atom(board.home)],
    ['compare', board.compare && atom(board.compare)],
    ['clocks', board.clocks.map((c) => atom(c.place) + (c.name ? `:${atom(c.name)}` : '')).join(',')],
    ...board.countdowns.map((c): [string, string] => ['countdown', `${atom(c.name)}${c.name && ','}${c.date}`]),
    ['widgets', board.widgets.map(({ widget, columns, folded }) => [
      widget, columns && (Object.keys(WIDTHS).find((w) => WIDTHS[w] === columns) ?? columns), folded && 'folded',
    ].filter(Boolean).join(':')).join(',')],
    ['business-days', board.businessDays.map(atom).join(',')],
    ['hours', board.hours?.join('-')],
    ['format', board.hour12 === undefined ? undefined : board.hour12 ? '12' : '24'],
    ['at', board.at],
  ];
  return parts.filter(([, value]) => value).map(([key, value]) => `${key}=${value}`).join('&');
}
