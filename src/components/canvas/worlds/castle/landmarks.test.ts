import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  ARCH,
  ARCHES,
  ARMOUR,
  AVENUE,
  AVENUE_REACH,
  BANNER_TOWER,
  BOOK_STACKS,
  BRIDGES,
  BUBBLE_POOL,
  BUBBLE_STOPS,
  COURSE_HURDLES,
  DEN,
  DRAGONETS,
  GEMS,
  GREAT_BRIDGE,
  HALL_TABLES,
  HAYSTACKS,
  HOME,
  HURDLES,
  LANDMARKS,
  MAZE_HEDGE,
  MAZE_HEDGES,
  MEADOW_FENCES,
  MEADOW_THINGS,
  NPCS,
  PUMPKINS,
  SHUTTERS,
  STABLES,
  STARS,
  STEPPING_STONES,
  STONE,
  TOWERS,
  WALLS,
  hurdlesInRound,
  supportHeight,
} from "@/game/world/castle/layout";
import { type CastleActivity, startCastle } from "@/game/logic/castleHub";
import type { LettersState } from "@/game/logic/moatLetters";
import { CASTLE, GATE, GATE_TOWERS, HALL_SITE, LIBRARY_SITE, NEST_SITE, NORTH_GATE, PATHS, POOL_SITE, POSTERN, STABLE_SITE, TALL } from "@/game/world/castle/sites";
import { terrainHeight } from "@/game/world/castle/terrain";
import { bridgeDeckHeight } from "@/game/world/props";
import { type Face, corners, facesOf, frontAt, out, paintedIn, ready, triangles } from "@/test/models";
import type { Solid } from "../../lib/solids";
import { SIZES, buildArmour, buildBannerTower, buildGatehouse, buildHall, buildKitchenGarden, buildLibrary, buildTower, buildWall, buildWell, signPost } from "./castleModels";
import { HURDLE_GROUPS, LANDMARK_PIECES, buildCourseHurdles, buildLandmarks, drawnWalls, hurdlesOut } from "./landmarks";
import { CLOTH, ROOF, STONE as MASONRY, TIMBER, WINDOW } from "./palette";
import { DIP, HOP_TIME, placeStone, stoneDip } from "./stones";
import {
  buildArch,
  buildBarrel,
  buildBookStack,
  buildDen,
  buildGardenArch,
  buildGreatBridge,
  buildHay,
  buildHaystack,
  buildHedge,
  buildHome,
  buildHoop,
  buildHurdle,
  buildNest,
  buildPool,
  buildShed,
  buildStables,
  buildStone,
  buildTopiary,
} from "./parkModels";
import { whole } from "./masonry";
import { castOnly, showAll } from "./shade";
import { writing } from "./signs";
import { buildSolids } from "./solids";

/** The corners of what the sun sees of a model, three for each triangle. */
function inTheSun(g: THREE.BufferGeometry): THREE.Vector3[] {
  castOnly.call(null as never, null as never, null as never, null as never, null as never, g, null as never, null as never);
  const all = corners(g);
  const { start, count } = g.drawRange;
  showAll.call(null as never, null as never, null as never, null as never, null as never, g, null as never, null as never);
  return Array.from({ length: Math.min(count, g.index!.count) }, (_, i) => all[g.index!.getX(start + i)]);
}

function bounds(g: THREE.BufferGeometry): THREE.Box3 {
  g.computeBoundingBox();
  return g.boundingBox!;
}

/** What it is, how it is built, how far it may reach from its middle where Milo could bump into it, how high it is, and the most it may cost. */
const MODELS: readonly [name: string, build: () => THREE.BufferGeometry, reach: number, high: number, cost: number][] = [
  ["first tower", () => buildTower(0), TOWERS[0].radius + 0.25, TALL.corners[0], 1300],
  ["second tower", () => buildTower(1), TOWERS[1].radius + 0.25, TALL.corners[1], 1300],
  ["third tower", () => buildTower(2), TOWERS[2].radius + 0.25, TALL.corners[2], 1300],
  ["Percy's tower", buildBannerTower, BANNER_TOWER.radius + 0.25, TALL.banner, 1100],
  ["gatehouse", buildGatehouse, GATE_TOWERS[1].x + GATE_TOWERS[1].radius + 0.25, TALL.gate, 2700],
  ["hall", buildHall, Math.hypot(HALL_SITE.halfX + 0.85, HALL_SITE.halfZ + 0.6), TALL.hall, 3700],
  ["library", buildLibrary, LIBRARY_SITE.radius + CASTLE.thick / 2 + 0.4, TALL.library, 7700],
  ["well", buildWell, 1.75, 3.6, 900],
  ["armour", buildArmour, 0.62, SIZES.armour, 1100],
  ["kitchen garden", buildKitchenGarden, 8, 2.4, 4450],
  ["stables", buildStables, STABLE_SITE.radius + 0.2, TALL.stables, 2400],
  ["den", buildDen, DEN.radius + 0.1, TALL.den, 3600],
  ["pool", buildPool, POOL_SITE.radius + 0.35, 1.2, 2500],
  ["nest", buildNest, NEST_SITE.radius + 0.1, 0.75, 1300],
  ["Milo's book", () => buildHome(), HOME.radius + 0.1, 4.4, 2000],
  ["shed", buildShed, MEADOW_THINGS.shed.radius + 0.1, 3.4, 900],
  ["barrel", buildBarrel, MEADOW_THINGS.barrel.radius + 0.1, 1.5, 1200],
  ["hay", buildHay, MEADOW_THINGS.hay.radius + 0.1, 1.5, 700],
  ["hoop", buildHoop, 1.6, 4.1, 760],
  ["clipped bush", () => buildTopiary(0), AVENUE_REACH + 0.05, 2.9, 560],
];

describe("the castle's buildings and the things in its park", () => {
  it.each(MODELS)("makes the %s painted, standing in the ground, no wider and no higher than its place, and not too costly", (_, build, reach, high, cost) => {
    const g = build();
    ready(g);
    for (const value of g.attributes.position.array) expect(Number.isFinite(value)).toBe(true);
    const points = corners(g);
    expect(bounds(g).min.y).toBeLessThanOrEqual(0.02);
    expect(bounds(g).min.y).toBeGreaterThan(-0.7);
    // Roofs may reach out over his head; what is lower than that keeps to the place the map gives it.
    expect(Math.max(...points.filter((p) => p.y < 1.9).map(out))).toBeLessThan(reach);
    expect(bounds(g).max.y).toBeLessThan(high + 0.12);
    expect(bounds(g).max.y).toBeGreaterThan(high * 0.8);
    expect(triangles(g)).toBeLessThan(cost);
  });

  it("makes every tower as tall as the map says, since the bubble and the title screen fly over them", () => {
    TOWERS.forEach((_, i) => expect(bounds(buildTower(i)).max.y).toBeCloseTo(TALL.corners[i], 0));
    expect(bounds(buildLibrary()).max.y).toBeCloseTo(TALL.library, 0);
    expect(bounds(buildDen()).max.y).toBeGreaterThan(TALL.den - 0.5);
  });

  it.each(MODELS)("lets nothing come through the glass of the %s, nor stand before its windows, but for their bars, sills and flowers", (_, build) => {
    const g = build();
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const colours = g.attributes.color as THREE.BufferAttribute;
    const own = [WINDOW.lit, WINDOW.frame, MASONRY.pale, TIMBER.dark, CLOTH.rose, CLOTH.gold, CLOTH.cream, ROOF.gold].map((hex) => new THREE.Color(hex));
    // A pane is a flat sheet of lit glass, of several triangles that lie in one plane; a lantern is a ball.
    const sheets = new Map<string, Face[]>();
    for (const face of facesOf(g).filter((f) => f.is(WINDOW.lit))) {
      const plane = [...face.looks.toArray(), face.looks.dot(face.middle)].map((n) => (Math.round(n * 50) || 0)).join();
      sheets.set(plane, [...(sheets.get(plane) ?? []), face]);
    }
    for (const pane of [...sheets.values()].filter((faces) => faces.length > 4)) {
      for (const { corners: at, middle, looks } of pane) {
        for (const spot of [middle, ...at.map((corner) => corner.clone().lerp(middle, 0.15))]) {
          const hit = new THREE.Raycaster(spot.clone().addScaledVector(looks, 1.1), looks.clone().negate()).intersectObject(mesh)[0];
          const seen = new THREE.Color().fromBufferAttribute(colours, hit.face!.a);
          expect(own.some((c) => Math.abs(c.r - seen.r) + Math.abs(c.g - seen.g) + Math.abs(c.b - seen.b) < 1e-3), `#${seen.getHexString()} at ${spot.toArray().map((n) => n.toFixed(2)).join(" ")}`).toBe(true);
        }
      }
    }
  });

  it("leaves the gate wide open, high enough for Milo on a pony", () => {
    // Nothing of the gatehouse is in the way between the towers, up to the height of a rider's ears.
    for (const p of corners(buildGatehouse())) if (p.y < 3.2 && p.y > 0.1) expect(Math.abs(p.x)).toBeGreaterThan(GATE.half - 0.12);
  });

  it("builds the low walls as high as what stops Milo, and none of them twice where the hall has its own", () => {
    expect(bounds(buildWall(8, 1)).max.y).toBeCloseTo(CASTLE.high, 1);
    const drawn = drawnWalls();
    const long = (w: { ax: number; az: number; bx: number; bz: number }) => Math.hypot(w.bx - w.ax, w.bz - w.az);
    const all = WALLS.reduce((sum, w) => sum + long(w), 0);
    expect(drawn.reduce((sum, w) => sum + long(w), 0)).toBeCloseTo(all - HALL_SITE.halfX * 2, 1);
    for (const w of drawn) {
      const behindHall = Math.abs(w.az - CASTLE.north) < 0.01 && Math.min(w.ax, w.bx) < HALL_SITE.x && Math.max(w.ax, w.bx) > HALL_SITE.x;
      expect(behindHall).toBe(false);
    }
  });

  it("leaves the whole floor of the hall and the library free but for the tables", () => {
    const inside = corners(buildHall()).filter((p) => p.y > 0.2 && p.y < 2.4 && Math.abs(p.x) < 6.4 && p.z > -HALL_SITE.halfZ + 0.75 && p.z < HALL_SITE.halfZ + 1);
    expect(inside).toHaveLength(0);
    expect(HALL_TABLES.every((t) => Math.abs(t.x - HALL_SITE.x) - t.halfX > 6.4)).toBe(true);
    const room = corners(buildLibrary()).filter((p) => p.y > 0.2 && p.y < 2.4 && out(p) < 3.4);
    expect(room).toHaveLength(0);
  });

  it("keeps all of it to a cost a phone can draw, and its shadows to less than a third of that", () => {
    const g = buildLandmarks();
    ready(g);
    expect(triangles(g)).toBeLessThan(66000);
    expect(inTheSun(g).length / 3).toBeLessThan(18500);
  });

  it("is drawn place by place, so that what is far away need not be drawn again for its shadow", () => {
    const pieces = Object.entries(LANDMARK_PIECES).map(([name, build]) => [name, build()] as const);
    for (const [name, g] of pieces) expect(g.boundingSphere!.radius, name).toBeLessThan(33);
    // Few enough pieces that drawing them one by one costs nothing to speak of.
    expect(pieces.length).toBeLessThan(10);
  });

  it("still casts the shadow of everything large", () => {
    for (const [name, build] of Object.entries(LANDMARK_PIECES)) {
      const g = build();
      const [seen, sun] = [new THREE.Box3().setFromPoints(corners(g)), new THREE.Box3().setFromPoints(inTheSun(g))];
      for (const side of ["min", "max"] as const) expect(seen[side].distanceTo(sun[side]), `${name} ${side}`).toBeLessThan(2);
    }
    // The tall round towers, the hall's roof, the arches over the course, a hoop and a suit of armour, each by itself.
    for (const g of [buildTower(0), buildGatehouse(), buildHall(), buildLibrary(), buildArch({ word: "canter" }), buildHoop(), buildArmour(), buildDen(), buildStables(), buildHome()]) {
      const [seen, sun] = [new THREE.Box3().setFromPoints(corners(g)), new THREE.Box3().setFromPoints(inTheSun(g))];
      expect(sun.max.y).toBeGreaterThan(seen.max.y * 0.86);
      expect(sun.max.x - sun.min.x).toBeGreaterThan((seen.max.x - seen.min.x) * 0.86);
    }
  });

  it("stands everything on the ground where the map has it", () => {
    const points = corners(buildLandmarks());
    for (const [x, z, r] of LANDMARKS.map((l) => [l.x, l.z, l.radius] as const)) {
      const near = points.filter((p) => Math.hypot(p.x - x, p.z - z) < r + 0.5);
      expect(near.length, `${x},${z}`).toBeGreaterThan(20);
      expect(Math.min(...near.map((p) => p.y - terrainHeight(p.x, p.z)))).toBeLessThan(0.02);
    }
    for (const p of points) expect(p.y - terrainHeight(p.x, p.z)).toBeGreaterThan(-1.4);
  });
});

describe("what is leapt and ridden through", () => {
  it.each(HURDLES.filter((h) => h.kind !== "brook").map((h) => [h.id, h] as const))("draws %s as high and as long as the leap over it", (_, h) => {
    const g = buildHurdle(h);
    ready(g);
    const middle = corners(g).filter((p) => Math.abs(p.x) < h.half - (h.kind === "fence" ? 0.6 : 0.1));
    const top = Math.max(...middle.map((p) => p.y));
    expect(top).toBeGreaterThan(h.high - 0.12);
    expect(top).toBeLessThan(h.high + 0.1);
    expect(Math.max(...middle.map((p) => Math.abs(p.z)))).toBeLessThan(h.deep / 2 + 0.12);
    expect(bounds(g).max.x).toBeGreaterThan(h.half - 0.1);
    expect(bounds(g).max.x).toBeLessThan(h.half + 0.75);
    expect(triangles(g)).toBeLessThan(1500);
  });

  it("puts a big sign on each fence of the meadow, high enough to be seen over a pony's ears", () => {
    for (const h of MEADOW_FENCES) {
      const signs = corners(buildHurdle(h)).filter((p) => p.y > h.high + 0.35);
      expect(signs.length).toBeGreaterThan(8);
      expect(Math.max(...signs.map((p) => p.y))).toBeGreaterThan(1.9);
    }
    const shapes = MEADOW_FENCES.map((h) => triangles(buildHurdle(h)));
    expect(new Set(shapes).size).toBe(3);
  });

  it("hangs every banner of the course clear of a leaping rider and under the bubble, with its word turned to the rider", () => {
    for (const arch of ARCHES) {
      const g = buildArch(arch);
      ready(g);
      const between = corners(g).filter((p) => Math.abs(p.x) < ARCH.half - 0.5);
      expect(Math.min(...between.map((p) => p.y))).toBeGreaterThan(4.25);
      expect(bounds(g).max.y).toBeLessThan(ARCH.high + 1.2);
      if (!arch.word) continue;
      // It is ridden through towards +z, so its rider reads it from -z.
      const ink = paintedIn(g, CLOTH.ink);
      expect(ink.filter((p) => p.z < 0).length).toBeGreaterThan(60);
      expect(ink.filter((p) => p.z > 0).length).toBeGreaterThan(60);
    }
  });

  it("leaves room for a rider under the arch of roses in the meadow", () => {
    const { archNorth, archSouth } = MEADOW_THINGS;
    const half = (archSouth.z - archNorth.z) / 2;
    const g = buildGardenArch(half);
    ready(g);
    for (const p of corners(g)) if (p.y < 3.6) expect(Math.abs(p.x)).toBeGreaterThan(half - 0.45 - Math.max(0, p.y - 2.2) * 0.6);
  });

  it("grows the hedges of the maze as thick and as high as what stops Milo", () => {
    const g = buildHedge(8, MAZE_HEDGE.thick, MAZE_HEDGE.high, 3);
    const box = bounds(g);
    expect(box.max.y).toBeCloseTo(MAZE_HEDGE.high, 1);
    expect(box.max.z).toBeLessThan(MAZE_HEDGE.thick / 2 + 0.12);
    expect(box.max.x).toBeCloseTo(4, 1);
    // Looked at from in front, behind, above and both ends, it is its near side that is seen.
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
    const seen = (from: THREE.Vector3, to: THREE.Vector3) => new THREE.Raycaster(from, to.clone().sub(from).normalize()).intersectObject(mesh)[0]?.point ?? new THREE.Vector3(99, 99, 99);
    expect(seen(new THREE.Vector3(0.3, 0.5, 5), new THREE.Vector3(0.3, 0.5, 0)).z).toBeGreaterThan(0.3);
    expect(seen(new THREE.Vector3(0.3, 0.5, -5), new THREE.Vector3(0.3, 0.5, 0)).z).toBeLessThan(-0.3);
    expect(seen(new THREE.Vector3(0.3, 5, 0.05), new THREE.Vector3(0.3, 0, 0.05)).y).toBeGreaterThan(0.95);
    expect(seen(new THREE.Vector3(9, 0.5, 0.05), new THREE.Vector3(0, 0.5, 0.05)).x).toBeCloseTo(4, 1);
    expect(seen(new THREE.Vector3(-9, 0.5, 0.05), new THREE.Vector3(0, 0.5, 0.05)).x).toBeCloseTo(-4, 1);
  });
});

describe("what holds Milo up", () => {
  it("is as high as it is drawn: every stack of books, stone and haystack", () => {
    for (const step of BOOK_STACKS) {
      const box = bounds(buildBookStack(step));
      expect(box.max.y).toBeCloseTo(step.height, 2);
      expect(Math.max(...corners(buildBookStack(step)).map(out))).toBeLessThan(step.radius + 0.3);
    }
    for (const step of STEPPING_STONES) {
      const g = buildStone(step);
      expect(bounds(g).max.y).toBeCloseTo(step.height, 1);
      const top = corners(g).filter((p) => p.y > step.height - 0.2);
      expect(Math.max(...top.map(out))).toBeLessThan(step.radius + 0.08);
      expect(Math.max(...top.map(out))).toBeGreaterThan(step.radius - 0.12);
    }
    for (const spec of HAYSTACKS) {
      const box = bounds(buildHaystack(spec));
      expect(box.max.y).toBeCloseTo(spec.capHeight, 1);
      expect(box.max.x).toBeLessThan(spec.capRadius + 0.12);
    }
  });

  it("carries the great bridge's paving at the height of its deck, with a wall on each side", () => {
    const g = buildGreatBridge(GREAT_BRIDGE);
    ready(g);
    const ray = new THREE.Raycaster();
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
    for (let s = -GREAT_BRIDGE.length / 2 + 0.3; s < GREAT_BRIDGE.length / 2; s += 0.9) {
      ray.set(new THREE.Vector3(0.4, 9, s), new THREE.Vector3(0, -1, 0));
      expect(ray.intersectObject(mesh)[0].point.y, `${s}`).toBeCloseTo(bridgeDeckHeight(GREAT_BRIDGE, s), 1);
    }
    const walls = corners(g).filter((p) => Math.abs(p.x) > GREAT_BRIDGE.width / 2 - 0.3 && p.y > bridgeDeckHeight(GREAT_BRIDGE, p.z) + 0.5);
    expect(walls.length).toBeGreaterThan(20);
    expect(triangles(g)).toBeLessThan(3000);
    expect(BRIDGES).toHaveLength(2);
  });
});

describe("the jumps of the mown course", () => {
  it("draws every hedge and birch jump once, where it stands, in the group of the race it first belongs to", () => {
    let drawn = 0;
    HURDLE_GROUPS.forEach((from) => {
      const g = buildCourseHurdles(from);
      ready(g);
      const mine = COURSE_HURDLES.filter((h) => h.from === from && h.kind !== "brook");
      drawn += mine.length;
      const points = corners(g);
      for (const h of mine) expect(points.some((p) => Math.hypot(p.x - h.x, p.z - h.z) < h.half + 0.6 && p.y > terrainHeight(h.x, h.z) + 0.4), h.id).toBe(true);
      for (const p of points) expect(Math.min(...mine.map((h) => Math.hypot(p.x - h.x, p.z - h.z)))).toBeLessThan(6.2);
    });
    expect(drawn).toBe(COURSE_HURDLES.filter((h) => h.kind !== "brook").length);
  });

  it("puts out in each race the jumps that race has, and all of them the rest of the time", () => {
    for (const round of [1, 2, 3]) {
      const out = hurdlesOut(startCastle("galloping", round, 5, 0));
      expect(HURDLE_GROUPS.slice(0, out).flatMap((from) => COURSE_HURDLES.filter((h) => h.from === from)).length).toBe(hurdlesInRound(round - 1).length);
    }
    expect(hurdlesOut(null)).toBe(HURDLE_GROUPS.length);
    expect(hurdlesOut(startCastle("reading", 1, 5, 0))).toBe(HURDLE_GROUPS.length);
  });
});

describe("the stones of the crossing", () => {
  const game = (state: Partial<LettersState>) => {
    const started = startCastle("spelling", 1, 5, 0) as Extract<CastleActivity, { id: "spelling" }>;
    return { ...started, state: { ...started.state, ...state } } as CastleActivity;
  };

  it("stand with their tops where the map has them", () => {
    const g = buildStone(STEPPING_STONES[0]);
    const object = new THREE.Object3D();
    STEPPING_STONES.forEach((step) => {
      placeStone(step, 0, object);
      object.updateMatrix();
      const top = Math.max(...corners(g.clone().applyMatrix4(object.matrix)).map((p) => p.y));
      expect(top).toBeCloseTo(step.y + step.height, 1);
      expect([object.position.x, object.position.z]).toEqual([step.x, step.z]);
    });
  });

  it("dip under the water and come up again when the letter was not the next one: that stone and no other", () => {
    const at = (seconds: number, index: number) => stoneDip(game({ played: 10 + seconds, dipped: { row: 1, column: 2, at: 10 } }), index);
    expect(at(0, 5)).toBe(0);
    expect(at(DIP.time / 2, 5)).toBeCloseTo(DIP.deep, 2);
    expect(at(DIP.time, 5)).toBe(0);
    expect(at(DIP.time + 5, 5)).toBe(0);
    for (const other of [0, 1, 2, 3, 4, 6, 7, 8]) expect(at(DIP.time / 2, other)).toBe(0);
    // Deep enough for the letter to go under, but not out of sight for good.
    expect(DIP.deep).toBeGreaterThan(STONE.top);
    expect(stoneDip(null, 5)).toBe(0);
    let last = 0;
    for (let s = 0; s <= DIP.time; s += 1 / 60) {
      expect(Math.abs(at(s, 5) - last)).toBeLessThan(0.04);
      last = at(s, 5);
    }
  });

  it("give a little under Milo as he lands on the right one", () => {
    const landed = (seconds: number, index: number) => stoneDip(game({ played: 20 + seconds, moved: 20, across: 1, way: [2], dipped: null }), index);
    expect(landed(HOP_TIME, 2)).toBe(0);
    expect(landed(HOP_TIME + 0.12, 2)).toBeGreaterThan(0.02);
    expect(landed(HOP_TIME + 0.12, 2)).toBeLessThan(0.09);
    expect(landed(HOP_TIME + 1, 2)).toBe(0);
    expect(landed(HOP_TIME + 0.12, 1)).toBe(0);
  });
});

/** True where a point on the map is inside a solid, with a little room round it. */
function hits(solid: Solid, x: number, z: number, room: number): boolean {
  const dx = x - solid.x;
  const dz = z - solid.z;
  if (solid.shape === "drum") return Math.hypot(dx, dz) < solid.radius + room;
  const across = dx * Math.cos(solid.yaw) - dz * Math.sin(solid.yaw);
  const forward = dx * Math.sin(solid.yaw) + dz * Math.cos(solid.yaw);
  return Math.hypot(Math.max(0, Math.abs(across) - solid.halfWide), Math.max(0, Math.abs(forward) - solid.halfDeep)) < room;
}

describe("what stops Milo in the castle", () => {
  const solids = buildSolids();
  const struck = (x: number, z: number, room: number) => solids.filter((s) => hits(s, x, z, room)).map((s) => s.of);

  it("puts nothing solid on a friend, a star, a gem, a dragonet or a job, with room for Milo beside each", () => {
    for (const thing of [...NPCS, ...STARS.filter((s) => s.y < supportHeight(s.x, s.z) + 2), ...GEMS, ...DRAGONETS]) expect(struck(thing.x, thing.z, 0.45), thing.id).toEqual([]);
    for (const spot of SHUTTERS) expect(struck(spot.x, spot.z, 0.2), spot.id).toEqual([]);
    for (const stop of BUBBLE_STOPS) expect(struck(stop.stand.x, stop.stand.z, 0.45), stop.id).toEqual([]);
  });

  it("stands every solid in the ground, with no gap under it", () => {
    for (const solid of solids) expect(solid.y - solid.half, solid.of).toBeLessThan(terrainHeight(solid.x, solid.z) - 0.05);
  });

  it("stops him at every building, wall and hedge, and at nothing he could not see", () => {
    for (const place of [...LANDMARKS.filter((l) => l !== BUBBLE_POOL), HOME, ...PUMPKINS, ...AVENUE, ...ARMOUR, ...Object.values(MEADOW_THINGS)]) expect(struck(place.x, place.z, 0.01).length, `${place.x},${place.z}`).toBeGreaterThan(0);
    // The pool has stones all round it, and may be waded in.
    for (let i = 0; i < 12; i++) expect(struck(BUBBLE_POOL.x + Math.sin(i / 2) * (BUBBLE_POOL.radius - 0.2), BUBBLE_POOL.z + Math.cos(i / 2) * (BUBBLE_POOL.radius - 0.2), 0.05).length).toBeGreaterThan(0);
    for (const run of [...WALLS, ...MAZE_HEDGES]) {
      for (const t of [0.02, 0.35, 0.65, 0.98]) expect(struck(run.ax + (run.bx - run.ax) * t, run.az + (run.bz - run.az) * t, 0.01).length).toBeGreaterThan(0);
    }
    for (const h of COURSE_HURDLES) if (h.kind !== "brook") expect(struck(h.x, h.z, 0.01).length).toBeGreaterThan(0);
  });

  it("lets him along every path, through every gate, into the hall and the library, and right round the maze's way in", () => {
    for (const path of PATHS) {
      for (let i = 0; i + 1 < path.length; i++) {
        const [a, b] = [path[i], path[i + 1]];
        const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.4);
        for (let k = 0; k <= steps; k++) {
          const [x, z] = [a.x + ((b.x - a.x) * k) / steps, a.z + ((b.z - a.z) * k) / steps];
          // The way round the well is a ring about it, not the path's middle line.
          if (Math.hypot(x, z + 7) < 3) continue;
          expect(struck(x, z, 0.4), `${x.toFixed(1)},${z.toFixed(1)}`).toEqual([]);
        }
      }
    }
    for (const [x, z] of [[0, 12.6], [NORTH_GATE.x, CASTLE.north], [CASTLE.west, POSTERN.z], [HALL_SITE.x, HALL_SITE.z], [HALL_SITE.x, HALL_SITE.z + 5], [LIBRARY_SITE.x, LIBRARY_SITE.z], [LIBRARY_SITE.x, LIBRARY_SITE.z + 6]]) expect(struck(x, z, 0.6), `${x},${z}`).toEqual([]);
  });

  it("goes right round the hall and the library, so that he comes in and out by the open south side and nowhere else", () => {
    /** How far he gets from a place in one direction before something stops him, up to so far. */
    const walk = (x: number, z: number, angle: number, far: number) => {
      for (let d = 0; d < far; d += 0.1) if (struck(x + Math.sin(angle) * d, z + Math.cos(angle) * d, 0.38).length > 0) return d;
      return far;
    };
    let shut = 0;
    for (let i = 0; i < 72; i++) {
      const angle = (i / 72) * Math.PI * 2;
      // South is nought: the library is open for a third of the way round, on that side.
      const south = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)));
      const inLibrary = walk(LIBRARY_SITE.x, LIBRARY_SITE.z, angle, LIBRARY_SITE.radius + 1);
      if (south > Math.PI / 2) expect(inLibrary, `library ${i}`).toBeLessThan(LIBRARY_SITE.radius);
      if (south < 0.5) expect(inLibrary, `library ${i}`).toBe(LIBRARY_SITE.radius + 1);
      if (inLibrary < LIBRARY_SITE.radius) shut++;
      if (south > Math.PI / 2) expect(walk(HALL_SITE.x, HALL_SITE.z + 1, angle, 14), `hall ${i}`).toBeLessThan(HALL_SITE.halfX + 1);
    }
    expect(shut).toBeGreaterThan(36);
  });

  it("lets him round behind the stables, the den and his own house", () => {
    for (const place of [STABLES, DEN, HOME]) {
      for (let i = 0; i < 24; i++) {
        const angle = (i / 24) * Math.PI * 2;
        const [x, z] = [place.x + Math.cos(angle) * (place.radius + 0.6), place.z + Math.sin(angle) * (place.radius + 0.6)];
        const mine = struck(x, z, 0.38).filter((of) => ["stables", "den", "milo's-book"].includes(of));
        expect(mine).toEqual([]);
      }
    }
    expect(BUBBLE_POOL.radius).toBe(POOL_SITE.radius);
  });
});

describe("the names on boards that stand free", () => {
  /** Whether somebody who looks along -z at a model reads the word on it: stroke for stroke, not mirrored, and with no part of a sign before it. */
  function reads(g: THREE.BufferGeometry, word: string, size: number, alone = true): boolean {
    const ink = facesOf(g).filter((f) => f.is(CLOTH.ink) && f.looks.z > 0.99);
    const pen = facesOf(writing(word, size, size * 0.058, CLOTH.ink));
    if (ink.length === 0 || ink.length !== pen.length) return false;
    const off = ink[0].middle.clone().sub(pen[0].middle);
    return ink.every((f, i) => f.middle.distanceTo(pen[i].middle.clone().add(off)) < 1e-3 && (!alone || Math.abs(frontAt(g, f.middle.x, f.middle.y)! - f.middle.z) < 2e-3));
  }
  it.each([
    ["den", 0.62],
    ["maze", 0.7],
    ["garden", 0.5],
  ])("%s is read from behind as well as from the front, and not through the post", (word, size) => {
    expect(reads(whole(signPost(word, size)), word, size), "from the front").toBe(true);
    expect(reads(whole(signPost(word, size)).rotateY(Math.PI), word, size), "from behind").toBe(true);
  });

  it("has such a sign in the kitchen garden, which is walked round", () => {
    // Its sign stands a little turned.
    const garden = () => buildKitchenGarden().translate(4.6, 0, -5.3).rotateY(0.2);
    expect(reads(garden(), "garden", 0.5, false), "from the front").toBe(true);
    expect(reads(garden().rotateY(Math.PI), "garden", 0.5, false), "from behind").toBe(true);
  });
});
