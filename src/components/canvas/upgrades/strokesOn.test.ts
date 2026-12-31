import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { drawnOut, strokes, type Seen } from "@/test/strokes";
import { finish } from "../lib/background";
import { at, ball, box, capsule, cone, cylinder, faceted, madeAt, merge, paint, softBox, torus, tube, turned, type Vec3 } from "../lib/geometry";
import { surfaces, SURFACES } from "../lib/surfaces";
import { BOARDED } from "./strokeRules";
import { laidOn } from "./strokesOn";

const COLOURS = { wood: "#0a0b01", stone: "#0a0b02", tiles: "#0a0b03", brick: "#0a0b04", bark: "#0a0b05", plaster: "#0a0b06", petal: "#0a0b07", painted: "#0a0b08", cloth: "#0a0b09" };
surfaces(COLOURS);

const span = (numbers: readonly number[]) => Math.max(...numbers) - Math.min(...numbers);
/** The corners of a side that looks this way. */
const side = (seen: readonly Seen[], x: number, y: number, z: number) => seen.filter(({ n }) => n.dot(new THREE.Vector3(x, y, z)) > 0.99);

describe("the strokes laid on a board", () => {
  it("run along it, however it lies, and are true to size", () => {
    for (const r of [[0, 0, 0], [0.4, 1.1, -0.7], [0, 0, Math.PI / 2]] as Vec3[]) {
      const board = paint(at(box(0.2, 1.8, 0.05), { r, p: [3, 1, -8] }), COLOURS.wood);
      const seen = strokes(board);
      const face = seen.slice(16, 20); // The side of the box that looked towards +z before it was turned.
      expect(new Set(face.map(({ picture }) => picture))).toEqual(new Set(["grain"]));
      expect(span(face.map(({ along }) => along))).toBeCloseTo(1.8, 2);
      expect(span(face.map(({ across }) => across))).toBeCloseTo(0.2, 2);
    }
  });

  it("are quieter on the ends of it, where the grain looks at one", () => {
    const seen = strokes(paint(box(0.2, 1.8, 0.05), COLOURS.wood));
    const [end] = side(seen, 0, 1, 0);
    const [face] = side(seen, 0, 0, 1);
    expect(end.firm).toBeLessThan(face.firm / 2);
    expect(end.firm).toBeGreaterThan(0);
  });

  it("show boards side by side on what is wider than one, and a whole number of them", () => {
    for (const wide of [BOARDED + 0.01, 1.13, 3.4]) {
      const seen = side(strokes(paint(box(wide, 6, 0.1), COLOURS.wood)), 0, 0, 1);
      expect(new Set(seen.map(({ picture }) => picture))).toEqual(new Set(["boards"]));
      const boards = seen.map(({ across }) => across / 0.25);
      for (const each of boards) expect(Math.abs(each - Math.round(each))).toBeLessThan(0.01);
      // Each between 17 and 36 centimetres wide.
      expect(wide / span(boards)).toBeGreaterThan(0.17);
      expect(wide / span(boards)).toBeLessThan(0.36);
    }
    expect(side(strokes(paint(box(BOARDED - 0.01, 6, 0.1), COLOURS.wood)), 0, 0, 1)[0].picture).toBe("grain");
  });

  it("are not the same on two boards, even where these touch", () => {
    const boards = [0, 1, 2, 3].map((i) => paint(box(0.2, 1, 0.05).translate(i * 0.2, 0, 0), COLOURS.wood));
    const seen = strokes(merge(boards));
    const each = [0, 1, 2, 3].map((i) => seen.slice(i * 24 + 16, i * 24 + 20));
    // Every one has its grain along itself, not along the row of them.
    for (const face of each) expect(span(face.map(({ along }) => along))).toBeCloseTo(1, 2);
    const starts = each.map((face) => `${Math.min(...face.map(({ along }) => along)).toFixed(2)} ${Math.min(...face.map(({ across }) => across)).toFixed(2)}`);
    expect(new Set(starts).size).toBe(4);
    expect(new Set(each.map(([{ own }]) => own)).size).toBeGreaterThan(1);
  });

  it("go on round soft edges without a jump", () => {
    const seen = strokes(paint(softBox(0.4, 1.6, 0.3, 0.05), COLOURS.painted));
    const out = drawnOut(paint(softBox(0.4, 1.6, 0.3, 0.05), COLOURS.painted), seen);
    // The most at the corners, which look as much one way as either other.
    for (const { least, most } of out) {
      expect(least).toBeGreaterThan(0.45);
      expect(most).toBeLessThan(1.5);
    }
  });
});

describe("the strokes laid on what is built up in rows", () => {
  it("keep the rows level and begin with a whole one at the foot, on every side of a wall", () => {
    const wall = paint(at(box(4, 2.5, 3), { p: [0, 7.3, 0], r: [0, 0.6, 0] }), COLOURS.stone);
    const seen = strokes(wall);
    for (const { p, n, along, picture } of seen) {
      if (Math.abs(n.y) > 0.5) continue;
      expect(picture).toBe("stone");
      // Eight rows of thirty centimetres and a bit from the foot to the top, which are two pictures.
      const pictures = along / 1.2;
      expect(pictures).toBeCloseTo(Math.round(pictures), 2);
      expect(pictures - Math.min(...seen.filter((other) => other.n.dot(n) > 0.99).map((other) => other.along / 1.2))).toBeCloseTo(p.y > 7.3 ? 2 : 0, 2);
    }
  });

  it("lie on a slope as they do on a wall: tiles are as long as they are, however flat the roof", () => {
    for (const steep of [0.35, 0.7, 1.1]) {
      const roof = paint(at(box(5, 3, 0.15), { r: [-Math.PI / 2 + steep, 0, 0], p: [0, 4, 0] }), COLOURS.tiles);
      const seen = strokes(roof).slice(16, 20);
      expect(span(seen.map(({ along }) => along))).toBeCloseTo(3, 1);
      // Both corners at the eaves are at the foot of a row, and as far up as each other.
      const low = [...seen].sort((a, b) => a.p.y - b.p.y).slice(0, 2);
      for (const { along } of low) expect(along / 0.25).toBeCloseTo(Math.round(along / 0.25), 1);
      expect(low[0].along).toBeCloseTo(low[1].along, 2);
    }
  });

  it("go round a tower without a seam: a whole number of bricks, and rows that meet", () => {
    const tower = paint(cylinder(1.5, 1.5, 4, 16, true), COLOURS.brick);
    const seen = strokes(tower);
    const bricks = span(seen.map(({ across }) => across)) / 0.125;
    expect(bricks).toBeCloseTo(Math.round(bricks), 1);
    // Half a brick is 12 centimetres and a half, and stays about that.
    expect((2 * Math.PI * 1.5) / bricks).toBeGreaterThan(0.11);
    expect((2 * Math.PI * 1.5) / bricks).toBeLessThan(0.14);
    const foot = Math.min(...seen.map(({ along }) => along));
    expect(foot).toBeCloseTo(Math.round(foot), 2);
    for (const { p, along } of seen) expect(along - foot).toBeCloseTo(p.y > 0 ? 4 : 0, 2);
  });

  it("follow a pointed roof up to its tip", () => {
    const roof = paint(cone(2, 3, 12), COLOURS.tiles);
    // One of its corners at the tip is part of nothing.
    const sides = strokes(roof).slice(0, 26).filter(({ firm }) => firm > 0);
    expect(sides).toHaveLength(25);
    expect(sides.every(({ picture }) => picture === "tiles")).toBe(true);
    // As far as it is up the slope, not straight up; a cone of twelve sides is a little steeper between its edges.
    expect(span(sides.map(({ along }) => along))).toBeGreaterThan(3.4);
    expect(span(sides.map(({ along }) => along))).toBeLessThan(3.7);
  });
});

describe("the strokes laid on what is round", () => {
  it("run along a trunk and all round it, with no place where they are pulled wide", () => {
    const trunks = {
      cylinder: paint(cylinder(0.3, 0.42, 3, 10), COLOURS.bark),
      tube: paint(tube([{ p: [0, 0, 0], r: 0.4 }, { p: [0.4, 1.6, 0.1], r: 0.34 }, { p: [0.3, 3.4, 0], r: 0.3 }], 12), COLOURS.bark),
      pill: paint(capsule(0.3, 2, 12, 3), COLOURS.wood),
    };
    for (const [name, trunk] of Object.entries(trunks)) {
      const seen = strokes(trunk);
      const out = drawnOut(trunk, seen);
      const all = out.reduce((sum, { area }) => sum + area, 0);
      const odd = out.filter(({ least, most }) => least < 0.5 || most > 2).reduce((sum, { area }) => sum + area, 0);
      // But for its two tips.
      expect(odd / all, name).toBeLessThan(0.12);
    }
  });

  it("lie on a ball, a barrel, a wheel, a hoop and a wing", () => {
    const shapes = {
      ball: ball(1, 2),
      barrel: turned([[0.3, 0], [0.42, 0.5], [0.3, 1]], 12),
      dome: faceted(ball(1.4, 1)),
      hoop: torus(4, 0.05, 40, 6),
      "hoop that shares no corners": torus(4, 0.05, 40, 6).toNonIndexed(),
      "hoop lying down": at(torus(4, 0.05, 40, 6), { r: [Math.PI / 2, 0, 0] }).toNonIndexed(),
      plate: turned([[0.02, 0], [1.4, 0.02], [1.5, 0.1], [1.4, 0.14], [0.02, 0.12]], 24),
      wing: at(ball(1, 2), { s: [2.5, 0.2, 1] }).toNonIndexed(),
    };
    for (const color of [COLOURS.plaster, COLOURS.wood]) {
      for (const [name, shape] of Object.entries(shapes)) {
        const thing = paint(shape.clone(), color);
        const out = drawnOut(thing, strokes(thing));
        const all = out.reduce((sum, { area }) => sum + area, 0);
        expect(out.filter(({ least, most }) => least < 0.4 || most > 2.2).reduce((sum, { area }) => sum + area, 0) / all, `${name} ${color}`).toBeLessThan(0.17);
      }
    }
  });
});

describe("laying the strokes on a model", () => {
  it("counts with the size it is drawn at", () => {
    const [small, large] = [1, 2.5].map((scale) => side(strokes(paint(box(0.2, 1, 0.05), COLOURS.wood), [scale, scale, scale]), 0, 0, 1));
    expect(span(small.map(({ along }) => along))).toBeCloseTo(1, 2);
    expect(span(large.map(({ along }) => along))).toBeCloseTo(2.5, 2);
  });

  it("leaves alone what is not built, and what each corner is made of", () => {
    const petals = paint(ball(0.3, 1), COLOURS.petal);
    const model = merge([petals, paint(box(1, 1, 1), COLOURS.stone), paint(box(1, 1, 1), "#0a0b0e")]);
    const before = Array.from({ length: model.attributes.made.count }, (_, i) => madeAt(model, i));
    const seen = strokes(model);
    expect(Array.from({ length: model.attributes.made.count }, (_, i) => madeAt(model, i))).toEqual(before);
    const flowers = petals.attributes.position.count;
    expect(seen.slice(0, flowers).every(({ firm }) => firm === 0)).toBe(true);
    expect(seen.slice(flowers, flowers + 24).every(({ firm }) => firm > 0)).toBe(true);
    expect(seen.slice(flowers + 24).every(({ firm }) => firm === 0)).toBe(true);
  });

  it("gives the same again when it is done again", () => {
    const model = () => merge([paint(at(box(0.2, 1.8, 0.05), { r: [0.2, 0.3, 0] }), COLOURS.wood), paint(cylinder(1, 1.2, 2, 9), COLOURS.stone)]);
    const [once, twice] = [model(), model()];
    finish(laidOn(once, [1, 1, 1]));
    finish(laidOn(twice, [1, 1, 1]));
    finish(laidOn(twice, [1, 1, 1]));
    expect(twice.attributes.made.array).toEqual(once.attributes.made.array);
  });

  it("asks for its new numbers to be sent to the screen", () => {
    const wall = paint(box(1, 1, 1), COLOURS.stone);
    const { version } = wall.attributes.made as THREE.BufferAttribute;
    finish(laidOn(wall, [1, 1, 1]));
    expect((wall.attributes.made as THREE.BufferAttribute).version).toBe(version + 1);
  });

  it("stays within what a corner can carry, however long a wall is", () => {
    const quay = paint(box(180, 3, 2), COLOURS.brick);
    for (const { across } of strokes(quay)) expect(Math.abs(across)).toBeLessThan(64);
    expect(SURFACES[madeAt(quay, 0)]).toBe("brick");
  });
});
