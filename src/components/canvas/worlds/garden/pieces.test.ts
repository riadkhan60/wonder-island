import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { LAPS } from "@/game/logic/pondLaps";
import { lightness } from "@/test/colours";
import { bounds, corners as cornersOf, paintedIn, triangles } from "@/test/models";
import { FLYERS, PAINTS, PLAY, RINGS } from "./palette";
import * as pieces from "./pieces";
import { BOARD, CAKE, cakeOutline, DEW_LEAF, halvesOf, placeSpot, quartersOf, ROW, SEED_GAP, SQUARE } from "./play";
import { THING_HEIGHT } from "./solids";

describe("what the garden's games are played with", () => {
  it("lays a furrow along its row, as long as one and low over the earth", () => {
    const box = bounds(cornersOf(pieces.buildFurrow()));
    expect(box.max.x - box.min.x).toBeCloseTo(1, 5);
    expect(box.max.y).toBeLessThan(0.25);
    expect(pieces.furrowLength(5)).toBeGreaterThan(4 * SEED_GAP.along + 0.8);
  });

  it("makes seeds and drops big enough to count and apart enough to be told apart", () => {
    const seed = bounds(cornersOf(pieces.buildSeed()));
    expect(seed.max.x - seed.min.x).toBeGreaterThan(0.6);
    expect(seed.max.x - seed.min.x).toBeLessThan(SEED_GAP.along * 0.7);
    const drop = bounds(cornersOf(pieces.buildDrop()));
    expect(drop.max.x - drop.min.x).toBeLessThan(DEW_LEAF.gap - 0.15);
  });

  it("makes a hole a seed would fit in, lying on the furrow, and as easily counted as the seeds", () => {
    const [seed, hole] = [bounds(cornersOf(pieces.buildSeed())), bounds(cornersOf(pieces.buildHole()))];
    expect(hole.max.x - hole.min.x).toBeGreaterThan(seed.max.x - seed.min.x);
    expect(hole.max.x - hole.min.x).toBeLessThan(SEED_GAP.along * 0.7);
    // It shows over the ridge of the furrow, and lies far lower than a seed.
    expect(hole.max.y).toBeGreaterThan(bounds(cornersOf(pieces.buildFurrow())).max.y);
    expect(hole.max.y).toBeLessThan(0.3);
    expect(seed.max.y).toBeGreaterThan(hole.max.y * 2);
    // Dark in the middle, with a rim of lighter earth all round it.
    const dark = bounds(paintedIn(pieces.buildHole(), PLAY.hole));
    expect(dark.max.y).toBeCloseTo(hole.max.y, 1);
    for (const side of ["x", "z"] as const) {
      expect(dark.max[side]).toBeLessThan(hole.max[side] - 0.05);
      expect(dark.min[side]).toBeGreaterThan(hole.min[side] + 0.05);
    }
  });

  it("leaves a dragonfly's room in a ring", () => {
    const ring = cornersOf(pieces.buildRing()).filter((p) => p.y > -LAPS.ring * 0.7);
    expect(Math.min(...ring.map((p) => Math.hypot(p.x, p.y)))).toBeGreaterThan(LAPS.ring - 0.15);
    const box = bounds(cornersOf(pieces.buildWayArrow()));
    // It points along +z: its head is wide and its tip is on the middle.
    const tip = cornersOf(pieces.buildWayArrow()).filter((p) => p.z > box.max.z - 0.02);
    expect(Math.max(...tip.map((p) => Math.abs(p.x)))).toBeLessThan(0.1);
  });

  it("keeps the squares of a wing on its paper, and the paper on the board", () => {
    for (const [rows, cols] of [[3, 2], [3, 3], [4, 3]]) {
      const paper = bounds(cornersOf(pieces.buildWingPaper(rows, cols)));
      expect(paper.max.x).toBeGreaterThan(SQUARE.body + cols * SQUARE.size);
      expect(paper.max.x).toBeLessThan(BOARD.halfWide);
      expect(paper.max.y).toBeLessThan(BOARD.halfHigh);
    }
  });

  it("builds every part of a cake as big as its outline, from the table up", () => {
    for (const outlinePart of [...halvesOf("leaf", 0.42), ...halvesOf("square", 0), ...quartersOf(30)]) {
      const box = bounds(cornersOf(pieces.buildCakePart(outlinePart)));
      expect(box.min.y).toBeCloseTo(0, 5);
      expect(box.max.y).toBeCloseTo(CAKE.high, 5);
      expect(box.max.x).toBeCloseTo(Math.max(...outlinePart.outline.map((c) => c[0])), 4);
      // The back of the cake is away from the camera, which looks from the south.
      expect(box.min.z).toBeCloseTo(-Math.max(...outlinePart.outline.map((c) => c[1])), 4);
    }
  });

  it("holds the cutter clear over the cake, wider than any cake is deep", () => {
    const box = bounds(cornersOf(pieces.buildCutter()));
    expect(box.min.y).toBeGreaterThan(CAKE.high);
    const deepest = Math.max(...(["round", "square", "leaf"] as const).flatMap((shape) => cakeOutline(shape).map((c) => c[1])));
    expect(box.max.z).toBeGreaterThan(deepest);
  });

  it("stands the drum, the table and the leaves as high as Milo stands on them", () => {
    expect(bounds(cornersOf(pieces.buildLeafDrum())).max.y).toBeCloseTo(THING_HEIGHT.drum, 1);
    expect(bounds(cornersOf(pieces.buildCakeTable())).max.y - THING_HEIGHT.table).toBeLessThan(0.08);
    expect(Math.abs(bounds(cornersOf(pieces.buildDewLeaves())).max.y - THING_HEIGHT.dew)).toBeLessThan(0.2);
  });

  it("holds each of Ember's leaves up on a stalk as thick as a stem, out of the ground beside the middle", () => {
    const stalks = paintedIn(pieces.buildDewLeaves(), PLAY.dewStalk);
    for (const side of [-1, 1]) {
      const own = bounds(stalks.filter((p) => p.x * side > 0));
      // Thick where it goes into the ground: it is what the leaf stands on.
      const foot = bounds(stalks.filter((p) => p.x * side > 0 && p.y < 0));
      expect(foot.max.x - foot.min.x).toBeGreaterThan(0.7);
      expect(own.min.y).toBeLessThan(0);
      expect(own.max.y).toBeGreaterThan(THING_HEIGHT.dew - 0.4);
      expect(own.max.z).toBeGreaterThan(1.5);
    }
  });

  it("paints the back of Bert's board too, in all three of his paints, and keeps the paint on the board", () => {
    const board = pieces.buildBoard();
    for (const paint of PAINTS) {
      const own = paintedIn(board, paint);
      expect(own.length).toBeGreaterThan(20);
      const box = bounds(own);
      expect(box.max.z).toBeLessThan(-0.07);
      expect(Math.max(-box.min.x, box.max.x)).toBeLessThan(BOARD.halfWide - 0.1);
      expect(Math.max(box.max.y - 2.55, 2.55 - box.min.y)).toBeLessThan(BOARD.halfHigh - 0.1);
    }
  });

  it("hangs eight places inside the line's two twigs", () => {
    const twig = bounds(cornersOf(pieces.buildRowLine(4.1, 2.75))).max.x;
    expect(Math.abs(placeSpot(8, 0).x - placeSpot(8, 7).x) / 2 + ROW.reach).toBeLessThan(twig);
  });

  it("tells a beat from a rest by its shape and its size, not only by its colour", () => {
    const wide = (g: THREE.BufferGeometry) => bounds(cornersOf(g).filter((p) => p.y < 0.45)).max.x;
    expect(wide(pieces.buildBeat())).toBeGreaterThan(wide(pieces.buildRest()) * 1.5);
    // A rest is open in the middle.
    expect(cornersOf(pieces.buildRest()).some((p) => Math.hypot(p.x, p.y) < 0.1)).toBe(false);
    expect(cornersOf(pieces.buildBeat()).some((p) => Math.hypot(p.x, p.y) < 0.1)).toBe(true);
  });

  it("is painted so that what matters is told apart in light and dark as well", () => {
    for (const [a, b] of [[PAINTS[0], PAINTS[1]], [PAINTS[1], PAINTS[2]], [PLAY.plain, PAINTS[0]], [PLAY.seed, PLAY.furrow], [PLAY.seed, PLAY.hole], [PLAY.hole, PLAY.furrow], [PLAY.sproutTop, PLAY.furrow], [PLAY.beat, PLAY.rest]]) {
      expect(Math.abs(lightness(a) - lightness(b)), `${a} and ${b}`).toBeGreaterThan(0.12);
    }
    expect(new Set([...Object.values(FLYERS), RINGS.next]).size).toBe(5);
  });

  it("is cheap to draw", () => {
    const cost = (g: THREE.BufferGeometry) => triangles(g);
    expect(cost(pieces.buildSeed()) * 50).toBeLessThan(10000);
    expect(cost(pieces.buildSprout()) * 50).toBeLessThan(14000);
    expect(cost(pieces.buildHole()) * 25).toBeLessThan(2500);
    expect(cost(pieces.buildDrop()) * 32).toBeLessThan(12000);
    expect(cost(pieces.buildRing()) * 8).toBeLessThan(9000);
    expect(paintedIn(pieces.buildCakePart(halvesOf("round", 0)[0]), PLAY.icing).length).toBeGreaterThan(0);
  });
});
