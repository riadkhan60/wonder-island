import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { planeUp } from "@/game/logic/highLow";
import { AIRFIELD_FRIENDS, MAST } from "@/game/world/airfield/layout";
import { WAITING_SKY } from "@/game/world/airfield/sites";
import { apart, lightness, shown } from "@/test/colours";
import { bounds, corners, type Face, facesOf, frontAt, holes, inkOn, paintedIn, penOf, ready, triangles } from "@/test/models";
import { MAST_BOARD, MAST_NUMBERS } from "./mast";
import { GROUND, MARK_FRAME, PAINT, PUFF, SKY } from "./palette";
import { wholePlane } from "./planes";
import { BOUND, buildBetween, buildCard, buildCardFrame, buildGuides, buildHideout, SPAN, stripOf } from "./towerPieces";
import { CARD, CLOUD, columnsOf } from "./waiting";

/** The middle of a card under the wheels of its plane. */
const MIDDLE = -(CARD.gap + CARD.halfHigh);
const box = (points: readonly THREE.Vector3[]) => bounds(points);
const front = (faces: readonly Face[]) => faces.filter((face) => face.is(PAINT.ink) && face.looks.z > 0.9);

describe("a plane's number card", () => {
  const numbers = [100, 111, 407, 470, 888, 936, 1000];

  it("hangs on two strings under the wheels of its plane, its middle as far under them as the rules of the row have it", () => {
    for (const n of numbers) {
      const card = buildCard(n);
      const plate = box(paintedIn(card, PAINT.white));
      expect((plate.min.y + plate.max.y) / 2, `${n}`).toBeCloseTo(MIDDLE, 3);
      const all = box(paintedIn(card, PAINT.white, PAINT.navy).filter((p) => p.y < -CARD.gap + 0.01));
      expect(all.min.y, `${n}`).toBeCloseTo(-CARD.gap - 2 * CARD.halfHigh, 3);
      expect(all.max.y, `${n}`).toBeCloseTo(-CARD.gap, 3);
      // The strings go up into the floats of the plane, and are tied to the card.
      for (const id of AIRFIELD_FRIENDS) {
        for (const side of [-1, 1]) {
          const string = corners(card).filter((p) => p.y > -CARD.gap + 0.01 && Math.sign(p.x) === side);
          expect(string.length).toBeGreaterThan(0);
          const [x, z] = [box(string).getCenter(new THREE.Vector3()).x, box(string).getCenter(new THREE.Vector3()).z];
          const plane = corners(wholePlane(id)).filter((p) => Math.abs(p.x - x) < 0.25 && Math.abs(p.z - z) < 0.6 && p.y < 0.5);
          expect(box(string).max.y, id).toBeGreaterThan(box(plane).min.y);
          expect(box(string).max.y, id).toBeLessThan(box(plane).max.y);
        }
      }
    }
  });

  it("says its number the right way round, from the south, in ink that stands clear of the edge", () => {
    for (const n of numbers) {
      const ink = front(facesOf(buildCard(n)));
      const { min, max } = box(ink.flatMap((face) => [...face.corners]));
      expect(CARD.halfWide - Math.max(-min.x, max.x), `${n}`).toBeGreaterThan(0.2);
      expect(CARD.halfHigh - Math.max(max.y - MIDDLE, MIDDLE - min.y), `${n}`).toBeGreaterThan(0.14);
      expect(max.y - min.y, `${n}`).toBeGreaterThan(1.7);
      // It lies on the card, not in it.
      expect(min.z, `${n}`).toBeGreaterThan(box(paintedIn(buildCard(n), PAINT.white)).max.z + 0.01);
      const on = inkOn(ink);
      const pen = penOf(String(n), { size: n === 1000 ? CARD.four : CARD.digits, weight: CARD.weight });
      expect(pen.filter((p) => !on(p.x, MIDDLE + p.y)), `${n}`).toEqual([]);
      const spots = Array.from({ length: 400 }, (_, i) => on(min.x + ((i % 20) / 19) * (max.x - min.x), min.y + (Math.floor(i / 20) / 19) * (max.y - min.y)));
      expect(spots.filter(Boolean).length / spots.length, `${n}`).toBeLessThan(0.66);
    }
  });

  it("points out to both sides, just as high as its middle, at the line that tells how high it hangs", () => {
    for (const n of numbers) {
      for (const side of [-1, 1]) {
        const tip = corners(buildCard(n)).filter((p) => side * p.x > CARD.halfWide + 0.01);
        expect(tip.length, `${n}`).toBeGreaterThan(0);
        for (const p of tip) expect(p.y, `${n}`).toBeCloseTo(MIDDLE, 3);
        expect(Math.max(...tip.map((p) => side * p.x))).toBeLessThan(CARD.halfWide + 0.3);
      }
    }
    // And no card reaches into its neighbour's place.
    const widest = Math.max(...corners(buildCard(888)).map((p) => Math.abs(p.x)));
    for (const round of [1, 3]) for (let i = 1; i < columnsOf(round).length; i++) expect(columnsOf(round)[i] - columnsOf(round)[i - 1]).toBeGreaterThan(2 * widest + 0.1);
  });

  it("is a small, whole thing", () => {
    for (const n of numbers) {
      const card = buildCard(n);
      ready(card);
      expect(triangles(card), `${n}`).toBeLessThan(320);
      expect(holes(card, 300), `${n}`).toEqual([]);
    }
  });

  it("can be framed, all of it, in a colour that shows on the sky, on the grass and on the card", () => {
    for (const colour of [MARK_FRAME.pick, MARK_FRAME.lit]) {
      const frame = buildCardFrame(colour);
      ready(frame);
      const { min, max } = box(corners(frame));
      expect(max.x).toBeGreaterThan(CARD.halfWide + 0.15);
      expect(max.x).toBeLessThan((columnsOf(1)[1] - columnsOf(1)[0]) / 2);
      expect((min.y + max.y) / 2).toBeCloseTo(MIDDLE, 3);
      expect(max.y).toBeGreaterThan(-CARD.gap + 0.15);
      // Nothing of it lies over the number.
      for (const p of corners(frame)) expect(Math.abs(p.x) >= CARD.halfWide - 0.08 || Math.abs(p.y - MIDDLE) >= CARD.halfHigh - 0.08).toBe(true);
      expect(box(corners(frame)).max.z).toBeGreaterThan(box(corners(buildCard(470))).max.z);
      expect(triangles(frame)).toBeLessThan(60);
      for (const behind of [shown(SKY.middle), shown(SKY.horizon), new THREE.Color(GROUND.grass), new THREE.Color(PAINT.white)]) expect(apart(colour, behind)).toBeGreaterThan(0.15);
    }
    expect(apart(MARK_FRAME.pick, MARK_FRAME.lit)).toBeGreaterThan(0.3);
  });
});

describe("a cloud that a plane waits in", () => {
  const cloud = buildHideout();

  it("hides all of a friend's plane from whoever looks from the south", () => {
    for (const id of AIRFIELD_FRIENDS) {
      const seen: string[] = [];
      for (const p of corners(wholePlane(id))) {
        const before = frontAt(cloud, p.x, p.y);
        if (before === null || before < p.z) seen.push(`${p.x.toFixed(2)} ${p.y.toFixed(2)} ${p.z.toFixed(2)}`);
      }
      expect([...new Set(seen)], id).toEqual([]);
    }
  });

  it("leaves the whole card to be seen that hangs under it", () => {
    expect(box(corners(cloud)).min.y).toBeGreaterThan(-CARD.gap - 0.02);
    // Its strings come out of the cloud: it is flat underneath, and not far over the card.
    for (const x of [-0.6, 0.6]) expect(Math.min(...corners(cloud).filter((p) => Math.abs(p.x - x) < 0.5).map((p) => p.y))).toBeLessThan(0.02);
    const { min, max } = box(corners(cloud));
    expect(max.x - min.x).toBeLessThan(columnsOf(1)[1] - columnsOf(1)[0] + 0.6);
    // As wide to one side of the plane as to the other.
    expect(Math.abs(min.x + max.x)).toBeLessThan(0.2);
    expect((min.y + max.y) / 2).toBeCloseTo(CLOUD.up - CARD.halfHigh - CARD.gap, 0);
  });

  it("is a cloud: white on top and bluer underneath, bumpy all round, whole, and cheap enough for five", () => {
    ready(cloud);
    const colours = facesOf(cloud);
    const [top, under] = [1, -1].map((way) => colours.filter((face) => face.looks.y * way > 0.8));
    const mean = (faces: readonly Face[]) => faces.reduce((sum, face) => sum + lightness(face.colour), 0) / faces.length;
    expect(mean(top)).toBeGreaterThan(mean(under) + 0.05);
    expect(apart(PUFF.top, shown(SKY.middle))).toBeGreaterThan(0.15);
    // Seen from the south its upper edge goes up and down.
    const edge = Array.from({ length: 41 }, (_, i) => {
      const x = -2.2 + (i / 40) * 4.4;
      let y = 3;
      while (y > 0 && frontAt(cloud, x, y) === null) y -= 0.05;
      return y;
    });
    let turns = 0;
    const steps = edge.slice(1).map((y, i) => y - edge[i]).filter((step) => Math.abs(step) > 0.01);
    for (let i = 1; i < steps.length; i++) if (steps[i] * steps[i - 1] < 0) turns++;
    expect(turns).toBeGreaterThanOrEqual(2);
    expect(triangles(cloud)).toBeLessThan(1500);
    expect(holes(cloud, 400)).toEqual([]);
  });
});

describe("the lines across the sky", () => {
  it("go from every number of the mast past the last plane, at that very height", () => {
    const lines = buildGuides();
    const all = corners(lines);
    for (const n of MAST_NUMBERS) {
      const mine = all.filter((p) => Math.abs(p.y - planeUp(n)) < 0.3);
      const { min, max } = box(mine);
      expect((min.y + max.y) / 2).toBeCloseTo(planeUp(n), 5);
      expect(max.y - min.y).toBeLessThan(0.16);
      expect(MAST.x + min.x).toBeGreaterThan(MAST.x + MAST_BOARD.halfWide - 0.01);
      expect(MAST.x + min.x).toBeLessThan(MAST.x + MAST_BOARD.halfWide + 0.4);
      expect(MAST.x + max.x).toBeGreaterThan(WAITING_SKY.to + CARD.halfWide);
    }
    expect(all.length / 6).toBe(MAST_NUMBERS.length);
    // They are behind the cards, and so near to them that they are as high in the picture.
    for (const p of all) {
      expect(p.z).toBeLessThan(-0.1);
      expect(p.z).toBeGreaterThan(-0.4);
    }
    expect(facesOf(lines).every((face) => face.looks.z > 0.99)).toBe(true);
  });
});

describe("the two numbers that a plane belongs between", () => {
  const pairs = [[100, 160], [420, 560], [700, 900], [910, 1000], [860, 920]] as const;
  const first = columnsOf(3)[0] - CARD.halfWide - 0.3 - MAST.x;

  it("are written on two plates beside the mast: the lower one hangs under its line, the upper one stands on its own", () => {
    for (const [low, high] of pairs) {
      const plates = buildBetween(low, high);
      ready(plates);
      const ink = front(facesOf(plates));
      for (const [n, way] of [[low, -1], [high, 1]] as const) {
        const line = planeUp(n);
        const mine = ink.filter((face) => (face.middle.y - (planeUp(low) + planeUp(high)) / 2) * way > 0);
        const { min, max } = box(mine.flatMap((face) => [...face.corners]));
        const middle = { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2 };
        expect((middle.y - line) * way, `${low} ${high}`).toBeGreaterThan(BOUND.high / 2 - 0.1);
        expect((middle.y - line) * way, `${low} ${high}`).toBeLessThan(BOUND.high / 2 + 0.2);
        const on = inkOn(mine);
        const pen = penOf(String(n), { size: BOUND.digits, weight: BOUND.weight });
        expect(pen.filter((p) => !on(SPAN.plate + p.x, line + (way * BOUND.high) / 2 + p.y)), `${n}`).toEqual([]);
        expect(max.y - min.y).toBeGreaterThan(MAST_BOARD.digits);
        expect(min.z).toBeGreaterThan(box(paintedIn(plates, BOUND.face)).max.z + 0.01);
      }
      // Between the boards of the mast and the first card there is room for them.
      const all = box(paintedIn(plates, BOUND.face, PAINT.ink));
      expect(all.min.x).toBeGreaterThan(MAST_BOARD.halfWide + 0.1);
      expect(all.max.x).toBeLessThan(first);
      expect(triangles(plates)).toBeLessThan(500);
    }
  });

  it("have a line each right across the row, and a strip of soft colour between the two lines, where the plane belongs", () => {
    for (const [low, high] of pairs) {
      const lines = box(paintedIn(buildBetween(low, high), BOUND.line));
      expect(lines.min.y).toBeCloseTo(planeUp(low), 0);
      expect(lines.max.y).toBeCloseTo(planeUp(high), 0);
      expect(MAST.x + lines.max.x).toBeGreaterThan(WAITING_SKY.to);
      const strip = stripOf(low, high);
      expect(strip.y - strip.high / 2).toBeCloseTo(planeUp(low), 5);
      expect(strip.y + strip.high / 2).toBeCloseTo(planeUp(high), 5);
      expect(strip.x - strip.wide / 2).toBeGreaterThan(MAST_BOARD.halfWide);
      expect(MAST.x + strip.x + strip.wide / 2).toBeGreaterThan(WAITING_SKY.to);
    }
  });

  it("are gold, so that nobody takes them for a plane's number", () => {
    expect(apart(BOUND.face, PAINT.white)).toBeGreaterThan(0.2);
    expect(apart(BOUND.face, PAINT.ink)).toBeGreaterThan(0.35);
  });
});
