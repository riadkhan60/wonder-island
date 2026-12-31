import { beforeAll, describe, expect, it } from "vitest";
import { finish } from "../lib/background";
import { CARD, CELL, CLUSTERS, COAT, CUT, inCell, leafCards, leafCoat, NEEDLES, TONE, type Level } from "./leafPicture";

let cards: Level[];
let coat: Level[];

beforeAll(() => {
  cards = finish(leafCards());
  coat = finish(leafCoat());
});

/** The tone and the leaf at a dot of a level: 1 is as light as the crown, and wholly there. */
const dot = ({ data, width }: Level, x: number, y: number) => ({ tone: data[(y * width + x) * 2] / TONE, there: data[(y * width + x) * 2 + 1] / 255 });

/** How far a spot of a cell lies within the card, in dots of the largest picture: less than nothing outside it. */
function within(x: number, y: number): number {
  const corners = CARD.map(([cx, cy]) => inCell(cx, cy).map((v) => v * CELL));
  return Math.min(
    ...corners.map(([ax, ay], i) => {
      const [bx, by] = corners[(i + 1) % 3];
      return ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / Math.hypot(bx - ax, by - ay);
    }),
  );
}

const eachDot = (see: (x: number, y: number) => void, size = CELL) => {
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) see(x, y);
};

describe("the picture leaf cards are cut from", () => {
  it("is the same every time", () => {
    expect(finish(leafCards()).map(({ data }) => data)).toEqual(cards.map(({ data }) => data));
  });

  it("is a card with three even sides about its middle", () => {
    for (const [x, y] of CARD) expect(Math.hypot(x, y)).toBeCloseTo(1);
    expect(CARD.reduce((sum, [x]) => sum + x, 0)).toBeCloseTo(0);
    expect(CARD.reduce((sum, [, y]) => sum + y, 0)).toBeCloseTo(0);
  });

  it("fills at least half of every card with leaves, and leaves gaps between them", () => {
    for (let cluster = 0; cluster < CLUSTERS; cluster++) {
      let all = 0;
      let leaves = 0;
      eachDot((x, y) => {
        if (within(x + 0.5, y + 0.5) < 0) return;
        all++;
        if (dot(cards[0], cluster * CELL + x, y).there > CUT) leaves++;
      });
      expect(leaves / all, `cluster ${cluster}`).toBeGreaterThan(0.5);
      expect(leaves / all, `cluster ${cluster}`).toBeLessThan(0.72);
    }
  });

  it("cuts no leaf off at the edge of its card", () => {
    for (let cluster = 0; cluster < CLUSTERS; cluster++) {
      eachDot((x, y) => {
        if (within(x + 0.5, y + 0.5) < 0.5) expect(dot(cards[0], cluster * CELL + x, y).there, `cluster ${cluster} at ${x}, ${y}`).toBe(0);
      });
    }
  });

  it("has no two clusters alike", () => {
    const cell = (cluster: number) => {
      const own: number[] = [];
      eachDot((x, y) => {
        const { tone, there } = dot(cards[0], cluster * CELL + x, y);
        own.push(tone * there);
      });
      return own;
    };
    for (let a = 0; a < CLUSTERS; a++) {
      for (let b = a + 1; b < CLUSTERS; b++) {
        const other = cell(b);
        const apart = cell(a).reduce((sum, seen, i) => sum + Math.abs(seen - other[i]), 0) / (CELL * CELL);
        expect(apart, `${a} and ${b}`).toBeGreaterThan(0.06);
      }
    }
    expect(NEEDLES).toBe(CLUSTERS - 1);
  });

  it("keeps as much leaf in every smaller picture as in the largest, so that no tree thins out far off", () => {
    for (let cluster = 0; cluster < CLUSTERS; cluster++) {
      const share = (level: Level) => {
        let leaves = 0;
        eachDot((x, y) => {
          if (dot(level, cluster * level.height + x, y).there > CUT) leaves++;
        }, level.height);
        return leaves / level.height ** 2;
      };
      const whole = share(cards[0]);
      for (const level of cards.slice(1)) expect(Math.abs(share(level) - whole), `cluster ${cluster} at ${level.height}`).toBeLessThan(level.height > 16 ? 0.004 : level.height > 8 ? 0.008 : 0.08);
    }
    expect(cards[cards.length - 1].height).toBeLessThanOrEqual(4);
  });

  it("bleeds the color of the leaves into the clear parts, so that far leaves have no dark edge", () => {
    for (const level of cards) {
      for (let at = 0; at < level.data.length; at += 2) expect(level.data[at] / TONE).toBeGreaterThan(0.5);
    }
  });

  it("is as light as the crown on the whole, with leaves lighter and deeper than that", () => {
    for (let cluster = 0; cluster < CLUSTERS; cluster++) {
      const tones: number[] = [];
      eachDot((x, y) => {
        const { tone, there } = dot(cards[0], cluster * CELL + x, y);
        if (there > CUT) tones.push(tone);
      });
      tones.sort((a, b) => a - b);
      expect(tones.reduce((sum, tone) => sum + tone, 0) / tones.length, `cluster ${cluster}`).toBeCloseTo(1, 1);
      expect(tones[Math.floor(tones.length * 0.1)], `cluster ${cluster}`).toBeLessThan(0.9);
      expect(tones[Math.floor(tones.length * 0.9)], `cluster ${cluster}`).toBeGreaterThan(1.1);
    }
  });
});

describe("the leaves painted on the crowns", () => {
  const tone = (x: number, y: number) => coat[0].data[((y + COAT) % COAT) * COAT + ((x + COAT) % COAT)] / TONE;

  it("go on without a seam", () => {
    let seam = 0;
    let inside = 0;
    for (let i = 0; i < COAT; i++) {
      seam += Math.abs(tone(0, i) - tone(-1, i)) + Math.abs(tone(i, 0) - tone(i, -1));
      inside += Math.abs(tone(COAT / 2, i) - tone(COAT / 2 - 1, i)) + Math.abs(tone(i, COAT / 2) - tone(i, COAT / 2 - 1));
    }
    expect(seam).toBeLessThan(inside * 1.5);
  });

  it("are as light as the crown on the whole, in every picture down to the smallest", () => {
    for (const { data } of coat) expect(data.reduce((sum, value) => sum + value, 0) / data.length / TONE).toBeCloseTo(1, 1);
    expect(coat[coat.length - 1].width).toBe(1);
  });

  it("show light and deep leaves, and no hole", () => {
    const tones = Array.from(coat[0].data, (value) => value / TONE).sort((a, b) => a - b);
    expect(tones[0]).toBeGreaterThan(0.45);
    expect(tones[Math.floor(tones.length * 0.05)]).toBeLessThan(0.8);
    expect(tones[Math.floor(tones.length * 0.95)]).toBeGreaterThan(1.15);
  });
});
