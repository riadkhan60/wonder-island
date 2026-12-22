import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { COMPASS, type CompassPoint } from "@/game/world/compass";
import { GARAGE_HOUSE, HOME, HOUSES, KIT_DEN, KIT_PLACES, MAILBOXES, POST, ROCK_ARCH } from "@/game/world/canyon/layout";
import { CIRCUIT } from "@/game/world/canyon/sites";
import { terrainHeight } from "@/game/world/canyon/terrain";
import { ahead, bounds, corners, facesOf, facings, frontAt, out, paintedIn, reach, reads, ready, rightOf, runs, standingAt, triangles, undersideAt, UP } from "@/test/models";
import { at, box, topAt } from "../../lib/geometry";
import { flatGlyph } from "../../minigames/glyphs";
import {
  buildCaravan,
  buildGarage,
  buildHouse,
  buildKitDen,
  buildMailbox,
  buildMesa,
  buildPostOffice,
  buildRockArch,
  buildVillage,
  CARAVAN_SIZE,
  COMPASS_LETTERS,
  GARAGE_SIGN,
  GARAGE_SIZE,
  HOUSE_SIGN,
  HOUSE_SIZE,
  MAILBOX_SIZE,
  POST_SIGN,
  POST_SIZE,
  turnedBy,
  VANE_SIGN,
} from "./landmarks";
import { ADOBE, CARAVAN, DEN, HOUSE_COLOURS, POST_PAINT, STRATA, TRACK, WORKSHOP } from "./palette";

describe("the way the points of the compass are written", () => {
  it("is as on a compass: N, NE, E, SE, S, SW, W and NW", () => {
    expect(COMPASS.map((point) => COMPASS_LETTERS[point])).toEqual(["N", "NE", "E", "SE", "S", "SW", "W", "NW"]);
  });

  it("tells the same writing from its mirror image and from writing on its head", () => {
    const ink = corners(flatGlyph("NE", 0.5, 0.06));
    const right = new THREE.Vector3(1, 0, 0);
    const up = new THREE.Vector3(0, 0, -1);
    const sign = { size: 0.5, weight: 0.06 };
    expect(reads(ink, right, up, "NE", sign)).toBe(true);
    expect(reads(ink, right.clone().negate(), up, "NE", sign)).toBe(false);
    expect(reads(ink, right, up.clone().negate(), "NE", sign)).toBe(false);
    expect(reads(ink, right, up, "NW", sign)).toBe(false);
    expect(reads(ink, right, up, "NE", { size: 0.6, weight: 0.06 })).toBe(false);
    expect(reads([], right, up, "NE", sign)).toBe(false);
  });
});

describe("turning a finished piece", () => {
  it("turns it just as a landmark is turned: a quarter turn takes what lies along +z round to +x", () => {
    for (const yaw of [Math.PI / 2, -Math.PI / 2, 0.7, Math.PI]) {
      const piece = at(box(0.2, 0.4, 0.6), { p: [0.3, 0.5, 2] });
      const expected = corners(piece).map(standingAt({ x: 0, y: 0, z: 0, yaw }));
      corners(turnedBy(piece, yaw)).forEach((p, i) => expect(p.distanceTo(expected[i]), `${yaw}`).toBeLessThan(1e-6));
    }
    const quarter = bounds(corners(turnedBy(at(box(0.2, 0.2, 0.2), { p: [0, 0, 1] }), Math.PI / 2))).getCenter(new THREE.Vector3());
    expect(quarter.distanceTo(new THREE.Vector3(1, 0, 0))).toBeLessThan(1e-6);
  });
});

describe.each(COMPASS.map((point) => [point] as const))("the house in the %s", (point: CompassPoint) => {
  const house = buildHouse(point);
  const colour = HOUSE_COLOURS[point];
  const { terrace, step, half, wall, eave, roof } = HOUSE_SIZE;
  const eaves = step + wall;

  it("stands on a low round terrace that fills the patch a kart is kept off", () => {
    ready(house);
    const stone = paintedIn(house, ADOBE.terrace);
    expect(stone.length).toBeGreaterThan(0);
    const house_ = HOUSES.find((spec) => spec.point === point)!;
    expect(reach(stone)).toBeLessThanOrEqual(house_.radius);
    expect(reach(stone)).toBeGreaterThan(house_.radius - 0.15);
    // Round: as far out in every direction.
    for (let k = 0; k < 8; k++) {
      const angle = (k / 8) * Math.PI * 2;
      const towards = stone.filter((p) => Math.abs(Math.atan2(Math.sin(Math.atan2(p.x, p.z) - angle), Math.cos(Math.atan2(p.x, p.z) - angle))) < 0.3);
      expect(reach(towards), `towards ${angle.toFixed(2)}`).toBeGreaterThan(terrace - 0.1);
    }
    // Low enough for Milo to step onto, and sunk into the sand so no gap shows on a slope.
    expect(Math.max(...stone.map((p) => p.y))).toBeCloseTo(step, 6);
    expect(step).toBeGreaterThan(0.05);
    expect(step).toBeLessThanOrEqual(0.2);
    expect(Math.min(...stone.map((p) => p.y))).toBeLessThan(-0.3);
    expect(terrace).toBeCloseTo(reach(stone), 6);
  });

  it("has four square walls of cream adobe on the terrace, their foot dusted with sand", () => {
    const walls = paintedIn(house, ADOBE.wall);
    expect(walls.length).toBeGreaterThan(0);
    for (const p of walls) {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(half + 1e-6);
      expect(Math.abs(p.z)).toBeLessThanOrEqual(half + 1e-6);
    }
    for (const side of [-1, 1]) {
      expect(walls.some((p) => Math.abs(p.x - side * half) < 1e-6 && p.y > eaves - 0.01)).toBe(true);
      expect(walls.some((p) => Math.abs(p.z - side * half) < 1e-6 && p.y > eaves - 0.01)).toBe(true);
    }
    // The corners of the walls stay on the terrace.
    expect(half * Math.SQRT2).toBeLessThan(terrace);
    expect(wall).toBeGreaterThan(2);
    const foot = paintedIn(house, ADOBE.base);
    expect(foot.length).toBeGreaterThan(0);
    expect(Math.max(...foot.map((p) => p.y))).toBeLessThan(step + 0.5);
    expect(Math.max(...foot.map((p) => Math.abs(p.x)))).toBeGreaterThan(half);
  });

  it("wears a pointed roof in its own colour, out over the walls, and no other house's colour anywhere", () => {
    const tiles = paintedIn(house, colour).filter((p) => p.y > eaves - 0.01);
    const top = tiles.reduce((high, p) => (p.y > high.y ? p : high));
    expect(top.y).toBeCloseTo(eaves + roof, 6);
    expect(out(top)).toBeLessThan(1e-6);
    expect(Math.max(...tiles.map((p) => Math.abs(p.x)))).toBeCloseTo(half + eave, 6);
    expect(Math.max(...tiles.map((p) => Math.abs(p.z)))).toBeCloseTo(half + eave, 6);
    expect(eave).toBeGreaterThan(0.2);
    // Steep enough to show its colour from the road, and to read the letters on it.
    const pitch = Math.atan2(roof, half + eave);
    expect(pitch).toBeGreaterThan(0.5);
    expect(pitch).toBeLessThan(0.8);
    for (const other of COMPASS) if (other !== point) expect(paintedIn(house, HOUSE_COLOURS[other]), other).toHaveLength(0);
  });

  it("has its door in the middle of the front, in its own colour, tall enough for Milo", () => {
    const door = paintedIn(house, colour).filter((p) => p.y < eaves - 0.3 && Math.abs(p.x) < 0.5 && p.z > 0);
    expect(door.length).toBeGreaterThan(4);
    const box = bounds(door);
    expect(box.min.z).toBeGreaterThanOrEqual(half - 0.05);
    expect(Math.abs(box.min.x + box.max.x)).toBeLessThan(1e-6);
    expect(box.max.x - box.min.x).toBeGreaterThan(0.7);
    expect(box.max.y - box.min.y).toBeGreaterThan(1.3);
    expect(box.min.y).toBeCloseTo(step, 2);
    // No door in any other wall.
    const elsewhere = paintedIn(house, colour).filter((p) => p.y < step + 0.6 && p.z < half - 0.05);
    expect(elsewhere).toHaveLength(0);
  });

  it("has a window with shutters in its own colour either side of the door, and one in every other wall", () => {
    const shutters = paintedIn(house, colour).filter((p) => p.y < eaves - 0.3 && p.y > step + 0.6 && !(Math.abs(p.x) < 0.5 && p.z > 0));
    const panes = paintedIn(house, ADOBE.glass);
    expect(panes.length).toBeGreaterThan(0);
    const sides: [string, (p: THREE.Vector3) => boolean][] = [
      ["front left", (p) => p.z > half - 0.05 && p.x < -0.5],
      ["front right", (p) => p.z > half - 0.05 && p.x > 0.5],
      ["back", (p) => p.z < -half + 0.05],
      ["left", (p) => p.x < -half + 0.05],
      ["right", (p) => p.x > half - 0.05],
    ];
    for (const [name, on] of sides) {
      expect(shutters.filter(on).length, `shutters ${name}`).toBeGreaterThan(0);
      expect(panes.filter(on).length, `pane ${name}`).toBeGreaterThan(0);
    }
    // Every pane and shutter is on the outside of a wall, never inside the house.
    for (const p of [...panes, ...shutters]) expect(Math.max(Math.abs(p.x), Math.abs(p.z))).toBeGreaterThan(half - 0.05);
  });

  it("hangs a shutter either side of every window, close by it", () => {
    const shutters = paintedIn(house, colour).filter((p) => p.y < eaves - 0.3 && p.y > step + 0.6 && !(Math.abs(p.x) < 0.5 && p.z > 0));
    const panes = paintedIn(house, ADOBE.glass);
    let windows = 0;
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      // Each wall seen square on, as if it were the front.
      const onWall = (points: THREE.Vector3[]) => points.map((p) => p.clone().applyAxisAngle(UP, -yaw)).filter((p) => p.z > half - 0.05);
      const glass = onWall(panes).sort((a, b) => a.x - b.x);
      const hung = onWall(shutters);
      // The corners of one window's pane lie together; a gap wider than a pane starts the next.
      const groups: THREE.Vector3[][] = [];
      for (const p of glass) {
        if (groups.length === 0 || p.x - groups[groups.length - 1][groups[groups.length - 1].length - 1].x > 1) groups.push([]);
        groups[groups.length - 1].push(p);
      }
      for (const group of groups) {
        windows++;
        const left = Math.min(...group.map((p) => p.x));
        const right = Math.max(...group.map((p) => p.x));
        expect(hung.some((p) => p.x < left - 0.05 && p.x > left - 0.5), `left of the window at ${yaw}`).toBe(true);
        expect(hung.some((p) => p.x > right + 0.05 && p.x < right + 0.5), `right of the window at ${yaw}`).toBe(true);
      }
    }
    expect(windows).toBe(5);
  });

  it("writes its point of the compass on all four sides of its roof, in dark letters on pale plaques, the right way up and the right way round", () => {
    const ink = paintedIn(house, ADOBE.letter);
    const plaques = paintedIn(house, ADOBE.plaque).filter((p) => p.y > eaves);
    const pitch = Math.atan2(roof, half + eave);
    for (let k = 0; k < 4; k++) {
      const facing = ahead((k * Math.PI) / 2);
      const right = rightOf(facing);
      const upSlope = new THREE.Vector3(0, Math.sin(pitch), 0).addScaledVector(facing, -Math.cos(pitch));
      const normal = new THREE.Vector3(0, Math.cos(pitch), 0).addScaledVector(facing, Math.sin(pitch));
      const eavePoint = facing.clone().multiplyScalar(half + eave).setY(eaves);
      // The side of the roof that looks this way: further out this way than to either side.
      const onSide = (p: THREE.Vector3) => p.dot(facing) > Math.abs(p.dot(right)) + 0.05;
      const letters = ink.filter(onSide);
      expect(reads(letters, right, upSlope, COMPASS_LETTERS[point], HOUSE_SIGN), `side ${k}`).toBe(true);
      // Tall enough to read from a kart on the road.
      expect(HOUSE_SIGN.size).toBeGreaterThanOrEqual(0.5);
      const plaque = plaques.filter(onSide);
      expect(plaque.length, `plaque ${k}`).toBeGreaterThan(0);
      const across = plaque.map((p) => p.dot(right));
      const along = plaque.map((p) => p.dot(upSlope));
      for (const p of letters) {
        // On the plaque, with room all round, and just proud of it: neither sunk into it nor floating off it.
        expect(p.dot(right)).toBeGreaterThan(Math.min(...across) + 0.05);
        expect(p.dot(right)).toBeLessThan(Math.max(...across) - 0.05);
        expect(p.dot(upSlope)).toBeGreaterThan(Math.min(...along) + 0.03);
        expect(p.dot(upSlope)).toBeLessThan(Math.max(...along) - 0.03);
        const proud = p.clone().sub(eavePoint).dot(normal);
        expect(proud).toBeGreaterThan(Math.max(...plaque.map((q) => q.clone().sub(eavePoint).dot(normal))) + 0.002);
        expect(proud).toBeLessThan(0.09);
      }
      // The plaque lies on the roof, inside the edges of its side.
      for (const q of plaque) {
        const proud = q.clone().sub(eavePoint).dot(normal);
        expect(proud).toBeGreaterThan(-0.02);
        expect(proud).toBeLessThan(0.07);
        const up = q.clone().sub(eavePoint).dot(upSlope);
        const slope = Math.hypot(roof, half + eave);
        expect(Math.abs(q.dot(right))).toBeLessThan((half + eave) * (1 - up / slope) - 0.08);
      }
    }
    expect(ink.filter((p) => p.y < eaves)).toHaveLength(0);
  });

  it("costs little to draw", () => {
    expect(triangles(house)).toBeLessThan(1400);
  });
});

describe("the mailboxes", () => {
  it("stand a box in the house's colour on a wooden post, as high as Milo's shoulder, on the little patch they keep", () => {
    for (const box of MAILBOXES) {
      const colour = HOUSE_COLOURS[box.point];
      const model = buildMailbox(colour);
      ready(model);
      expect(reach(corners(model)), box.point).toBeLessThanOrEqual(box.radius);
      const painted = paintedIn(model, colour);
      expect(painted.length).toBeGreaterThan(0);
      expect(Math.min(...painted.map((p) => p.y))).toBeGreaterThan(0.8);
      const top = Math.max(...corners(model).map((p) => p.y));
      expect(top).toBeCloseTo(MAILBOX_SIZE.height, 6);
      expect(top).toBeGreaterThan(1.1);
      expect(top).toBeLessThan(1.5);
      const post = paintedIn(model, ADOBE.wood);
      expect(Math.min(...post.map((p) => p.y))).toBeLessThan(-0.2);
      expect(Math.max(...post.map(out))).toBeLessThan(0.12);
      // Its little door is at the front, where the parcel goes in, and a flag stands up on its side.
      const flap = paintedIn(model, ADOBE.plaque);
      expect(flap.length).toBeGreaterThan(0);
      for (const p of flap) expect(p.z).toBeGreaterThan(Math.max(...painted.map((q) => q.z)) - 0.02);
      const flag = paintedIn(model, TRACK.red);
      // The red house's own box is red all over: its flag is among it.
      if (box.point !== "north") expect(flag.length).toBeGreaterThan(0);
      expect(triangles(model)).toBeLessThan(200);
    }
  });
});

describe("the village as it stands on the island", () => {
  const village = buildVillage();

  it("is all eight houses and their mailboxes in one piece", () => {
    ready(village);
    const each = COMPASS.reduce((sum, point) => sum + triangles(buildHouse(point)) + triangles(buildMailbox(HOUSE_COLOURS[point])), 0);
    expect(triangles(village)).toBe(each);
    expect(triangles(village)).toBeLessThan(9500);
  });

  it("stands every house on its site, its door towards the post office", () => {
    const { step, wall, roof, half } = HOUSE_SIZE;
    for (const house of HOUSES) {
      const colour = HOUSE_COLOURS[house.point];
      const near = paintedIn(village, colour).filter((p) => Math.hypot(p.x - house.x, p.z - house.z) < house.radius + 0.6);
      const top = near.reduce((high, p) => (p.y > high.y ? p : high));
      expect(top.x, house.point).toBeCloseTo(house.x, 5);
      expect(top.z, house.point).toBeCloseTo(house.z, 5);
      expect(top.y, house.point).toBeCloseTo(house.y + step + wall + roof, 5);
      // Its door is on the side that looks at the post office.
      const towards = new THREE.Vector3(POST.x - house.x, 0, POST.z - house.z).normalize();
      const across = rightOf(towards);
      const door = near.filter((p) => p.y < house.y + step + wall - 0.3 && Math.abs((p.x - house.x) * across.x + (p.z - house.z) * across.z) < 0.5 && (p.x - house.x) * towards.x + (p.z - house.z) * towards.z > 0);
      expect(door.length, house.point).toBeGreaterThan(4);
      for (const p of door) expect((p.x - house.x) * towards.x + (p.z - house.z) * towards.z, house.point).toBeGreaterThan(half - 0.05);
      expect(Math.min(...door.map((p) => p.y)), house.point).toBeCloseTo(house.y + step, 2);
    }
  });

  it("stands every mailbox on its own spot in front of its house, its door away from the house", () => {
    for (const box of MAILBOXES) {
      const house = HOUSES.find((spec) => spec.point === box.point)!;
      const colour = HOUSE_COLOURS[box.point];
      const painted = paintedIn(village, colour).filter((p) => Math.hypot(p.x - box.x, p.z - box.z) < box.radius + 1e-6);
      expect(painted.length, box.point).toBeGreaterThan(0);
      expect(Math.max(...painted.map((p) => p.y)), box.point).toBeCloseTo(box.y + MAILBOX_SIZE.height, 5);
      const flap = paintedIn(village, ADOBE.plaque).filter((p) => Math.hypot(p.x - box.x, p.z - box.z) < box.radius && p.y < box.y + MAILBOX_SIZE.height + 0.01 && p.y > box.y + 0.8);
      expect(flap.length, box.point).toBeGreaterThan(0);
      const away = new THREE.Vector3(box.x - house.x, 0, box.z - house.z);
      const facing = ahead(house.yaw);
      for (const p of flap) expect((p.x - box.x) * facing.x + (p.z - box.z) * facing.z, box.point).toBeGreaterThan(0.1);
      expect(away.dot(facing)).toBeGreaterThan(house.radius);
    }
  });
});

describe("the post office", () => {
  const office = buildPostOffice();
  const { terrace, step, half, wall } = POST_SIZE;
  const top = step + wall;

  it("stands on its terrace in the middle of the island, bigger than any house, with a flat roof", () => {
    ready(office);
    const stone = paintedIn(office, ADOBE.terrace);
    expect(reach(stone)).toBeLessThanOrEqual(POST.radius);
    expect(reach(stone)).toBeGreaterThan(POST.radius - 0.15);
    expect(reach(stone)).toBeCloseTo(terrace, 6);
    expect(Math.max(...stone.map((p) => p.y))).toBeCloseTo(step, 6);
    expect(Math.min(...stone.map((p) => p.y))).toBeLessThan(-0.3);
    expect(half).toBeGreaterThan(HOUSE_SIZE.half + 0.2);
    expect(wall).toBeGreaterThan(HOUSE_SIZE.wall + 0.4);
    expect(half * Math.SQRT2).toBeLessThan(terrace);
    const walls = paintedIn(office, ADOBE.wall);
    // A parapet all round the top, a little proud of the walls, and nothing of adobe above it.
    expect(Math.max(...walls.map((p) => p.y))).toBeGreaterThan(top + 0.15);
    expect(Math.max(...walls.map((p) => p.y))).toBeLessThan(top + 0.5);
    expect(Math.max(...walls.map((p) => Math.abs(p.x)))).toBeGreaterThan(half + 0.03);
    expect(Math.max(...walls.map((p) => Math.abs(p.x)))).toBeLessThan(half + 0.2);
    // The ends of its roof beams poke out of the front wall, under the parapet.
    const beams = paintedIn(office, ADOBE.wood, ADOBE.woodDark).filter((p) => p.y > top - 0.8 && p.y < top && p.z > half);
    expect(beams.length).toBeGreaterThan(0);
    expect(new Set(beams.map((p) => Math.round(p.x * 2))).size).toBeGreaterThanOrEqual(4);
  });

  it("has a red double door in the middle of its front, under an awning striped red and white", () => {
    const door = paintedIn(office, POST_PAINT.sign).filter((p) => p.y < step + 2 && p.z > half - 0.05 && p.z < half + 0.2);
    expect(door.length).toBeGreaterThan(4);
    const box = bounds(door);
    expect(Math.abs(box.min.x + box.max.x)).toBeLessThan(1e-6);
    expect(box.max.x - box.min.x).toBeGreaterThan(1.1);
    expect(box.max.y - box.min.y).toBeGreaterThan(1.6);
    // The awning: stripes side by side, red and white by turns, sloping down and out over the door.
    const cloth = (hex: string) => paintedIn(office, hex).filter((p) => p.z > half + 0.01 && p.y > step + 1.8 && p.y < top - 0.3);
    const stripes = POST_PAINT.awning.flatMap((hex) => cloth(hex).map((p) => ({ x: p.x, hex })));
    expect(stripes.length).toBeGreaterThan(0);
    const order = [...stripes].sort((a, b) => a.x - b.x);
    const runs: string[] = [];
    for (const { hex } of order) if (runs[runs.length - 1] !== hex) runs.push(hex);
    // Corners shared by two stripes at the same x may come in either order: count the stripes by where they are.
    const widths = new Set(order.map(({ x }) => Math.round(x * 1000)));
    expect(widths.size).toBeGreaterThanOrEqual(6);
    expect(runs.length).toBeGreaterThanOrEqual(5);
    const all = POST_PAINT.awning.flatMap((hex) => cloth(hex));
    const awning = bounds(all);
    expect(awning.min.x).toBeLessThan(box.min.x - 0.2);
    expect(awning.max.x).toBeGreaterThan(box.max.x + 0.2);
    expect(awning.max.z).toBeGreaterThan(half + 0.7);
    // Lower at its outer edge than at the wall, and still over Milo's head.
    const outer = all.filter((p) => p.z > awning.max.z - 0.05);
    const inner = all.filter((p) => p.z < awning.min.z + 0.05);
    expect(Math.max(...outer.map((p) => p.y))).toBeLessThan(Math.min(...inner.map((p) => p.y)));
    expect(awning.min.y).toBeGreaterThan(step + 1.75);
    expect(awning.min.y).toBeGreaterThan(box.max.y - 0.05);
  });

  it("writes POST in pale letters on a red board on its roof, to read from the front and from behind", () => {
    const board = paintedIn(office, POST_PAINT.sign).filter((p) => p.y > top + 0.2);
    expect(board.length).toBeGreaterThan(0);
    const sign = bounds(board);
    const ink = paintedIn(office, POST_PAINT.lettering).filter((p) => p.y > top + 0.2);
    const front = ink.filter((p) => p.z > (sign.min.z + sign.max.z) / 2);
    const back = ink.filter((p) => p.z < (sign.min.z + sign.max.z) / 2);
    expect(reads(front, new THREE.Vector3(1, 0, 0), UP, "POST", POST_SIGN)).toBe(true);
    expect(reads(back, new THREE.Vector3(-1, 0, 0), UP, "POST", POST_SIGN)).toBe(true);
    for (const p of front) expect(p.z - sign.max.z).toBeGreaterThan(0.002);
    for (const p of back) expect(sign.min.z - p.z).toBeGreaterThan(0.002);
    for (const p of front) expect(p.z - sign.max.z).toBeLessThan(0.03);
    for (const p of back) expect(sign.min.z - p.z).toBeLessThan(0.03);
    for (const p of ink) {
      expect(p.x).toBeGreaterThan(sign.min.x + 0.08);
      expect(p.x).toBeLessThan(sign.max.x - 0.08);
      expect(p.y).toBeGreaterThan(sign.min.y + 0.05);
      expect(p.y).toBeLessThan(sign.max.y - 0.05);
    }
    expect(POST_SIGN.size).toBeGreaterThanOrEqual(0.5);
    // At the front edge of the roof, over the door.
    expect(sign.min.z).toBeGreaterThan(half - 0.4);
    expect(Math.abs(sign.min.x + sign.max.x)).toBeLessThan(1e-6);
  });

  it("points a vane to the four winds from the middle of its roof: N to the north, E to the east, S to the south and W to the west", () => {
    // The post office is not turned, so its own back is the island's north.
    expect(POST.yaw).toBe(0);
    const ink = paintedIn(office, ADOBE.letter);
    const winds: [string, (p: THREE.Vector3) => boolean][] = [
      ["N", (p) => p.z < -0.3 && Math.abs(p.x) < Math.abs(p.z)],
      ["S", (p) => p.z > 0.3 && Math.abs(p.x) < Math.abs(p.z)],
      ["E", (p) => p.x > 0.3 && Math.abs(p.z) < Math.abs(p.x)],
      ["W", (p) => p.x < -0.3 && Math.abs(p.z) < Math.abs(p.x)],
    ];
    const pole = paintedIn(office, POST_PAINT.vane);
    expect(pole.length).toBeGreaterThan(0);
    const poleTop = Math.max(...pole.map((p) => p.y));
    for (const [letter, where] of winds) {
      const mine = ink.filter(where);
      // From the south it reads the right way round.
      expect(reads(mine, new THREE.Vector3(1, 0, 0), UP, letter, VANE_SIGN), letter).toBe(true);
      // Each letter is drawn on both sides, so it shows from all round: every triangle of it has a twin that looks the other way.
      const looks = facings(mine);
      expect(looks.filter((z) => z > 0.99).length, letter).toBe(looks.length / 2);
      expect(looks.filter((z) => z < -0.99).length, letter).toBe(looks.length / 2);
      expect(Math.min(...mine.map((p) => p.y)), letter).toBeGreaterThan(top + 0.6);
      expect(Math.max(...mine.map((p) => p.y)), letter).toBeLessThan(poleTop);
      expect(Math.max(...mine.map(out)), letter).toBeLessThan(1.4);
    }
    expect(ink.filter((p) => !winds.some(([, where]) => where(p)))).toHaveLength(0);
    // The pole stands in the middle of the roof and carries a gold tip above everything.
    expect(Math.min(...pole.map((p) => p.y))).toBeLessThan(top + 0.4);
    const tip = paintedIn(office, POST_PAINT.vaneTip);
    expect(Math.max(...tip.map((p) => p.y))).toBeCloseTo(Math.max(...corners(office).map((p) => p.y)), 6);
    expect(out(tip.reduce((high, p) => (p.y > high.y ? p : high)))).toBeLessThan(0.05);
  });

  it("costs no more to draw than a friend", () => {
    expect(triangles(office)).toBeLessThan(3200);
  });
});

describe("the garage", () => {
  const garage = buildGarage();
  const { apron, step, halfWidth, halfDepth, wall, door } = GARAGE_SIZE;

  it("stands on a round apron of concrete that fills its patch", () => {
    ready(garage);
    const floor = paintedIn(garage, WORKSHOP.wall).filter((p) => p.y <= step + 1e-6);
    expect(reach(floor)).toBeLessThanOrEqual(GARAGE_HOUSE.radius);
    expect(reach(floor)).toBeGreaterThan(GARAGE_HOUSE.radius - 0.15);
    expect(reach(floor)).toBeCloseTo(apron, 6);
    expect(Math.min(...floor.map((p) => p.y))).toBeLessThan(-0.3);
    expect(Math.hypot(halfWidth, halfDepth)).toBeLessThan(apron);
    // Everything about it stays on the apron.
    expect(reach(corners(garage).filter((p) => p.y < 2))).toBeLessThanOrEqual(apron + 1e-6);
  });

  it("opens a wide, dark doorway in its front, high enough for a kart with Milo in it, under a shutter rolled part of the way up", () => {
    const dark = paintedIn(garage, ADOBE.inside).filter((p) => p.z >= halfDepth - 1e-6 && Math.abs(p.x) <= door.halfWidth + 1e-6 && p.y <= step + door.height + 1e-6);
    const box = bounds(dark);
    expect(box.max.x - box.min.x).toBeCloseTo(door.halfWidth * 2, 6);
    expect(box.max.y - box.min.y).toBeGreaterThan(1.9);
    expect(box.min.y).toBeCloseTo(step, 6);
    expect(door.halfWidth * 2).toBeGreaterThan(2.8);
    expect(door.halfWidth).toBeLessThan(halfWidth - 0.3);
    const slats = paintedIn(garage, WORKSHOP.shutter);
    expect(slats.length).toBeGreaterThan(0);
    for (const p of slats) {
      expect(p.z).toBeGreaterThan(halfDepth);
      expect(p.y).toBeGreaterThan(step + 1.4);
      expect(p.y).toBeLessThanOrEqual(step + door.height + 0.02);
    }
    // Several slats, one above the other.
    expect(new Set(slats.map((p) => Math.round(p.y * 100))).size).toBeGreaterThanOrEqual(6);
  });

  it("is built of pale blocks under a tin roof that hangs out over the doorway", () => {
    const walls = paintedIn(garage, WORKSHOP.wall).filter((p) => p.y > step + 0.5);
    expect(Math.max(...walls.map((p) => p.y))).toBeCloseTo(step + wall, 6);
    expect(Math.max(...walls.map((p) => Math.abs(p.x)))).toBeCloseTo(halfWidth, 6);
    const tin = paintedIn(garage, WORKSHOP.roof);
    expect(tin.length).toBeGreaterThan(0);
    expect(Math.min(...tin.map((p) => p.y))).toBeGreaterThan(step + wall - 0.3);
    expect(Math.max(...tin.map((p) => p.z))).toBeGreaterThan(halfDepth + 0.3);
    expect(Math.max(...tin.map((p) => Math.abs(p.x)))).toBeGreaterThan(halfWidth + 0.1);
    // It slopes: higher at the front than at the back.
    const front = tin.filter((p) => p.z > halfDepth);
    const back = tin.filter((p) => p.z < -halfDepth);
    expect(Math.max(...front.map((p) => p.y))).toBeGreaterThan(Math.max(...back.map((p) => p.y)) + 0.15);
    expect(Math.max(...corners(garage).map((p) => p.y))).toBeLessThan(4.4);
  });

  it("says GARAGE in dark letters on a yellow sign over the doorway, and again on its back wall", () => {
    const ink = paintedIn(garage, ADOBE.letter);
    const board = paintedIn(garage, WORKSHOP.sign);
    const front = ink.filter((p) => p.z > 0);
    const back = ink.filter((p) => p.z < 0);
    expect(reads(front, new THREE.Vector3(1, 0, 0), UP, "GARAGE", GARAGE_SIGN)).toBe(true);
    expect(reads(back, new THREE.Vector3(-1, 0, 0), UP, "GARAGE", GARAGE_SIGN)).toBe(true);
    for (const [letters, side] of [
      [front, 1],
      [back, -1],
    ] as const) {
      const plate = bounds(board.filter((p) => p.z * side > 0));
      const face = side > 0 ? plate.max.z : plate.min.z;
      for (const p of letters) {
        expect((p.z - face) * side).toBeGreaterThan(0.002);
        expect((p.z - face) * side).toBeLessThan(0.03);
        expect(p.x).toBeGreaterThan(plate.min.x + 0.06);
        expect(p.x).toBeLessThan(plate.max.x - 0.06);
        expect(p.y).toBeGreaterThan(plate.min.y + 0.04);
        expect(p.y).toBeLessThan(plate.max.y - 0.04);
      }
      // Outside the wall it hangs on.
      expect(face * side).toBeGreaterThan(halfDepth);
    }
    // The front sign is over the doorway, clear of the shutter.
    const frontPlate = bounds(board.filter((p) => p.z > 0));
    expect(frontPlate.min.y).toBeGreaterThanOrEqual(step + door.height);
    expect(GARAGE_SIGN.size).toBeGreaterThanOrEqual(0.36);
  });

  it("keeps a red tool chest in the doorway, a turquoise oil drum by the door and an old tyre against the wall", () => {
    const chest = paintedIn(garage, WORKSHOP.chest);
    expect(chest.length).toBeGreaterThan(0);
    expect(bounds(chest).max.y).toBeLessThan(step + 1.2);
    expect(Math.max(...chest.map((p) => Math.abs(p.x)))).toBeLessThan(door.halfWidth);
    const drum = paintedIn(garage, WORKSHOP.drum);
    expect(drum.length).toBeGreaterThan(0);
    expect(Math.min(...drum.map((p) => p.z))).toBeGreaterThan(halfDepth);
    const tyre = paintedIn(garage, TRACK.rubber);
    expect(tyre.length).toBeGreaterThan(0);
    expect(Math.min(...tyre.map((p) => p.z))).toBeGreaterThan(halfDepth - 0.02);
    // The middle of the doorway is clear, for the look of a kart about to come out.
    for (const p of [...chest, ...drum, ...tyre]) expect(Math.abs(p.x)).toBeGreaterThan(0.6);
  });

  it("costs no more to draw than a friend", () => {
    expect(triangles(garage)).toBeLessThan(2600);
  });
});

describe("Milo's caravan", () => {
  const caravan = buildCaravan();
  const { halfLength, halfWidth, floor, top } = CARAVAN_SIZE;

  it("fits on its patch of ground, on two wheels, its floor clear of the sand", () => {
    ready(caravan);
    expect(reach(corners(caravan))).toBeLessThan(HOME.radius);
    const body = paintedIn(caravan, CARAVAN.body);
    const box = bounds(body);
    expect(box.max.x).toBeCloseTo(halfLength, 6);
    expect(box.min.x).toBeCloseTo(-halfLength, 6);
    expect(box.max.z).toBeCloseTo(halfWidth, 6);
    expect(box.min.y).toBeCloseTo(floor, 6);
    expect(box.max.y).toBeCloseTo(top, 6);
    expect(floor).toBeGreaterThan(0.4);
    // Longer than it is wide, and tall enough to stand up in.
    expect(halfLength).toBeGreaterThan(halfWidth * 1.6);
    expect(top - floor).toBeGreaterThan(1.6);
    const wheels = paintedIn(caravan, TRACK.rubber);
    expect(wheels.length).toBeGreaterThan(0);
    expect(Math.min(...wheels.map((p) => p.y))).toBeLessThan(0.02);
    expect(Math.min(...wheels.map((p) => p.y))).toBeGreaterThan(-0.12);
    // One wheel on each side, standing on the sand, with a pale hub cap on the outside of each.
    for (const side of [-1, 1]) {
      const wheel = wheels.filter((p) => p.z * side > halfWidth - 0.3 && Math.abs(p.x) < 1);
      expect(wheel.length, `wheel ${side}`).toBeGreaterThan(0);
      expect(Math.min(...wheel.map((p) => p.y)), `wheel ${side}`).toBeCloseTo(0, 5);
      expect(Math.max(...wheel.map((p) => p.y)), `wheel ${side}`).toBeGreaterThan(0.6);
      const hub = paintedIn(caravan, CARAVAN.hub).filter((p) => p.z * side > 0);
      expect(hub.length, `hub ${side}`).toBeGreaterThan(0);
      expect(Math.max(...hub.map((p) => p.z * side))).toBeGreaterThan(Math.max(...wheel.map((p) => p.z * side)));
    }
    // Nothing of it is dug far into the ground, and something holds up each end.
    expect(Math.min(...corners(caravan).map((p) => p.y))).toBeGreaterThan(-0.35);
    const metal = paintedIn(caravan, TRACK.metal, TRACK.metalDark);
    expect(metal.some((p) => p.x > halfLength + 0.3 && p.y < floor)).toBe(true);
    expect(metal.some((p) => p.x < -halfLength + 0.6 && p.y < 0.05)).toBe(true);
  });

  it("has a red door and a window in the side towards where Milo starts, under an awning striped in turquoise and white on two poles", () => {
    const door = paintedIn(caravan, CARAVAN.door);
    expect(door.length).toBeGreaterThan(4);
    const box = bounds(door);
    expect(box.min.z).toBeGreaterThan(halfWidth - 0.02);
    expect(box.max.y - box.min.y).toBeGreaterThan(1.2);
    expect(box.min.y).toBeGreaterThanOrEqual(floor - 1e-6);
    const panes = paintedIn(caravan, ADOBE.glass);
    expect(panes.filter((p) => p.z > halfWidth - 0.02 && (p.x > box.max.x + 0.1 || p.x < box.min.x - 0.1)).length).toBeGreaterThan(0);
    // A window in each end and in the back too.
    expect(panes.filter((p) => p.x > halfLength - 0.02).length).toBeGreaterThan(0);
    expect(panes.filter((p) => p.x < -halfLength + 0.02).length).toBeGreaterThan(0);
    expect(panes.filter((p) => p.z < -halfWidth + 0.02).length).toBeGreaterThan(0);
    // A step up to the door.
    const stepUp = paintedIn(caravan, ADOBE.wood).filter((p) => p.z > halfWidth && p.y < floor);
    expect(stepUp.length).toBeGreaterThan(0);
    const cloth = [...paintedIn(caravan, CARAVAN.stripe), ...paintedIn(caravan, ADOBE.plaque)].filter((p) => p.z > halfWidth + 0.05 && p.y > 1.7);
    expect(cloth.length).toBeGreaterThan(0);
    const awning = bounds(cloth);
    expect(awning.max.z).toBeGreaterThan(halfWidth + 0.8);
    expect(awning.min.x).toBeLessThan(box.min.x);
    expect(awning.max.x).toBeGreaterThan(box.max.x);
    expect(awning.min.y).toBeGreaterThan(1.75);
    expect(new Set(paintedIn(caravan, CARAVAN.stripe).filter((p) => p.z > halfWidth + 0.05 && p.y > 1.7).map((p) => Math.round(p.x * 100))).size).toBeGreaterThanOrEqual(4);
    const poles = paintedIn(caravan, ADOBE.wood).filter((p) => p.z > awning.max.z - 0.2);
    expect(poles.length).toBeGreaterThan(0);
    expect(Math.min(...poles.map((p) => p.y))).toBeLessThan(0.02);
    expect(poles.some((p) => p.x < awning.min.x + 0.25)).toBe(true);
    expect(poles.some((p) => p.x > awning.max.x - 0.25)).toBe(true);
  });

  it("stripes its awning turquoise and white by turns", () => {
    const cloth = facesOf(caravan)
      .filter((face) => (face.is(CARAVAN.stripe) || face.is(ADOBE.plaque)) && face.middle.z > halfWidth + 0.05 && face.middle.y > 1.7 && face.looks.y > 0.9)
      .sort((a, b) => a.middle.x - b.middle.x);
    expect(runs(cloth.map((face) => face.is(CARAVAN.stripe)))).toBeGreaterThanOrEqual(6);
  });

  it("wears a turquoise stripe along both sides and across both ends", () => {
    const stripe = paintedIn(caravan, CARAVAN.stripe).filter((p) => p.y < 1.7);
    expect(stripe.length).toBeGreaterThan(0);
    expect(Math.max(...stripe.map((p) => p.y)) - Math.min(...stripe.map((p) => p.y))).toBeLessThan(0.4);
    expect(Math.min(...stripe.map((p) => p.y))).toBeGreaterThan(floor + 0.2);
    expect(stripe.some((p) => p.z > halfWidth)).toBe(true);
    expect(stripe.some((p) => p.z < -halfWidth)).toBe(true);
    expect(stripe.some((p) => p.x > halfLength)).toBe(true);
    expect(stripe.some((p) => p.x < -halfLength)).toBe(true);
    // Never across the door.
    const door = bounds(paintedIn(caravan, CARAVAN.door));
    for (const p of stripe) if (p.z > halfWidth) expect(p.x < door.min.x - 0.02 || p.x > door.max.x + 0.02).toBe(true);
  });

  it("costs no more to draw than a friend", () => {
    expect(triangles(caravan)).toBeLessThan(2400);
  });
});

/** Whether every face of a model is flat, like cut rock: lit the same at all three of its corners, squarely to the face. */
function flatFaced(geometry: THREE.BufferGeometry): boolean {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const normals = flat.attributes.normal;
  return facesOf(flat).every((face, i) => {
    for (let k = 0; k < 3; k++) {
      const normal = new THREE.Vector3().fromBufferAttribute(normals, i * 3 + k);
      if (normal.distanceTo(face.looks) > 1e-3) return false;
    }
    return true;
  });
}

const ROCK_LAYERS = [STRATA.rock, STRATA.rockDark, STRATA.pale];
/** Which of the canyon's three rocks a face is of. */
const rockOf = (face: { is: (hex: string) => boolean }) => ROCK_LAYERS.findIndex((hex) => face.is(hex));

describe("the rock arch over the road", () => {
  const arch = buildRockArch();
  const all = corners(arch);
  // In the arch's own frame the road runs along z under its middle; its feet stand out to either side along x.
  const feet = ROCK_ARCH.feet.map((foot) => {
    const local = new THREE.Vector3(foot.x - ROCK_ARCH.x, 0, foot.z - ROCK_ARCH.z).applyAxisAngle(UP, -ROCK_ARCH.yaw);
    return { x: local.x, z: local.z, ground: foot.y - ROCK_ARCH.y, radius: foot.radius };
  });
  const fromFoot = (p: THREE.Vector3) => Math.min(...feet.map((foot) => Math.hypot(p.x - foot.x, p.z - foot.z)));

  it("is painted and lit", () => ready(arch));

  it("has a foot out to each side of the road, and none of it along the road", () => {
    expect(feet).toHaveLength(2);
    for (const foot of feet) expect(Math.abs(foot.z)).toBeLessThan(1e-6);
    expect(feet[0].x * feet[1].x).toBeLessThan(0);
    expect(Math.min(...feet.map((foot) => Math.abs(foot.x))) - feet[0].radius).toBeGreaterThan(CIRCUIT.halfWidth + CIRCUIT.verge);
  });

  it("keeps to the two rounds that stop a kart, as high as a kart and its driver reach", () => {
    const low = all.filter((p) => p.y < Math.max(...feet.map((foot) => foot.ground)) + 2);
    expect(low.length).toBeGreaterThan(0);
    for (const p of low) expect(fromFoot(p)).toBeLessThanOrEqual(feet[0].radius);
    // And is nearly as wide as them at the sand, so a kart stops against rock, not air.
    for (const foot of feet) {
      const mine = all.filter((p) => Math.hypot(p.x - foot.x, p.z - foot.z) < foot.radius && Math.abs(p.y - foot.ground) < 0.8);
      expect(Math.max(...mine.map((p) => Math.hypot(p.x - foot.x, p.z - foot.z)))).toBeGreaterThan(foot.radius - 0.3);
    }
  });

  it("goes into the ground under both feet, though they stand at different heights", () => {
    for (const foot of feet) {
      const mine = all.filter((p) => Math.hypot(p.x - foot.x, p.z - foot.z) < foot.radius + 0.01);
      expect(Math.min(...mine.map((p) => p.y))).toBeLessThan(foot.ground - 0.5);
    }
  });

  it("stands with both feet in the ground all the way round, where the island has it", () => {
    const stand = standingAt(ROCK_ARCH);
    feet.forEach((foot, i) => {
      const mine = all.filter((p) => Math.hypot(p.x - foot.x, p.z - foot.z) < foot.radius + 0.01);
      const lowest = Math.min(...mine.map((p) => p.y));
      const rim = mine.filter((p) => p.y < lowest + 1e-3).map(stand);
      expect(rim.length).toBeGreaterThanOrEqual(6);
      for (const p of rim) {
        expect(p.y).toBeLessThan(terrainHeight(p.x, p.z));
        // And it is the foot the island has there.
        expect(Math.hypot(p.x - ROCK_ARCH.feet[i].x, p.z - ROCK_ARCH.feet[i].z)).toBeLessThanOrEqual(ROCK_ARCH.feet[i].radius);
      }
    });
  });

  it("leaves the road clear: the height it promises over the tarmac, and room for a kart on the verges", () => {
    const edge = CIRCUIT.halfWidth + CIRCUIT.verge;
    for (const z of [-0.6, 0, 0.6]) {
      for (let x = -CIRCUIT.halfWidth; x <= CIRCUIT.halfWidth; x += 0.5) {
        const under = undersideAt(arch, x, z);
        expect(under, `over ${x}, ${z}`).not.toBeNull();
        expect(under!, `over ${x}, ${z}`).toBeGreaterThanOrEqual(Math.abs(x) < 1 ? ROCK_ARCH.height : ROCK_ARCH.height - 1.2);
      }
      for (const x of [-edge, edge]) expect(undersideAt(arch, x, z)!).toBeGreaterThan(3.5);
    }
    // Nothing of it is lower than that anywhere over the road.
    for (const p of all) {
      if (Math.abs(p.x) <= CIRCUIT.halfWidth) expect(p.y).toBeGreaterThanOrEqual(ROCK_ARCH.height - 1.2);
      if (Math.abs(p.x) <= 1) expect(p.y).toBeGreaterThanOrEqual(ROCK_ARCH.height);
    }
  });

  it("leans its legs in over the verges as they rise, to carry the span", () => {
    for (const foot of feet) {
      const side = Math.sign(foot.x);
      const leg = all.filter((p) => p.x * side > 0 && p.y < ROCK_ARCH.height);
      const middleBetween = (low: number, high: number) => {
        const band = leg.filter((p) => p.y >= low && p.y < high);
        expect(band.length).toBeGreaterThan(0);
        return band.reduce((sum, p) => sum + p.x * side, 0) / band.length;
      };
      expect(middleBetween(6.5, ROCK_ARCH.height)).toBeLessThan(middleBetween(-1, 2) - 1);
    }
  });

  it("rests its span on both legs: the flat underside of the span reaches out over the top of each", () => {
    const faces = facesOf(arch);
    const underside = faces.filter((face) => face.looks.y < -0.99).flatMap((face) => face.corners);
    expect(underside.length).toBeGreaterThan(0);
    for (const p of underside) expect(p.y).toBeGreaterThan(ROCK_ARCH.height);
    const tops = faces.filter((face) => face.looks.y > 0.99 && face.middle.y < ROCK_ARCH.height + 1);
    for (const foot of feet) {
      const side = Math.sign(foot.x);
      const top = tops.filter((face) => face.middle.x * side > 0).flatMap((face) => face.corners);
      expect(top.length).toBeGreaterThan(0);
      const middle = top.reduce((sum, p) => sum + p.x * side, 0) / top.length;
      expect(Math.max(...underside.map((p) => p.x * side))).toBeGreaterThan(middle + 1);
    }
  });

  it("has its one pale layer just under the span, where the legs lean in to meet it", () => {
    const pale = facesOf(arch).filter((face) => face.is(STRATA.pale));
    expect(pale.length).toBeGreaterThan(0);
    for (const face of pale) {
      expect(face.middle.y).toBeGreaterThan(ROCK_ARCH.height - 1);
      expect(face.middle.y).toBeLessThan(ROCK_ARCH.height);
    }
  });

  it("is a thick bridge of rock, no higher than a mesa", () => {
    const box = bounds(all);
    expect(box.max.y).toBeGreaterThan(ROCK_ARCH.height + 1.5);
    expect(box.max.y).toBeLessThan(ROCK_ARCH.height + 4);
    // Thick enough along the road to read as rock, from the road and from the side.
    expect(topAt(arch, 0, 0.7)).not.toBeNull();
    expect(topAt(arch, 0, -0.7)).not.toBeNull();
    expect(topAt(arch, 0, 0)! - undersideAt(arch, 0, 0)!).toBeGreaterThan(1.5);
  });

  it("is of the canyon's red rock in level layers, one of them pale, with flat faces", () => {
    const faces = facesOf(arch);
    for (const face of faces) expect(rockOf(face)).toBeGreaterThanOrEqual(0);
    expect(faces.some((face) => face.is(STRATA.pale))).toBe(true);
    // Level: the rock of a face depends on nothing but how high its middle is.
    const upwards = [...faces].sort((a, b) => a.middle.y - b.middle.y);
    const layers = runs(upwards.map(rockOf));
    expect(layers).toBeGreaterThanOrEqual(6);
    expect(layers).toBeLessThanOrEqual(14);
    expect(flatFaced(arch)).toBe(true);
  });

  it("keeps its own colours and does not sway", () => {
    const traits = arch.attributes.traits;
    for (let i = 0; i < traits.count; i++) expect([traits.getX(i), traits.getY(i)]).toEqual([0, 0]);
  });

  it("costs fewer than 700 triangles", () => {
    expect(triangles(arch)).toBeLessThan(700);
  });
});

describe("a mesa", () => {
  const mesa = buildMesa();
  const all = corners(mesa);
  const faces = facesOf(mesa);

  it("is painted and lit, keeps its own colours and does not sway", () => {
    ready(mesa);
    const traits = mesa.attributes.traits;
    for (let i = 0; i < traits.count; i++) expect([traits.getX(i), traits.getY(i)]).toEqual([0, 0]);
  });

  it("is one across and one high, to be made as wide and as tall as each mesa of the island", () => {
    expect(reach(all)).toBeLessThanOrEqual(1 + 1e-6);
    expect(reach(all)).toBeGreaterThan(0.97);
    expect(bounds(all).max.y).toBeCloseTo(1, 6);
    // It goes well down into the ground, for the shore falls away under it.
    expect(bounds(all).min.y).toBeLessThan(-0.25);
  });

  it("has a flat top wide enough to read as a table", () => {
    expect(topAt(mesa, 0, 0)).toBeCloseTo(1, 6);
    for (let k = 0; k < 8; k++) {
      const angle = (k / 8) * Math.PI * 2;
      expect(topAt(mesa, Math.cos(angle) * 0.5, Math.sin(angle) * 0.5)).toBeCloseTo(1, 6);
    }
  });

  it("stands on a skirt of fallen rock, with steep cliffs above it", () => {
    const foot = reach(all.filter((p) => Math.abs(p.y) < 0.02));
    const cliff = all.filter((p) => p.y > 0.3 && p.y < 0.95);
    expect(foot).toBeGreaterThan(reach(cliff) + 0.15);
    // Steep: from its foot to its brow a cliff leans no more than a tenth of the mesa's width.
    expect(reach(cliff) - Math.min(...cliff.map(out))).toBeLessThan(0.3);
    const walls = faces.filter((face) => face.middle.y > 0.3 && face.middle.y < 0.9 && Math.abs(face.looks.y) < 0.3);
    expect(walls.length).toBeGreaterThan(faces.length / 4);
  });

  it("is no smooth drum: its sides stand out and in", () => {
    const brow = all.filter((p) => Math.abs(p.y - 1) < 1e-6 && out(p) > 0.1).map(out);
    expect(Math.max(...brow) - Math.min(...brow)).toBeGreaterThan(0.06);
  });

  it("is banded in the canyon's own rock, level layer on layer, one of them pale, with flat faces", () => {
    for (const face of faces) expect(rockOf(face)).toBeGreaterThanOrEqual(0);
    const walls = faces.filter((face) => Math.abs(face.looks.y) < 0.5).sort((a, b) => a.middle.y - b.middle.y);
    const layers = runs(walls.map(rockOf));
    expect(layers).toBeGreaterThanOrEqual(5);
    expect(layers).toBeLessThanOrEqual(10);
    expect(walls.some((face) => face.is(STRATA.pale))).toBe(true);
    expect(flatFaced(mesa)).toBe(true);
  });

  it("is closed all round and on top, each face seen from outside", () => {
    for (const face of faces) {
      // A face looks away from the upright line through the middle, or up.
      const outwards = new THREE.Vector3(face.middle.x, 0, face.middle.z);
      expect(face.looks.dot(outwards) > -1e-6 || face.looks.y > 0.99).toBe(true);
    }
  });

  it("costs fewer than 400 triangles", () => {
    expect(triangles(mesa)).toBeLessThan(400);
  });
});

describe("the kits' den", () => {
  const den = buildKitDen();
  const all = corners(den);
  const ring = Math.hypot(KIT_PLACES[0].x - KIT_DEN.x, KIT_PLACES[0].z - KIT_DEN.z);
  const mound = paintedIn(den, DEN.mound);
  const burrow = paintedIn(den, DEN.burrow);

  it("is painted and lit", () => ready(den));

  it("is a low patch of pale sand, as wide as the round that stops a kart", () => {
    expect(reach(all)).toBeLessThanOrEqual(KIT_DEN.radius);
    expect(reach(all)).toBeGreaterThan(KIT_DEN.radius - 0.2);
    expect(reach(paintedIn(den, DEN.sand))).toBeCloseTo(reach(all), 6);
    expect(bounds(all).min.y).toBeLessThan(-0.05);
  });

  it("is low where the kits sit, whichever way it is turned, so none of them is buried", () => {
    for (const place of KIT_PLACES) expect(Math.hypot(place.x - KIT_DEN.x, place.z - KIT_DEN.z)).toBeCloseTo(ring, 6);
    for (let k = 0; k < 24; k++) {
      const angle = (k / 24) * Math.PI * 2;
      for (const far of [ring - 0.25, ring, ring + 0.25]) {
        const top = topAt(den, Math.cos(angle) * far, Math.sin(angle) * far);
        expect(top).not.toBeNull();
        expect(top!).toBeGreaterThan(0);
        expect(top!).toBeLessThan(0.12);
      }
    }
  });

  it("has a mound in the middle, clear of the kits, with a dark burrow in the side of it", () => {
    expect(topAt(den, 0, 0)!).toBeGreaterThan(0.4);
    expect(topAt(den, 0, 0)!).toBeLessThan(0.8);
    expect(reach(mound)).toBeLessThan(ring - 0.33);
    expect(burrow.length).toBeGreaterThan(0);
    const mouth = bounds(burrow);
    expect(mouth.min.z).toBeGreaterThan(0.2);
    expect(mouth.max.x).toBeLessThan(0.35);
    expect(mouth.min.x).toBeGreaterThan(-0.35);
    expect(mouth.min.y).toBeGreaterThan(0);
    expect(mouth.max.y).toBeLessThan(topAt(den, 0, 0)! - 0.1);
    // It shows: seen from in front, nothing hides the middle of the mouth.
    const middle = mouth.getCenter(new THREE.Vector3());
    expect(frontAt(den, middle.x, middle.y)).toBeCloseTo(mouth.max.z, 3);
    // And it is no plate hung in the air: the mound comes out round it, to its left, to its right and over it.
    const hood = mound.filter((p) => p.z > mouth.max.z - 0.08 && p.z <= mouth.max.z);
    expect(hood.some((p) => p.x < mouth.min.x)).toBe(true);
    expect(hood.some((p) => p.x > mouth.max.x)).toBe(true);
    expect(hood.some((p) => p.y > mouth.max.y)).toBe(true);
    expect(mouth.max.z).toBeLessThan(reach(mound) + 0.05);
  });

  it("lies where the kits' den is, its rim in the ground all the way round", () => {
    const ground = terrainHeight(KIT_DEN.x, KIT_DEN.z);
    // The rim is the outer edge of the patch of sand.
    const rim = all.filter((p) => out(p) > reach(all) - 1e-3);
    expect(rim.length).toBeGreaterThanOrEqual(12);
    for (const p of rim) expect(ground + p.y).toBeLessThan(terrainHeight(KIT_DEN.x + p.x, KIT_DEN.z + p.z) - 0.05);
  });

  it("costs fewer than 300 triangles", () => {
    expect(triangles(den)).toBeLessThan(300);
  });
});
