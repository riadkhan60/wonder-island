import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { roadSpot } from "@/game/world/canyon/circuit";
import { BAY_POSTS, BAY_SIGNS, GANTRY_POSTS, HAY_WALL, RAMP, STEPS, TYRE_BOUNCERS, TYRE_WALLS } from "@/game/world/canyon/layout";
import { CAR_PARK, CIRCUIT, PIT_LANE, PODIUM } from "@/game/world/canyon/sites";
import { bridgeDeckHeight } from "@/game/world/props";
import { ahead, bounds, corners, facesOf, out, paintedBetween, paintedIn, reach, reads, ready, rightOf, runs, standingAt, triangles, UP } from "@/test/models";
import { topAt } from "../../lib/geometry";
import {
  BAY_BOARD,
  BAY_POST_SIZE,
  buildBayPost,
  buildBaySign,
  buildBays,
  buildGantry,
  buildHayBale,
  buildHayWall,
  buildPodiumBlock,
  buildRamp,
  buildTyreBouncer,
  buildTyreStack,
  GANTRY_PLACE,
  GANTRY_SIGN,
  GANTRY_SIZE,
  HAY_BALE,
  PITS_SIGN,
  PODIUM_SIGN,
  TYRE_STACK,
} from "./furniture";
import { ADOBE, TRACK } from "./palette";

describe("the start gantry", () => {
  const gantry = buildGantry();
  const all = corners(gantry);
  const { half, post, height, clear } = GANTRY_SIZE;
  const [first, second] = GANTRY_POSTS;
  const line = roadSpot(0, 0);
  const driving = ahead(line.yaw);
  const inWorld = standingAt(GANTRY_PLACE);
  /** Whether a point of the model is on the side the drivers come up to the line from. */
  const coming = (p: THREE.Vector3) => inWorld(p).sub(new THREE.Vector3(GANTRY_PLACE.x, 0, GANTRY_PLACE.z)).dot(driving) < 0;
  const banner = bounds(paintedIn(gantry, TRACK.banner));
  const lettering = paintedIn(gantry, TRACK.lettering);

  it("is painted and lit", () => ready(gantry));

  it("stands midway between its two posts, turned the way the karts drive", () => {
    expect(GANTRY_PLACE.x).toBeCloseTo((first.x + second.x) / 2, 9);
    expect(GANTRY_PLACE.z).toBeCloseTo((first.z + second.z) / 2, 9);
    expect(GANTRY_PLACE.y).toBeCloseTo(Math.min(first.y, second.y), 9);
    expect(GANTRY_PLACE.yaw).toBe(line.yaw);
    expect(half).toBeCloseTo(Math.hypot(first.x - second.x, first.z - second.z) / 2, 9);
    // Its posts are the two rounds that stop a kart.
    const a = inWorld(new THREE.Vector3(half, 0, 0));
    const b = inWorld(new THREE.Vector3(-half, 0, 0));
    expect(Math.hypot(a.x - first.x, a.z - first.z)).toBeLessThan(1e-6);
    expect(Math.hypot(b.x - second.x, b.z - second.z)).toBeLessThan(1e-6);
  });

  it("keeps everything lower than its clearance to its two posts, so nothing hangs where a kart or its camera goes", () => {
    expect(clear).toBeGreaterThanOrEqual(4.8);
    expect(post).toBeLessThanOrEqual(first.radius);
    for (const p of all) {
      if (p.y >= clear - 1e-6) continue;
      expect(Math.min(Math.hypot(p.x - half, p.z), Math.hypot(p.x + half, p.z))).toBeLessThanOrEqual(first.radius + 1e-6);
    }
    expect(bounds(all).max.y).toBeCloseTo(height, 6);
    expect(height).toBeLessThan(8.5);
    expect(bounds(all).min.y).toBeLessThan(-0.3);
  });

  it("stands on two posts in red and white bands, from the sand up to the beam", () => {
    for (const side of [-1, 1]) {
      const bands = facesOf(gantry).filter((face) => face.corners.every((p) => Math.abs(Math.hypot(p.x - side * half, p.z) - post) < 1e-5));
      expect(bands.length).toBeGreaterThan(0);
      for (const face of bands) expect(face.is(TRACK.red) || face.is(TRACK.white)).toBe(true);
      const upwards = [...bands].sort((a, b) => a.middle.y - b.middle.y);
      expect(runs(upwards.map((face) => face.is(TRACK.red)))).toBeGreaterThanOrEqual(6);
      const heights = bands.flatMap((face) => face.corners.map((p) => p.y));
      expect(Math.min(...heights)).toBeLessThanOrEqual(0.4);
      expect(Math.max(...heights)).toBeGreaterThanOrEqual(clear);
    }
  });

  it("hangs a red banner over the middle of the racing road", () => {
    const middle = inWorld(banner.getCenter(new THREE.Vector3()));
    expect(Math.hypot(middle.x - line.x, middle.z - line.z)).toBeLessThan(0.01);
    const width = banner.max.x - banner.min.x;
    expect(width).toBeLessThanOrEqual(2 * CIRCUIT.halfWidth);
    expect(width).toBeGreaterThan(CIRCUIT.halfWidth);
    expect(banner.min.y).toBeGreaterThanOrEqual(clear);
    expect(banner.max.y - banner.min.y).toBeGreaterThan(1.2);
    expect(banner.max.z).toBeCloseTo(-banner.min.z, 6);
  });

  it("says START on both faces of the banner, the right way round for the drivers who come up to it", () => {
    const ink = lettering.filter((p) => p.x > banner.min.x && p.x < banner.max.x && p.y > banner.min.y && p.y < banner.max.y);
    // Someone who looks at a face that looks back down the road has their right hand where the drivers have theirs.
    expect(reads(ink.filter(coming).map(inWorld), rightOf(driving.clone().negate()), UP, "START", GANTRY_SIGN)).toBe(true);
    expect(reads(ink.filter((p) => !coming(p)).map(inWorld), rightOf(driving), UP, "START", GANTRY_SIGN)).toBe(true);
    expect(GANTRY_SIGN.size).toBeGreaterThanOrEqual(1.2);
    for (const p of ink) {
      const proud = Math.abs(p.z) - banner.max.z;
      expect(proud).toBeGreaterThan(0.002);
      expect(proud).toBeLessThan(0.03);
      expect(p.x).toBeGreaterThan(banner.min.x + 0.2);
      expect(p.x).toBeLessThan(banner.max.x - 0.2);
      expect(p.y).toBeGreaterThan(banner.min.y + 0.08);
      expect(p.y).toBeLessThan(banner.max.y - 0.08);
    }
  });

  it("has a strip of black and white checks under the banner, on both its faces", () => {
    const strip = bounds(paintedIn(gantry, TRACK.white).filter((p) => p.x > banner.min.x - 0.01 && p.x < banner.max.x + 0.01 && p.y < banner.min.y + 1e-6));
    expect(strip.max.y).toBeCloseTo(banner.min.y, 6);
    expect(strip.min.y).toBeGreaterThanOrEqual(clear - 1e-6);
    expect(strip.min.x).toBeCloseTo(banner.min.x, 6);
    expect(strip.max.x).toBeCloseTo(banner.max.x, 6);
    const dark = facesOf(gantry).filter((face) => face.is(ADOBE.letter));
    for (const side of [-1, 1]) {
      // Each black check is a flat square of two triangles.
      const mine = dark.filter((face) => face.middle.z * side > 0);
      expect(mine.length % 2).toBe(0);
      const squares: THREE.Box3[] = [];
      for (let i = 0; i < mine.length; i += 2) squares.push(bounds([...mine[i].corners, ...mine[i + 1].corners]));
      expect(squares.length).toBeGreaterThanOrEqual(12);
      const size = squares[0].max.x - squares[0].min.x;
      for (const square of squares) {
        expect(square.max.x - square.min.x).toBeCloseTo(size, 5);
        expect(square.max.y - square.min.y).toBeCloseTo(size, 5);
        expect(square.max.z - square.min.z).toBeLessThan(1e-6);
        const proud = square.max.z * side - strip.max.z;
        expect(proud).toBeGreaterThan(0.002);
        expect(proud).toBeLessThan(0.02);
        expect(square.min.x).toBeGreaterThanOrEqual(strip.min.x - 1e-5);
        expect(square.max.x).toBeLessThanOrEqual(strip.max.x + 1e-5);
        expect(square.min.y).toBeGreaterThanOrEqual(strip.min.y - 1e-5);
        expect(square.max.y).toBeLessThanOrEqual(strip.max.y + 1e-5);
      }
      // Black and white by turns, along the strip and up it: no two black checks share a side.
      for (const a of squares) {
        for (const b of squares) {
          if (a !== b) expect(Math.abs(a.min.x - b.min.x) + Math.abs(a.min.y - b.min.y)).toBeGreaterThan(size * 1.5);
        }
      }
      // Half the strip is black.
      expect(squares.length * size * size).toBeCloseTo(((strip.max.x - strip.min.x) * (strip.max.y - strip.min.y)) / 2, 2);
    }
  });

  it("makes each black check a whole square, both its halves seen from that face of the strip", () => {
    const dark = facesOf(gantry).filter((face) => face.is(ADOBE.letter));
    for (const side of [-1, 1]) {
      const mine = dark.filter((face) => face.middle.z * side > 0);
      expect(mine.length).toBeGreaterThan(0);
      for (let i = 0; i < mine.length; i += 2) {
        const halves = [mine[i], mine[i + 1]];
        for (const half of halves) expect(half.looks.z * side).toBeGreaterThan(0.99);
        // The two halves lie either side of the square's middle, so their own middles meet there.
        const middle = bounds([...halves[0].corners, ...halves[1].corners]).getCenter(new THREE.Vector3());
        expect(halves[0].middle.clone().add(halves[1].middle).divideScalar(2).distanceTo(middle)).toBeLessThan(1e-5);
      }
    }
  });

  it("shows the way into the pit lane: PITS on a blue board over it, on both faces", () => {
    const board = bounds(paintedIn(gantry, TRACK.boardRim));
    for (const x of [board.min.x, board.max.x]) {
      const end = inWorld(new THREE.Vector3(x, 0, 0));
      expect(end.z).toBeGreaterThan(PIT_LANE.north);
      expect(end.z).toBeLessThan(PIT_LANE.south);
    }
    expect(board.min.y).toBeGreaterThanOrEqual(clear);
    const ink = lettering.filter((p) => p.x > board.min.x && p.x < board.max.x && p.y > board.min.y && p.y < board.max.y);
    expect(reads(ink.filter(coming).map(inWorld), rightOf(driving.clone().negate()), UP, "PITS", PITS_SIGN)).toBe(true);
    expect(reads(ink.filter((p) => !coming(p)).map(inWorld), rightOf(driving), UP, "PITS", PITS_SIGN)).toBe(true);
    expect(PITS_SIGN.size).toBeGreaterThanOrEqual(0.7);
    for (const p of ink) {
      const proud = Math.abs(p.z) - board.max.z;
      expect(proud).toBeGreaterThan(0.002);
      expect(proud).toBeLessThan(0.03);
      expect(p.x).toBeGreaterThan(board.min.x + 0.1);
      expect(p.x).toBeLessThan(board.max.x - 0.1);
      expect(p.y).toBeGreaterThan(board.min.y + 0.06);
      expect(p.y).toBeLessThan(board.max.y - 0.06);
    }
  });

  it("joins its posts with a beam of dark metal that the banner and the board hang from", () => {
    const beam = bounds(paintedIn(gantry, TRACK.metalDark).filter((p) => p.y >= clear));
    expect(beam.min.x).toBeLessThanOrEqual(-half + post);
    expect(beam.max.x).toBeGreaterThanOrEqual(half - post);
    expect(banner.max.y).toBeGreaterThanOrEqual(beam.min.y - 1e-6);
    const board = bounds(paintedIn(gantry, TRACK.boardRim));
    const hangers = paintedIn(gantry, TRACK.metal).filter((p) => p.x > board.min.x && p.x < board.max.x);
    expect(hangers.length).toBeGreaterThan(0);
    expect(bounds(hangers).min.y).toBeLessThanOrEqual(board.max.y + 1e-6);
    expect(bounds(hangers).max.y).toBeGreaterThanOrEqual(beam.min.y - 1e-6);
  });

  it("has no lamps to count down from: it is painted in nothing but its own few paints", () => {
    const paints = [TRACK.red, TRACK.white, TRACK.metal, TRACK.metalDark, TRACK.banner, TRACK.boardRim, ADOBE.letter];
    expect(paintedIn(gantry, ...paints).length).toBe(all.length);
  });

  it("costs fewer than 2600 triangles", () => {
    expect(triangles(gantry)).toBeLessThan(2600);
  });
});

describe("a stack of old tyres", () => {
  const stack = buildTyreStack();
  const all = corners(stack);
  const traits = stack.attributes.traits;
  const colors = stack.attributes.color;
  const tinted = all.filter((_, i) => traits.getX(i) === 1);
  const plain = all.filter((_, i) => traits.getX(i) === 0);

  it("is painted and lit", () => ready(stack));

  it("is as wide as the round that stops a kart, about as high as a kart's wheels, and goes into the sand", () => {
    for (const spot of TYRE_WALLS) expect(spot.radius).toBe(TYRE_WALLS[0].radius);
    expect(reach(all)).toBeLessThanOrEqual(TYRE_WALLS[0].radius + 1e-9);
    expect(reach(all)).toBeGreaterThan(TYRE_WALLS[0].radius - 0.06);
    expect(reach(all)).toBeCloseTo(TYRE_STACK.radius, 5);
    expect(bounds(all).max.y).toBeCloseTo(TYRE_STACK.height, 5);
    expect(TYRE_STACK.height).toBeGreaterThan(0.8);
    expect(TYRE_STACK.height).toBeLessThan(1.15);
    expect(bounds(all).min.y).toBeLessThan(-0.25);
  });

  it("is three tyres, the tread of each white to take the paint of its place, with dark rubber between them", () => {
    expect(TYRE_STACK.tyres).toBe(3);
    expect(tinted.length + plain.length).toBe(all.length);
    all.forEach((p, i) => {
      expect(traits.getY(i)).toBe(0);
      if (traits.getX(i) !== 1) return;
      expect([colors.getX(i), colors.getY(i), colors.getZ(i)]).toEqual([1, 1, 1]);
      expect(out(p)).toBeCloseTo(TYRE_STACK.radius, 5);
    });
    expect(paintedIn(stack, TRACK.rubber, TRACK.rubberLight).length).toBe(plain.length);
    // One band of tread to a tyre, each with an edge below and an edge above.
    const levels = [...new Set(tinted.map((p) => Math.round(p.y * 1000) / 1000))].sort((a, b) => a - b);
    expect(levels.length).toBe(TYRE_STACK.tyres * 2);
    expect(levels[0]).toBeGreaterThan(0);
    for (let k = 0; k < levels.length; k += 2) expect(levels[k + 1] - levels[k]).toBeGreaterThan(0.12);
    // Between one tread and the next the stack goes in, and is dark.
    for (let k = 1; k < levels.length - 1; k += 2) {
      expect(levels[k + 1] - levels[k]).toBeGreaterThan(0.05);
      const groove = plain.filter((p) => p.y > levels[k] + 1e-3 && p.y < levels[k + 1] - 1e-3);
      expect(groove.length).toBeGreaterThan(0);
      expect(reach(groove)).toBeLessThan(TYRE_STACK.radius - 0.08);
    }
  });

  it("has a hole down the middle of the top tyre, with a flat rim round it", () => {
    const middle = topAt(stack, 0, 0);
    expect(middle).not.toBeNull();
    expect(middle!).toBeLessThan(TYRE_STACK.height - 0.15);
    expect(middle!).toBeGreaterThan(0.3);
    expect(topAt(stack, TYRE_STACK.radius * 0.65, 0)).toBeCloseTo(TYRE_STACK.height, 5);
    expect(topAt(stack, 0, -TYRE_STACK.radius * 0.65)).toBeCloseTo(TYRE_STACK.height, 5);
  });

  it("costs fewer than 220 triangles", () => {
    expect(triangles(stack)).toBeLessThan(220);
  });
});

describe("the hay bales behind the skittles", () => {
  const bale = buildHayBale();
  const all = corners(bale);
  const twine = paintedIn(bale, TRACK.twine);
  const straw = paintedBetween(bale, TRACK.strawDark, TRACK.straw);
  const { length, depth, height } = HAY_BALE;

  it("is painted and lit", () => ready(bale));

  it("is an oblong bale of golden straw, darker towards the sand", () => {
    expect(straw.length + twine.length).toBe(all.length);
    const box = bounds(straw);
    expect(box.max.x).toBeCloseTo(length / 2, 5);
    expect(box.min.x).toBeCloseTo(-length / 2, 5);
    expect(box.max.z).toBeCloseTo(depth / 2, 5);
    expect(box.min.z).toBeCloseTo(-depth / 2, 5);
    expect(box.max.y).toBeCloseTo(height, 5);
    expect(box.min.y).toBeLessThan(-0.15);
    expect(length).toBeGreaterThan(depth * 1.5);
    expect(height).toBeGreaterThan(0.7);
    expect(height).toBeLessThan(1.2);
    const dark = paintedIn(bale, TRACK.strawDark);
    const light = paintedIn(bale, TRACK.straw);
    expect(dark.length).toBeGreaterThan(0);
    expect(light.length).toBeGreaterThan(0);
    expect(Math.max(...dark.map((p) => p.y))).toBeLessThan(Math.min(...light.map((p) => p.y)));
  });

  it("fits in the round that stops a kart", () => {
    for (const spot of HAY_WALL) expect(spot.radius).toBe(HAY_WALL[0].radius);
    expect(reach(all)).toBeLessThanOrEqual(HAY_WALL[0].radius + 1e-9);
    expect(reach(all)).toBeGreaterThan(HAY_WALL[0].radius - 0.08);
  });

  it("is tied round with two bands of twine, just proud of the straw", () => {
    const left = bounds(twine.filter((p) => p.x < 0));
    const right = bounds(twine.filter((p) => p.x > 0));
    for (const band of [left, right]) {
      expect(band.max.x - band.min.x).toBeLessThan(0.12);
      expect(band.max.y).toBeGreaterThan(height);
      expect(band.max.y).toBeLessThan(height + 0.03);
      expect(band.max.z).toBeGreaterThan(depth / 2);
      expect(band.max.z).toBeLessThan(depth / 2 + 0.03);
      expect(band.min.z).toBeLessThan(-depth / 2);
      expect(band.min.z).toBeGreaterThan(-depth / 2 - 0.03);
    }
    expect(right.min.x - left.max.x).toBeGreaterThan(length * 0.3);
    expect(left.min.x).toBeCloseTo(-right.max.x, 5);
  });

  it("costs fewer than 200 triangles", () => {
    expect(triangles(bale)).toBeLessThan(200);
  });

  describe("in a wall", () => {
    const wall = buildHayWall();
    const each = all.length;
    const row = new THREE.Vector3(HAY_WALL[1].x - HAY_WALL[0].x, 0, HAY_WALL[1].z - HAY_WALL[0].z);
    const spacing = row.length();
    row.normalize();
    const across = new THREE.Vector3().crossVectors(UP, row);

    it("stands a bale on each of its spots, long side along the row", () => {
      expect(triangles(wall)).toBe(triangles(bale) * HAY_WALL.length);
      HAY_WALL.forEach((spot, i) => {
        const mine = corners(wall).slice(i * each, (i + 1) * each);
        const here = new THREE.Vector3(spot.x, 0, spot.z);
        const along = mine.map((p) => p.dot(row) - here.dot(row));
        const sideways = mine.map((p) => p.dot(across) - here.dot(across));
        expect(Math.max(...along)).toBeCloseTo(length / 2, 4);
        expect(Math.min(...along)).toBeCloseTo(-length / 2, 4);
        expect(Math.max(...sideways)).toBeLessThan(depth / 2 + 0.03);
        expect(Math.max(...sideways)).toBeGreaterThanOrEqual(depth / 2 - 1e-5);
        expect(Math.min(...sideways)).toBeGreaterThan(-depth / 2 - 0.03);
        expect(bounds(mine).min.y).toBeCloseTo(spot.y + bounds(all).min.y, 5);
      });
    });

    it("leaves no gap a skittle could roll through, and no bale in another", () => {
      for (let i = 1; i < HAY_WALL.length; i++) expect(Math.hypot(HAY_WALL[i].x - HAY_WALL[i - 1].x, HAY_WALL[i].z - HAY_WALL[i - 1].z)).toBeCloseTo(spacing, 6);
      expect(spacing - length).toBeGreaterThanOrEqual(0);
      expect(spacing - length).toBeLessThan(0.2);
    });
  });
});

describe("the signs and posts of the car park", () => {
  const sign = buildBaySign();
  const post = buildBayPost();

  it("are painted and lit", () => {
    ready(sign);
    ready(post);
  });

  it("holds a blank board up on a post for the number of its bay, with a blue rim all round and nothing in front of it", () => {
    const board = bounds(paintedIn(sign, TRACK.board));
    expect(board.max.x - board.min.x).toBeCloseTo(BAY_BOARD.width, 5);
    expect(board.max.y - board.min.y).toBeCloseTo(BAY_BOARD.height, 5);
    expect((board.max.y + board.min.y) / 2).toBeCloseTo(BAY_BOARD.middle, 5);
    expect(board.max.x + board.min.x).toBeCloseTo(0, 5);
    expect(board.max.z).toBeCloseTo(BAY_BOARD.face, 5);
    // From its foot upwards, nothing stands in front of the board to hide a number.
    expect(bounds(corners(sign).filter((p) => p.y > 0.5)).max.z).toBeCloseTo(BAY_BOARD.face, 5);
    expect(BAY_BOARD.width).toBeGreaterThanOrEqual(1);
    expect(BAY_BOARD.height).toBeGreaterThanOrEqual(0.8);
    const rim = bounds(paintedIn(sign, TRACK.boardRim));
    for (const [outer, inner] of [
      [-rim.min.x, -board.min.x],
      [rim.max.x, board.max.x],
      [-rim.min.y, -board.min.y],
      [rim.max.y, board.max.y],
    ]) {
      expect(outer - inner).toBeGreaterThan(0.03);
      expect(outer - inner).toBeLessThan(0.15);
    }
    expect(rim.max.z).toBeLessThan(BAY_BOARD.face);
  });

  it("holds its board up on its post, which runs from the sand to the top of the board", () => {
    const post = bounds(paintedIn(sign, TRACK.metal));
    const board = bounds(paintedIn(sign, TRACK.board));
    expect(post.min.y).toBeLessThan(0);
    expect(post.max.y).toBeGreaterThanOrEqual(board.max.y);
    expect(post.max.y).toBeLessThan(board.max.y + 0.15);
  });

  it("keeps to its post below the height of a kart, so a kart can park right up to it", () => {
    for (const spot of BAY_SIGNS) expect(spot.radius).toBe(BAY_SIGNS[0].radius);
    const low = corners(sign).filter((p) => p.y < 1.55);
    expect(low.length).toBeGreaterThan(0);
    expect(reach(low)).toBeLessThanOrEqual(BAY_SIGNS[0].radius);
    expect(bounds(low).min.y).toBeLessThan(-0.25);
    expect(paintedIn(sign, TRACK.metal, TRACK.metalDark).length).toBeGreaterThanOrEqual(low.length);
  });

  it("has short posts in red and white bands between the bays", () => {
    const all = corners(post);
    for (const spot of BAY_POSTS) expect(spot.radius).toBe(BAY_POSTS[0].radius);
    expect(reach(all)).toBeLessThanOrEqual(BAY_POSTS[0].radius);
    expect(reach(all)).toBeGreaterThan(0.12);
    expect(bounds(all).max.y).toBeCloseTo(BAY_POST_SIZE.height, 5);
    expect(BAY_POST_SIZE.height).toBeGreaterThan(0.7);
    expect(BAY_POST_SIZE.height).toBeLessThan(1.2);
    expect(bounds(all).min.y).toBeLessThan(-0.25);
    const bands = facesOf(post)
      .filter((face) => face.is(TRACK.red) || face.is(TRACK.white))
      .sort((a, b) => a.middle.y - b.middle.y);
    expect(runs(bands.map((face) => face.is(TRACK.red)))).toBeGreaterThanOrEqual(3);
  });

  it("cost fewer than 150 triangles each", () => {
    expect(triangles(sign)).toBeLessThan(150);
    expect(triangles(post)).toBeLessThan(150);
  });

  describe("in the car park", () => {
    const bays = buildBays();
    const signCorners = corners(sign);
    const postCorners = corners(post);

    it("stands a sign at the back of each bay and a post at each side of it, all in one piece", () => {
      expect(triangles(bays)).toBe(BAY_SIGNS.length * triangles(sign) + BAY_POSTS.length * triangles(post));
      const mine = corners(bays);
      BAY_SIGNS.forEach((spot, i) => {
        const expected = signCorners.map(standingAt(spot));
        expected.forEach((p, k) => expect(p.distanceTo(mine[i * signCorners.length + k])).toBeLessThan(1e-4));
      });
      const after = BAY_SIGNS.length * signCorners.length;
      BAY_POSTS.forEach((spot, i) => {
        const expected = postCorners.map(standingAt(spot));
        expected.forEach((p, k) => expect(p.distanceTo(mine[after + i * postCorners.length + k])).toBeLessThan(1e-4));
      });
    });

    it("turns each board towards its bay", () => {
      const middle = (CAR_PARK.back + CAR_PARK.front) / 2;
      for (const spot of BAY_SIGNS) {
        const toBay = new THREE.Vector3(0, 0, middle - spot.z);
        expect(toBay.dot(ahead(spot.yaw))).toBeGreaterThan(1);
      }
    });
  });
});

describe.each(STEPS.map((step) => [step.id, step] as const))("the podium block %s", (_, step) => {
  const block = buildPodiumBlock(step);
  const all = corners(block);
  const place = Number(step.id.slice(-1));
  const medals = [TRACK.gold, TRACK.silver, TRACK.bronze];
  const medal = medals[place - 1];

  it("is painted and lit", () => ready(block));

  it("is a drum as wide as the block Milo hops onto, flat on top at just its height", () => {
    expect(reach(all)).toBeLessThanOrEqual(step.radius);
    expect(reach(all)).toBeGreaterThan(step.radius - 0.06);
    expect(bounds(all).max.y).toBeCloseTo(step.height, 5);
    expect(bounds(all).min.y).toBeLessThan(-0.3);
    for (const [x, z] of [
      [0, 0],
      [0.7, 0],
      [-0.7, 0],
      [0, 0.7],
      [0, -0.7],
    ]) {
      expect(topAt(block, x * step.radius, z * step.radius)).toBeCloseTo(step.height, 5);
    }
  });

  it("is gold for first place, silver for second and bronze for third, the higher the better", () => {
    expect([1, 2, 3]).toContain(place);
    expect(STEPS.filter((other) => other.height > step.height).length).toBe(place - 1);
    for (const other of medals) if (other !== medal) expect(paintedIn(block, other).length).toBe(0);
    // The drum itself is the medal's colour: all round its side, and the middle of its top.
    const metal = facesOf(block).filter((face) => face.is(medal));
    expect(facesOf(block).filter((face) => !face.is(medal) && !face.is(TRACK.white) && !face.is(ADOBE.letter))).toEqual([]);
    const drum = reach(paintedIn(block, medal));
    const wall = metal.filter((face) => face.middle.y < step.height - 0.1 && face.corners.every((p) => Math.abs(out(p) - drum) < 1e-5));
    // Twelve ways round, like the hours of a clock, each with some of the wall in it.
    const round = new Set(wall.map((face) => (Math.round((Math.atan2(face.middle.x, face.middle.z) / Math.PI) * 6) + 12) % 12));
    expect(round.size).toBe(12);
    expect(Math.min(...wall.flatMap((face) => face.corners.map((p) => p.y)))).toBeLessThan(0);
    expect(metal.some((face) => face.corners.some((p) => out(p) < 1e-6 && Math.abs(p.y - step.height) < 1e-6))).toBe(true);
    // A white band round its top edge.
    const band = paintedIn(block, TRACK.white);
    expect(band.length).toBeGreaterThan(0);
    expect(bounds(band).min.y).toBeGreaterThan(step.height - 0.2);
  });

  it("has its place written on it in dark numerals, towards the track and towards the village", () => {
    // The track is to the north of the podium, the village to the south.
    expect(PODIUM.z).toBeGreaterThan(roadSpot(0, 0).z);
    const ink = paintedIn(block, ADOBE.letter);
    const north = new THREE.Vector3(0, 0, -1);
    expect(reads(ink.filter((p) => p.z < 0), rightOf(north), UP, String(place), PODIUM_SIGN)).toBe(true);
    expect(reads(ink.filter((p) => p.z > 0), rightOf(north.clone().negate()), UP, String(place), PODIUM_SIGN)).toBe(true);
    const drum = reach(paintedIn(block, medal));
    for (const p of ink) {
      expect(Math.abs(p.z)).toBeGreaterThan(drum + 0.002);
      expect(Math.abs(p.z)).toBeLessThan(drum + 0.03);
      expect(out(p)).toBeLessThanOrEqual(step.radius);
      expect(p.y).toBeGreaterThan(0.04);
      expect(p.y).toBeLessThan(bounds(paintedIn(block, TRACK.white)).min.y);
    }
    expect(PODIUM_SIGN.size).toBeGreaterThanOrEqual(0.3);
  });

  it("costs fewer than 500 triangles", () => {
    expect(triangles(block)).toBeLessThan(500);
  });
});

describe("the jump ramp", () => {
  const ramp = buildRamp(RAMP);
  const all = corners(ramp);
  const { length, width } = RAMP;
  const deckAt = (p: THREE.Vector3) => bridgeDeckHeight(RAMP, p.z);

  it("is painted and lit", () => ready(ramp));

  it("has a yellow deck right across the strip that follows the slope Milo and the karts go up", () => {
    const deck = paintedIn(ramp, TRACK.ramp);
    const box = bounds(deck);
    expect(box.min.x).toBeCloseTo(-width / 2, 5);
    expect(box.max.x).toBeCloseTo(width / 2, 5);
    expect(box.min.z).toBeCloseTo(-length / 2, 5);
    expect(box.max.z).toBeCloseTo(length / 2, 5);
    for (const p of deck) expect(p.y).toBeCloseTo(deckAt(p), 5);
    // Nothing lies on the deck but its arrows, just proud of it.
    for (const [x, z] of [
      [0, 0],
      [1.5, -0.8],
      [-2.2, 0.9],
      [2.5, 1.1],
      [-0.4, -1.1],
    ]) {
      const over = topAt(ramp, x, z)! - bridgeDeckHeight(RAMP, z);
      expect(over).toBeGreaterThanOrEqual(-1e-5);
      expect(over).toBeLessThan(0.03);
    }
  });

  it("is solid underneath, with red sides that go down into the sand, and nothing on it higher than a low rail", () => {
    const sides = paintedIn(ramp, TRACK.red);
    expect(bounds(sides).min.y).toBeLessThan(RAMP.startHeight - 0.3);
    expect(bounds(sides).max.x).toBeCloseTo(width / 2, 5);
    expect(bounds(sides).min.x).toBeCloseTo(-width / 2, 5);
    for (const p of all) {
      expect(p.y - deckAt(p)).toBeLessThan(0.45);
      expect(Math.abs(p.x)).toBeLessThanOrEqual(width / 2 + 1e-5);
      expect(Math.abs(p.z)).toBeLessThanOrEqual(length / 2 + 1e-5);
    }
  });

  it("is marked with dark arrows that point up the slope", () => {
    const arrows = paintedIn(ramp, ADOBE.letter);
    expect(arrows.length).toBeGreaterThan(0);
    for (const p of arrows) {
      expect(p.y - deckAt(p)).toBeGreaterThan(0.003);
      expect(p.y - deckAt(p)).toBeLessThan(0.03);
    }
    const top = Math.max(...arrows.map((p) => p.z));
    const bottom = Math.min(...arrows.map((p) => p.z));
    expect(top).toBeLessThan(length / 2 - 0.1);
    expect(bottom).toBeGreaterThan(-length / 2 + 0.1);
    const tips = [...new Set(arrows.filter((p) => p.z > top - 1e-5).map((p) => p.x.toFixed(3)))].map(Number);
    expect(tips.length).toBeGreaterThanOrEqual(2);
    const tails = arrows.filter((p) => p.z < bottom + 1e-5);
    for (const tip of tips) {
      // Each arrowhead spreads out behind its point, to both sides of it.
      expect(tails.some((p) => p.x < tip - 0.3 && p.x > tip - 1.2)).toBe(true);
      expect(tails.some((p) => p.x > tip + 0.3 && p.x < tip + 1.2)).toBe(true);
      expect(tails.some((p) => Math.abs(p.x - tip) < 0.15)).toBe(false);
    }
  });

  it("ends in a lip striped red and white, from the sand up to the edge of the deck", () => {
    const lip = facesOf(ramp).filter((face) => face.corners.every((p) => p.z > length / 2 - 1e-5));
    expect(lip.length).toBeGreaterThan(0);
    for (const face of lip) expect(face.is(TRACK.red) || face.is(TRACK.white)).toBe(true);
    const acrossIt = [...lip].sort((a, b) => a.middle.x - b.middle.x);
    expect(runs(acrossIt.map((face) => face.is(TRACK.red)))).toBeGreaterThanOrEqual(5);
    const heights = lip.flatMap((face) => face.corners.map((p) => p.y));
    expect(Math.max(...heights)).toBeCloseTo(bridgeDeckHeight(RAMP, length / 2), 5);
    expect(Math.min(...heights)).toBeLessThan(RAMP.startHeight - 0.3);
  });

  it("lays its deck and its arrows to be seen from above, where Milo and the drivers look at them", () => {
    const flat = facesOf(ramp).filter((face) => face.is(TRACK.ramp) || face.is(ADOBE.letter));
    expect(flat.length).toBeGreaterThan(0);
    for (const face of flat) expect(face.looks.y).toBeGreaterThan(0.5);
  });

  it("is red at both ends of its lip, where the lip meets the red sides", () => {
    const lip = facesOf(ramp)
      .filter((face) => face.corners.every((p) => p.z > length / 2 - 1e-5))
      .sort((a, b) => a.middle.x - b.middle.x);
    expect(lip[0].is(TRACK.red)).toBe(true);
    expect(lip[lip.length - 1].is(TRACK.red)).toBe(true);
  });

  it("has a low rail along each side, to show where its edges are", () => {
    for (const side of [-1, 1]) {
      const rail = paintedIn(ramp, TRACK.metal).filter((p) => p.x * side > 0);
      expect(rail.length).toBeGreaterThan(0);
      for (const p of rail) expect(Math.abs(p.x)).toBeGreaterThan(width / 2 - 0.3);
      expect(bounds(rail).max.z - bounds(rail).min.z).toBeGreaterThan(length * 0.8);
      expect(Math.max(...rail.map((p) => p.y - deckAt(p)))).toBeGreaterThan(0.2);
    }
  });

  it("costs fewer than 300 triangles", () => {
    expect(triangles(ramp)).toBeLessThan(300);
  });
});

describe.each(TYRE_BOUNCERS.map((spec) => [spec.id, spec] as const))("the bouncy tyre %s", (_, spec) => {
  const model = buildTyreBouncer(spec);
  const all = corners(model);
  const rubber = paintedIn(model, TRACK.rubber, TRACK.rubberLight);
  const skin = paintedIn(model, TRACK.skin);
  const mark = paintedIn(model, TRACK.skinMark);

  it("is painted and lit", () => ready(model));

  it("is a fat old tyre lying in the sand, as wide as the round Milo bounces on", () => {
    expect(rubber.length + skin.length + mark.length).toBe(all.length);
    expect(reach(all)).toBeLessThanOrEqual(spec.capRadius);
    expect(reach(all)).toBeGreaterThan(spec.capRadius - 0.08);
    expect(bounds(rubber).min.y).toBeLessThan(-0.05);
    expect(bounds(rubber).max.y).toBeGreaterThanOrEqual(spec.capHeight - 0.02);
    expect(bounds(all).max.y).toBeLessThan(spec.capHeight + 0.1);
    // A ring: there is none of it over the hole.
    expect(Math.min(...rubber.map(out))).toBeGreaterThan(spec.capRadius * 0.4);
  });

  it("has a springy skin over its hole, just as high as the bounce, that meets the tyre all round", () => {
    for (const p of skin) expect(p.y).toBeCloseTo(spec.capHeight, 5);
    expect(reach(skin)).toBeGreaterThan(spec.capRadius * 0.55);
    for (let k = 0; k < 8; k++) {
      const angle = (k / 8) * Math.PI * 2 + 0.2;
      // Just inside the skin's edge it is the skin that is on top; just outside, the tyre, no lower.
      const edge = Math.min(...skin.map(out).filter((far) => far > reach(skin) - 1e-5));
      const inside = topAt(model, Math.cos(angle) * edge * 0.9, Math.sin(angle) * edge * 0.9)!;
      const outside = topAt(model, Math.cos(angle) * (edge + 0.04), Math.sin(angle) * (edge + 0.04))!;
      expect(inside).toBeCloseTo(spec.capHeight, 5);
      expect(outside).toBeGreaterThanOrEqual(spec.capHeight - 0.03);
    }
  });

  it("has a tread of pale blocks and dark by turns round the outside of the tyre, and none on the inside", () => {
    const tyre = facesOf(model).filter((face) => face.is(TRACK.rubber) || face.is(TRACK.rubberLight));
    const tube = (Math.min(...rubber.map(out)) + reach(rubber)) / 2;
    const pale = tyre.filter((face) => face.is(TRACK.rubberLight));
    expect(pale.length).toBeGreaterThan(0);
    for (const face of pale) expect(out(face.middle)).toBeGreaterThan(tube);
    const round = tyre.filter((face) => out(face.middle) > tube).sort((a, b) => Math.atan2(a.middle.z, a.middle.x) - Math.atan2(b.middle.z, b.middle.x));
    expect(runs(round.map((face) => face.is(TRACK.rubberLight)))).toBeGreaterThanOrEqual(12);
  });

  it("lays its skin and its star to be seen from above, where Milo lands on them", () => {
    const flat = facesOf(model).filter((face) => face.is(TRACK.skin) || face.is(TRACK.skinMark));
    expect(flat.length).toBeGreaterThan(0);
    for (const face of flat) expect(face.looks.y).toBeGreaterThan(0.99);
  });

  it("has a pale star in the middle of the skin", () => {
    expect(mark.length).toBeGreaterThan(0);
    for (const p of mark) {
      expect(p.y - spec.capHeight).toBeGreaterThan(0.002);
      expect(p.y - spec.capHeight).toBeLessThan(0.02);
    }
    expect(reach(mark)).toBeLessThan(reach(skin) - 0.1);
    expect(reach(mark)).toBeGreaterThan(spec.capRadius * 0.25);
    // Five points: five corners as far out as it reaches.
    const far = reach(mark);
    expect(new Set(mark.filter((p) => out(p) > far - 1e-5).map((p) => `${Math.round(p.x * 1000)},${Math.round(p.z * 1000)}`)).size).toBe(5);
  });

  it("costs fewer than 500 triangles", () => {
    expect(triangles(model)).toBeLessThan(500);
  });
});
