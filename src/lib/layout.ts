/**
 * Packs widgets onto a column grid, in order, without gaps where it can.
 * Widths are in columns and heights in pixels, because a widget is as tall as its content.
 */
export interface Box {
  id: string;
  w: number;
  h: number;
  /** Can grow a little taller to line up with its neighbours. */
  stretch: boolean;
}
export interface Slot { x: number; y: number; w: number; h: number }
interface Placed extends Slot { id: string; stretch: boolean; spare: number }

/** Tops this close together are treated as level. */
const LEVEL = 16;

export function arrange(boxes: Box[], cols: number, gap: number) {
  const placed: Placed[] = [];
  const next: number[] = Array(cols).fill(0);
  const lowest: (Placed | undefined)[] = Array(cols).fill(undefined);
  /** Spaces that got closed off when a wider widget went underneath. */
  let holes: Slot[] = [];
  let levelled = 0;

  const grow = (p: Placed, by: number) => {
    p.h += by;
    p.spare -= by;
  };

  /** Once a row is complete, stretch the shorter widgets so the next row starts on one line. */
  const finishRow = () => {
    if (!next.every((y) => y > levelled)) return;
    const end = Math.max(...next);
    const short = [...new Set(lowest)].filter((p): p is Placed => !!p && p.y + p.h + gap < end);
    const fits = short.every((p) => p.stretch && end - gap - p.y - p.h <= p.spare && lowest.slice(p.x, p.x + p.w).every((q) => q === p));
    if (!fits) return;
    for (const p of short) grow(p, end - gap - p.y - p.h);
    next.fill(end);
    levelled = end;
  };

  for (const box of boxes) {
    const w = Math.min(box.w, cols);
    const spare = Math.max(170, box.h * 0.5);

    // Fill an earlier space if there's one the right size.
    const hole = holes.find((o) => o.w >= w && o.h >= box.h);
    if (hole) {
      placed.push({ id: box.id, x: hole.x, y: hole.y, w, h: box.h, stretch: box.stretch, spare });
      holes = holes.flatMap((o) => (o !== hole ? [o] : [
        { ...o, x: o.x + w, w: o.w - w },
        { ...o, w, y: o.y + box.h + gap, h: o.h - box.h - gap },
      ].filter((left) => left.w > 0 && left.h > 0)));
      continue;
    }
    const tops = Array.from({ length: cols - w + 1 }, (_, x) => Math.max(...next.slice(x, x + w)));
    const top = Math.min(...tops);
    const x = tops.findIndex((y) => y <= top + LEVEL);
    const slot: Placed = { id: box.id, x, y: tops[x], w, h: box.h, stretch: box.stretch, spare };
    placed.push(slot);
    for (let c = x, end = x; c < x + w; c = end) {
      while (end < x + w && next[end] === next[c]) end++;
      const h = slot.y - next[c] - gap;
      if (h > 0) holes.push({ x: c, y: next[c], w: end - c, h });
    }
    next.fill(slot.y + slot.h + gap, x, x + w);
    lowest.fill(slot, x, x + w);
    finishRow();
  }

  // Close whatever small gaps are left under a widget.
  const height = Math.max(0, ...placed.map((p) => p.y + p.h));
  for (const p of placed) {
    if (!p.stretch) continue;
    const below = placed.filter((q) => q !== p && q.y >= p.y + p.h && q.x < p.x + p.w && p.x < q.x + q.w);
    const room = (below.length ? Math.min(...below.map((q) => q.y)) - gap : height) - p.y - p.h;
    if (room > 0 && room <= p.spare) grow(p, room);
  }
  return { slots: new Map(placed.map(({ id, x, y, w, h }) => [id, { x, y, w, h } as Slot])), height };
}

/**
 * Shares a row evenly between small widgets that sit next to each other, so three clocks
 * fill a row as well as four do. Returns a width for each, keeping any that were set by hand.
 */
export function shareRow(set: (number | undefined)[], cols: number, usual: number, least: number): number[] {
  const free = set.filter((w) => w === undefined).length;
  const taken = set.reduce<number>((sum, w) => sum + (w ?? 0), 0);
  if (!free) return set as number[];
  if (taken) {
    const each = Math.floor((cols - taken) / free);
    let left = cols - taken - each * free;
    if (each < least) return set.map((w) => w ?? usual);
    return set.map((w) => w ?? each + (left-- > 0 ? 1 : 0));
  }
  if (free === 1 && cols > 2) return [usual];
  const perRow = Math.floor(cols / least);
  const rows = Math.ceil(free / perRow);
  const widths: number[] = [];
  for (let r = 0; r < rows; r++) {
    const count = Math.ceil((free - widths.length) / (rows - r));
    for (let i = 0; i < count; i++) widths.push(Math.floor(cols / count) + (i < cols % count ? 1 : 0));
  }
  return widths;
}
