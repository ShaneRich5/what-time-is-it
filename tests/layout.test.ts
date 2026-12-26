import { describe, expect, it } from 'vitest';
import { arrange, shareRow, type Box } from '../src/lib/layout';

const box = (id: string, w: number, h: number, stretch = true): Box => ({ id, w, h, stretch });
const at = (boxes: Box[], cols = 12) => Object.fromEntries([...arrange(boxes, cols, 10).slots].map(([id, s]) => [id, [s.x, s.y, s.w, s.h]]));

describe('arrange', () => {
  it('fills a row and lines up the bottoms', () => {
    expect(at([box('a', 8, 500), box('b', 4, 440), box('c', 6, 200)])).toEqual({ a: [0, 0, 8, 500], b: [8, 0, 4, 500], c: [0, 510, 6, 200] });
  });
  it('moves the next widget up under a collapsed one', () => {
    const slots = at([box('a', 8, 70, false), box('b', 4, 400), box('c', 6, 500)]);
    expect(slots.a).toEqual([0, 0, 8, 70]);
    expect(slots.c.slice(0, 2)).toEqual([0, 80]);
  });
  it('fills the space beside a widget when a wide one goes below it', () => {
    const slots = at([box('a', 1, 70, false), box('b', 2, 70, false), box('c', 1, 70, false)], 2);
    expect(slots.b).toEqual([0, 80, 2, 70]);
    expect(slots.c).toEqual([1, 0, 1, 70]);
  });
  it('leaves a height set by hand alone', () => {
    expect(at([box('a', 6, 300, false), box('b', 6, 350)]).a[3]).toBe(300);
  });
  it('never overlaps, whatever the mix', () => {
    let seed = 7;
    const random = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    for (let round = 0; round < 300; round++) {
      const cols = [12, 6, 2][random(3)];
      const boxes = Array.from({ length: 1 + random(12) }, (_, i) => box(`${i}`, 1 + random(12), 60 + random(600), random(3) > 0));
      const slots = [...arrange(boxes, cols, 10).slots.values()];
      expect(slots).toHaveLength(boxes.length);
      for (const [i, p] of slots.entries()) {
        expect(p.x + p.w).toBeLessThanOrEqual(cols);
        for (const q of slots.slice(i + 1)) {
          expect(p.x >= q.x + q.w || q.x >= p.x + p.w || p.y >= q.y + q.h + 9 || q.y >= p.y + p.h + 9).toBe(true);
        }
      }
    }
  });
});

describe('shareRow', () => {
  const auto = (n: number) => Array<undefined>(n).fill(undefined);
  it('fills desktop rows with any number of clocks', () => {
    expect(shareRow(auto(3), 12, 3, 2)).toEqual([4, 4, 4]);
    expect(shareRow(auto(4), 12, 3, 2)).toEqual([3, 3, 3, 3]);
    expect(shareRow(auto(5), 12, 3, 2)).toEqual([3, 3, 2, 2, 2]);
    expect(shareRow(auto(7), 12, 3, 2)).toEqual([3, 3, 3, 3, 4, 4, 4]);
  });
  it('fills phone rows', () => expect(shareRow(auto(5), 2, 1, 1)).toEqual([1, 1, 1, 1, 2]));
  it('gives the rest of the row to the others when one is stretched', () => {
    expect(shareRow([6, undefined, undefined, undefined], 12, 3, 2)).toEqual([6, 2, 2, 2]);
    expect(shareRow([12, undefined, undefined], 12, 3, 2)).toEqual([12, 3, 3]);
  });
});
