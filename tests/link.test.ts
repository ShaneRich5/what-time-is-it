import { describe, expect, it } from 'vitest';
import type { Settings } from '../src/board-context';
import { aiGuide, aiPrompt, EXAMPLES } from '../src/lib/ai-guide';
import { LINK_WIDGETS, readLink, writeLink } from '../src/lib/board-link';
import { findPlace, placeByCity } from '../src/lib/places';
import { Temporal } from '../src/lib/time';
import { placeOf, usualBoard, widgetName } from '../src/widgets';
import { describeBoard, openBoard } from '../src/widgets/link';

const place = (city: string) => placeByCity(city)!;
const mine: Settings = {
  home: place('New York'), homePicked: true, them: place('London'), widgets: usualBoard([place('London')]),
  sittingOut: [], hour12: true, workStart: 9, workEnd: 17, regions: ['US'],
};
const open = (address: string) => openBoard(readLink(address)!, mine);
const names = (s: Settings) => s.widgets.map(widgetName);
const clocks = (s: Settings) => s.widgets.filter((w) => w.type === 'clock').map((w) => placeOf(w));

describe('opening a board link', () => {
  it('sets up a whole board', () => {
    const { settings, problems } = open('https://example.com/#home=Toronto&clocks=Berlin:Acme,Singapore&countdown=Launch,2027-03-01&hours=8-16&format=24');
    expect(problems).toEqual([]);
    expect(settings).toMatchObject({ home: { city: 'Toronto' }, them: { city: 'Berlin' }, workStart: 8, workEnd: 16, hour12: false, regions: ['CA-ON'] });
    expect(names(settings)).toEqual([
      'What did they say?', 'Add or subtract time', 'Acme', 'Singapore', 'Shared working hours', 'When the gap changes', 'Launch', 'Time between two dates', 'Days off coming up',
    ]);
  });
  it('puts widgets in the order and size asked for', () => {
    const { settings } = open('#clocks=Paris,Tokyo&widgets=clock:half,converter:full,clock:half,holidays:half:folded,quick-dates:5');
    expect(names(settings)).toEqual(['Paris', 'What did they say?', 'Tokyo', 'Days off coming up', 'Quick dates']);
    expect(settings.widgets.map((w) => w.size?.[12]?.w)).toEqual([6, 12, 6, 6, 5]);
    expect(settings.widgets[3].folded?.[12]).toBe(true);
  });
  it('still shows clocks and countdowns the widget list forgot', () => {
    expect(names(open('#clocks=Paris&countdown=Demo,2027-02-02&widgets=converter,holidays').settings)).toEqual(['What did they say?', 'Paris', 'Days off coming up', 'Demo']);
  });
  it('opens at a moment, on the clock it was written for', () => {
    expect(open('#at=2027-01-12T15:00Z&clocks=Paris').at?.toString()).toBe('2027-01-12T15:00:00Z');
    expect(open('#at=2027-01-12T15:00&clocks=Paris').at?.toString()).toBe('2027-01-12T20:00:00Z');
  });
  it('keeps your own settings for anything left out', () => {
    expect(open('#clocks=Paris').settings).toMatchObject({ home: { city: 'New York' }, hour12: true, workStart: 9, regions: ['US'] });
  });
});

describe('links written by hand', () => {
  it.each([
    ['#clocks=New+York,San+Francisco', ['New York', 'San Francisco']],
    ['#clocks=New%20York%2C%20San%20Francisco', ['New York', 'San Francisco']],
    ['#clocks=New York, San Francisco', ['New York', 'San Francisco']],
    ['#Clocks=berlin,UK,Europe/Madrid,JST', ['Berlin', 'London', 'Madrid', 'Tokyo']],
    ['?clocks=Berlin', ['Berlin']],
    ['clocks=Berlin', ['Berlin']],
    ['#clock=S%C3%A3o%20Paulo,Bangalore,NYC', ['São Paulo', 'Bengaluru', 'New York']],
    ['#clocks=UTC+5:30,UTC-3', ['UTC+05:30', 'UTC-03:00']],
  ])('%s', (address, cities) => {
    const { settings, problems } = open(address);
    expect(problems).toEqual([]);
    expect(clocks(settings).map((p) => p.city)).toEqual(cities);
  });
  it('reads names with punctuation in them', () => {
    expect(clocks(open('#clocks=London:Smith%2C%20Jones%20%26%20Co,Europe/Berlin:Potsdam,UTC+5:30:Support').settings).map((p) => p.label)).toEqual(['Smith, Jones & Co', 'Potsdam', 'Support']);
  });
  it('reads countdowns however they are listed', () => {
    const both = [{ name: 'Launch', date: '2027-03-01' }, { name: 'Board meeting', date: '2027-04-02' }];
    expect(readLink('#countdown=Launch,2027-03-01&countdown=Board%20meeting,2027-04-02')!.countdowns).toEqual(both);
    expect(readLink('#countdowns=Launch:2027-03-01,Board+meeting:2027-04-02')!.countdowns).toEqual(both);
  });
  it('says what it could not use instead of guessing', () => {
    const { settings, problems } = open('#clocks=Berlin,Springfieldville&widgets=converter,weather&hours=late&countdown=Party,2027-02-30&at=teatime');
    expect(clocks(settings).map((p) => p.city)).toEqual(['Berlin']);
    expect(problems).toHaveLength(5);
    expect(problems.join(' ')).toMatch(/weather.*late.*2027-02-30.*Springfieldville.*teatime/);
  });
  it('ignores addresses without a board', () => {
    for (const address of ['', '#', '#top', 'https://example.com/', '#foo=bar']) expect(readLink(address)).toBeNull();
  });
  it('limits how much a link can ask for', () => {
    const link = readLink(`#clocks=${Array(500).fill('Berlin').join(',')}&home=${'x'.repeat(5000)}`)!;
    expect(link.clocks).toHaveLength(24);
    expect(link.home).toHaveLength(60);
  });
});

describe('sharing a board', () => {
  const at = Temporal.Instant.from('2027-01-12T15:00:00Z');
  const board = open('#home=Toronto&clocks=Berlin:Acme%20%26%20Co,Singapore,America/Glace_Bay&countdown=Big%20launch,2027-03-01&widgets=clock:half,converter:full,clocks,countdown:quarter:folded,add-time&business-days=Canada,Germany&hours=8-16').settings;
  const share = (withNames: boolean) => `#${writeLink(describeBoard(board, { at, names: withNames }))}`;

  it('comes back the same', () => {
    const again = open(share(true));
    const strip = (s: Settings) => ({ ...s, home: null, homePicked: null, hour12: null, widgets: s.widgets.map(({ type, size, folded, data }) => ({ type, w: size?.[12]?.w, folded: folded?.[12], name: data?.name, date: data?.date, place: type === 'clock' && (data?.place as { zone: string }).zone })) });
    expect(again.problems).toEqual([]);
    expect(strip(again.settings)).toEqual(strip(board));
    expect(again.at?.toString()).toBe(at.toString());
    expect(clocks(again.settings)[0].label).toBe('Acme & Co');
  });
  it('leaves names out unless asked', () => {
    expect(decodeURIComponent(share(false))).not.toMatch(/Acme|launch/i);
    expect(clocks(open(share(false)).settings).map((p) => p.city)).toHaveLength(3);
  });
  it('lets everyone see it in their own timezone, even if you picked yours', () => {
    expect(board).toMatchObject({ homePicked: true, home: { city: 'Toronto' } });
    expect(share(true)).not.toMatch(/home=|Toronto/);
    expect(open(share(true)).settings.home.city).toBe('New York');
  });
  it('only fixes a moment when one is showing', () => {
    expect(writeLink(describeBoard(board, { at: null, names: false }))).not.toContain('at=');
  });
});

describe('the instructions for AIs', () => {
  const guide = aiGuide('https://example.com/');
  it.each(EXAMPLES.map(([need, link]) => [need, link]))('has a working example: %s', (_need, link) => {
    expect(open(`#${link}`).problems).toEqual([]);
  });
  it('only mentions widgets and settings that exist', () => {
    for (const widget of LINK_WIDGETS) expect(guide).toContain(widget);
    const examples = [...guide.matchAll(/\| ([a-z-]+=[^|]+) \|/g)].map((m) => m[1].trim());
    expect(examples).toHaveLength(9);
    for (const example of examples) expect(open(`#${example}`).problems, example).toEqual([]);
  });
  it('is included in the prompt', () => expect(aiPrompt('https://example.com/')).toContain(guide));
  it('finds the places it says it can', () => {
    for (const text of ['Berlin', 'Germany', 'Europe/Berlin', 'europe/berlin', 'Asia/Calcutta', 'UTC+2', 'England']) expect(findPlace(text), text).toBeDefined();
    expect(findPlace('Atlantis')).toBeUndefined();
  });
});
