import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CABIN_HANGER, CABIN_PATH, CLIMBING_WALL, DOCK_FLOOR, PADDOCK } from "@/game/world/peaks/courses";
import { CABLE_STATIONS, CABLE_TOWERS, CAIRN, CRAG_ROCK, CUB_BED, FORK_MARKERS, GROTTO_WALLS, HAY, HOME, LOOKOUT, MEADOW_FENCE, MEADOW_GATE, NEST_RING, TRAMPOLINES } from "@/game/world/peaks/layout";
import { RUN_FINISH, runHalfWidth } from "@/game/world/peaks/run";
import { BAMBOO_SIZE, TREE_SIZE, TREE_TRUNK } from "@/game/world/peaks/scenery";
import { terrainHeight } from "@/game/world/peaks/terrain";
import { CLIMB } from "@/game/logic/abcClimb";
import { PLAYER } from "@/game/config/player";
import { facesOf, insideOutPieces } from "@/test/models";
import { topAt, type Vec3 } from "../../lib/geometry";
import { GEM_RAINBOW } from "../../lib/palette";
import {
  BELL_HANG,
  BULL_WHEEL,
  bullWheelHeight,
  buildBamboo,
  buildBell,
  buildBellPost,
  buildBellArch,
  buildBirch,
  buildCabin,
  buildCabinGrip,
  buildCableStation,
  buildCableTower,
  buildCairn,
  buildChalet,
  buildClimbLedge,
  buildClimbingRock,
  buildCrag,
  buildDrift,
  buildFinishArch,
  buildFir,
  buildFlower,
  buildForkMarker,
  buildGrottoWall,
  buildHold,
  buildHoldWall,
  buildHayBale,
  buildLeafBed,
  buildLookoutStone,
  buildMeadowFence,
  buildNest,
  buildPenGate,
  buildRock,
  buildRunFlag,
  buildSpruce,
  buildStartGate,
  buildSummitBell,
  buildTrampoline,
  CABLE_SPREAD,
  CABIN_SIZE,
  cabinTurn,
  CHALET_SIZE,
  CRAG_DEPTH,
  GATE_OUT,
  PEN_GATE,
  penGateLength,
  RAILS,
  ROPE_RADIUS,
  SUMMIT_BELL,
} from "./models";
import { BELL, CABLE, CHALET, CRYSTALS, HOLD, PENS, SNOW } from "./palette";
import { holdMiddle, holdPlace, HOLDS, LEDGE, TOP_STAND } from "./rides";

const triangles = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function corners(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const positions = geometry.attributes.position;
  return Array.from({ length: positions.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, i));
}

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

const out = (point: THREE.Vector3) => Math.hypot(point.x, point.z);

/** The furthest any corner, of those that pass `where`, is from the upright line through the middle. */
function reach(geometry: THREE.BufferGeometry, where: (point: THREE.Vector3) => boolean = () => true): number {
  let furthest = 0;
  for (const point of corners(geometry)) if (where(point)) furthest = Math.max(furthest, out(point));
  return furthest;
}

/** Whether each corner takes the instance's own colour. */
const tinted = (geometry: THREE.BufferGeometry) => corners(geometry).map((_, i) => geometry.attributes.traits.getX(i) > 0.5);

/** The corners of a model painted in any of these colours. */
function paintedIn(geometry: THREE.BufferGeometry, ...hexes: string[]): THREE.Vector3[] {
  const wanted = hexes.map((hex) => new THREE.Color(hex));
  const colors = geometry.attributes.color;
  return corners(geometry).filter((_, i) =>
    wanted.some((colour) => Math.abs(colors.getX(i) - colour.r) < 0.004 && Math.abs(colors.getY(i) - colour.g) < 0.004 && Math.abs(colors.getZ(i) - colour.b) < 0.004),
  );
}

/** How bright each corner is painted, before any tint. */
const light = (geometry: THREE.BufferGeometry, i: number) => (geometry.attributes.color.getX(i) + geometry.attributes.color.getY(i) + geometry.attributes.color.getZ(i)) / 3;

/** The triangles of a model, moved by `matrix`. */
function trianglesOf(geometry: THREE.BufferGeometry, matrix?: THREE.Matrix4): THREE.Triangle[] {
  const positions = geometry.attributes.position;
  const index = geometry.index;
  const corner = (i: number) => {
    const point = new THREE.Vector3().fromBufferAttribute(positions, index ? index.getX(i) : i);
    return matrix ? point.applyMatrix4(matrix) : point;
  };
  const count = index ? index.count : positions.count;
  const list: THREE.Triangle[] = [];
  for (let i = 0; i < count; i += 3) list.push(new THREE.Triangle(corner(i), corner(i + 1), corner(i + 2)));
  return list;
}

const ray = new THREE.Ray();
const hit = new THREE.Vector3();

/** Whether the straight line from `a` to `b` passes through a triangle. */
function pierces(a: THREE.Vector3, b: THREE.Vector3, triangle: THREE.Triangle): boolean {
  const length = a.distanceTo(b);
  if (length === 0) return false;
  ray.set(a, b.clone().sub(a).divideScalar(length));
  const at = ray.intersectTriangle(triangle.a, triangle.b, triangle.c, false, hit);
  return at !== null && a.distanceTo(at) <= length;
}

const spot = (p: THREE.Vector3) => `(${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`;

/** Where one model passes through the other, or null where they do not touch: whether any edge of a triangle of one goes through a triangle of the other. */
function touching(first: readonly THREE.Triangle[], second: readonly THREE.Triangle[]): string | null {
  const boxes = second.map((t) => new THREE.Box3().setFromPoints([t.a, t.b, t.c]));
  const all = new THREE.Box3();
  boxes.forEach((b) => all.union(b));
  const box = new THREE.Box3();
  for (const t of first) {
    box.setFromPoints([t.a, t.b, t.c]);
    if (!box.intersectsBox(all)) continue;
    for (let j = 0; j < second.length; j++) {
      if (!box.intersectsBox(boxes[j])) continue;
      const u = second[j];
      if (pierces(t.a, t.b, u) || pierces(t.b, t.c, u) || pierces(t.c, t.a, u) || pierces(u.a, u.b, t) || pierces(u.b, u.c, t) || pierces(u.c, u.a, t)) {
        return `${spot(t.a)} meets ${spot(u.a)}`;
      }
    }
  }
  return null;
}

/** How much a piece of the cable car's path climbs for each metre it runs along the ground. */
const climb = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => (b.y - a.y) / Math.hypot(b.x - a.x, b.z - a.z);

/** How much the rope climbs for each metre it runs out of each station, towards the other. */
const RISE = { bottom: climb(CABIN_PATH[0], CABIN_PATH[1]), top: climb(CABIN_PATH[3], CABIN_PATH[2]) };

/** How high the rope runs over each tower, above its foot, and how steeply it comes in and goes on, up the line. */
const TOWERS = CABLE_TOWERS.map((tower, i) => ({
  height: CABIN_PATH[i + 1].y + CABIN_HANGER - tower.y,
  coming: climb(CABIN_PATH[i], CABIN_PATH[i + 1]),
  going: climb(CABIN_PATH[i + 1], CABIN_PATH[i + 2]),
}));

const CABIN = buildCabin();
const GRIP = buildCabinGrip();

/**
 * A cabin on the rope on one side of a tower or station, in that tower's or
 * station's own frame, the rope running along z: its grip on the rope
 * `along` metres along, where the rope is `ropeY` high and climbs `slope` for
 * each metre.
 */
function cabinOnRope(side: -1 | 1, along: number, ropeY: number, slope: number): THREE.Triangle[] {
  const { yaw, pitch } = cabinTurn(side, slope);
  const one = new THREE.Vector3(1, 1, 1);
  const cabin = new THREE.Matrix4().compose(
    new THREE.Vector3(side * CABLE_SPREAD, ropeY - CABIN_HANGER, along),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)),
    one,
  );
  const grip = new THREE.Matrix4().compose(
    new THREE.Vector3(side * CABLE_SPREAD, ropeY, along),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, "YXZ")),
    one,
  );
  return [...trianglesOf(CABIN, cabin), ...trianglesOf(GRIP, grip)];
}

describe("the trees of Breezy Peaks", () => {
  const kinds = [
    ["fir", buildFir(false), buildFir(true)],
    ["spruce", buildSpruce(false), buildSpruce(true)],
    ["birch", buildBirch(), buildBirch()],
  ] as const;

  it.each(kinds)("grows a %s as tall and as wide as the scenery makes room for", (kind, plain, snowy) => {
    for (const tree of [plain, snowy]) {
      const box = bounds(tree);
      expect(box.max.y).toBeGreaterThan(TREE_SIZE[kind].height * 0.95);
      expect(box.max.y).toBeLessThan(TREE_SIZE[kind].height * 1.05);
      expect(reach(tree)).toBeGreaterThan(TREE_SIZE[kind].reach * 0.85);
      expect(reach(tree)).toBeLessThan(TREE_SIZE[kind].reach * 1.05);
    }
  });

  it.each(kinds)("stands a %s on a trunk as thick as its collider, sunk a little into the ground", (kind, plain) => {
    const box = bounds(plain);
    expect(box.min.y).toBeLessThan(0);
    expect(box.min.y).toBeGreaterThan(-0.45);
    const foot = reach(plain, (p) => p.y < 0.1);
    expect(foot).toBeGreaterThan(TREE_TRUNK[kind] * 0.8);
    expect(foot).toBeLessThan(TREE_TRUNK[kind] * 1.15);
  });

  it.each(kinds)("gives a %s the instance's green on its needles or leaves, but keeps its trunk its own colour", (_, plain) => {
    const tint = tinted(plain);
    const share = tint.filter(Boolean).length / tint.length;
    expect(share).toBeGreaterThan(0.4);
    corners(plain).forEach((p, i) => {
      if (p.y < 0.4) expect(tint[i], `the trunk at ${p.y.toFixed(2)}`).toBe(false);
    });
  });

  it("puts white snow on the branches of the snowy firs and spruces only, which no tint turns green", () => {
    for (const [, plain, snowy] of kinds.slice(0, 2)) {
      expect(paintedIn(plain, SNOW.cap)).toHaveLength(0);
      const snow = paintedIn(snowy, SNOW.cap);
      expect(snow.length).toBeGreaterThan(10);
      const tint = tinted(snowy);
      corners(snowy).forEach((p, i) => {
        if (snow.some((s) => s.equals(p))) expect(tint[i]).toBe(false);
      });
    }
  });

  it("lets the crowns sway in the breeze, but never the trunks", () => {
    for (const [, plain] of kinds) {
      const traits = plain.attributes.traits;
      corners(plain).forEach((p, i) => {
        if (p.y < 0.4) expect(traits.getY(i)).toBe(0);
      });
      expect(corners(plain).some((_, i) => traits.getY(i) > 0)).toBe(true);
    }
  });

  it("keeps every tree cheap enough to draw a hundred and seventy-five times", () => {
    for (const [, plain, snowy] of kinds) {
      expect(triangles(plain)).toBeLessThan(420);
      expect(triangles(snowy)).toBeLessThan(560);
    }
  });
});

describe("the rocks, drifts, flowers and bamboo", () => {
  it("makes a rock a dome about one wide and one high that its collider fits, tinted grey, with moss or snow on top", () => {
    for (const snowy of [false, true]) {
      const rock = buildRock(snowy);
      const box = bounds(rock);
      expect(box.max.y).toBeGreaterThan(0.95);
      expect(box.max.y).toBeLessThan(1.25);
      expect(reach(rock, (p) => Math.abs(p.y) < 0.15)).toBeGreaterThan(0.85);
      expect(reach(rock)).toBeLessThan(1.25);
      expect(triangles(rock)).toBeLessThan(260);
      // The stone takes each rock's own shade of grey.
      expect(tinted(rock).filter(Boolean).length).toBeGreaterThan(30);
    }
    expect(paintedIn(buildRock(true), SNOW.cap).length).toBeGreaterThan(5);
    expect(paintedIn(buildRock(false), SNOW.cap)).toHaveLength(0);
  });

  it("heaps the drifts in soft white mounds, no taller than one", () => {
    const drift = buildDrift();
    expect(bounds(drift).max.y).toBeLessThan(1.01);
    expect(reach(drift)).toBeLessThan(1.01);
    expect(tinted(drift).some(Boolean)).toBe(false);
  });

  it("grows a little flower whose petals take its colour, and whose stem and middle keep their own", () => {
    const flower = buildFlower();
    expect(bounds(flower).max.y).toBeLessThan(0.6);
    expect(bounds(flower).max.y).toBeGreaterThan(0.25);
    const tint = tinted(flower);
    expect(tint.filter(Boolean).length).toBeGreaterThan(10);
    corners(flower).forEach((p, i) => {
      if (p.y < 0.15) expect(tint[i]).toBe(false);
    });
    expect(triangles(flower)).toBeLessThan(140);
  });

  it.each([4, 5, 6, 7])("grows a clump of %i bamboo canes, as tall and as wide as the grove makes room for", (canes) => {
    const clump = buildBamboo(canes);
    const box = bounds(clump);
    expect(box.max.y).toBeGreaterThan(BAMBOO_SIZE.height * 0.9);
    expect(box.max.y).toBeLessThan(BAMBOO_SIZE.height * 1.03);
    expect(reach(clump)).toBeLessThan(BAMBOO_SIZE.reach * 1.03);
    // At knee height there are only the canes, all within the clump's foot.
    expect(reach(clump, (p) => p.y > 0.3 && p.y < 0.6)).toBeLessThan(BAMBOO_SIZE.base);
    expect(triangles(clump)).toBeLessThan(130 * canes);
  });
});

describe("the cowbells", () => {
  it("stands each post behind its stone, clear of where Milo steps", () => {
    const post = buildBellPost();
    for (const p of corners(post)) if (p.y < 1.25) expect(Math.hypot(p.x, p.z), `at ${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}`).toBeGreaterThan(0.8);
    // Its arm reaches over to where the bell hangs.
    expect(bounds(post).max.y).toBeGreaterThan(BELL_HANG.y);
    expect(bounds(post).min.z).toBeLessThan(BELL_HANG.z + 0.1);
  });

  it("hangs each bell from its top, in gold, on a strap that takes the colour of its note", () => {
    const bell = buildBell();
    const box = bounds(bell);
    expect(box.max.y).toBeLessThan(0.03);
    expect(box.min.y).toBeGreaterThan(-0.75);
    expect(paintedIn(bell, BELL.metal, BELL.metalShade).length).toBeGreaterThan(10);
    const strap = paintedIn(bell, BELL.strap);
    expect(strap.length).toBeGreaterThan(4);
    const tint = tinted(bell);
    corners(bell).forEach((p, i) => {
      if (strap.some((s) => s.equals(p))) expect(tint[i]).toBe(true);
    });
    // The bell hangs above the back of the stone, within sight.
    expect(BELL_HANG.y + box.min.y).toBeGreaterThan(0.6);
    expect(BELL_HANG.z).toBeGreaterThan(0.2);
    expect(BELL_HANG.z).toBeLessThan(0.8);
  });
});

describe("Milo's chalet", () => {
  const chalet = buildChalet();

  it("fits on its patch of ground, its walls as big as the collider that stops Milo", () => {
    expect(reach(chalet, (p) => p.y < CHALET_SIZE.wallTop)).toBeLessThan(HOME.radius);
    expect(bounds(chalet).min.y).toBeLessThan(0);
    for (const p of corners(chalet)) if (p.y > 0.5 && p.y < CHALET_SIZE.wallTop - 0.2) {
      expect(Math.abs(p.x)).toBeLessThan(CHALET_SIZE.halfWidth + 0.32);
      expect(Math.abs(p.z)).toBeLessThan(CHALET_SIZE.halfDepth + 0.32);
    }
  });

  it("has its door at the front, towards where Milo starts, under a steep red roof", () => {
    const door = paintedIn(chalet, CHALET.door, CHALET.doorDark);
    expect(door.length).toBeGreaterThan(4);
    for (const p of door) expect(p.z).toBeGreaterThan(CHALET_SIZE.halfDepth - 0.05);
    const roof = paintedIn(chalet, CHALET.roof, CHALET.roofDark);
    expect(Math.max(...roof.map((p) => p.y))).toBeGreaterThan(CHALET_SIZE.wallTop + 1.4);
    expect(bounds(chalet).max.y).toBeLessThan(6.2);
    expect(paintedIn(chalet, CHALET.shutter).length).toBeGreaterThan(8);
  });

  it("costs no more to draw than a friend", () => {
    expect(triangles(chalet)).toBeLessThan(3200);
  });
});

describe("Gus's climbing rock", () => {
  const crag = buildCrag();

  it("has a flat face as wide and as tall as the climbing wall, with nothing in front of it", () => {
    for (const p of corners(crag)) expect(p.z).toBeLessThan(0.06);
    const face = corners(crag).filter((p) => p.z > -0.06);
    expect(Math.max(...face.map((p) => p.x))).toBeGreaterThan(CLIMBING_WALL.width / 2);
    expect(Math.min(...face.map((p) => p.x))).toBeLessThan(-CLIMBING_WALL.width / 2);
    expect(Math.max(...face.map((p) => p.y))).toBeGreaterThan(CLIMBING_WALL.height);
  });

  it("shows a pale face to a climber, layer upon layer, each layer in one colour all the way across", () => {
    const front = facesOf(crag).filter(({ corners: three }) => three.every((p) => Math.abs(p.z) < 1e-6));
    expect(front.length).toBeGreaterThan(0);
    for (const face of front) expect(face.looks.z, "the face looks at Milo").toBeGreaterThan(0.99);
    expect(insideOutPieces(crag)).toEqual([]);
    // No saw-teeth: faces side by side at one height are painted alike, on the face and round the back.
    const layers = new Map<string, Set<string>>();
    for (const face of facesOf(crag)) {
      const [low, high] = [Math.min(...face.corners.map((p) => p.y)), Math.max(...face.corners.map((p) => p.y))];
      if (high > LEDGE.y - LEDGE.thick + 1e-6 || high - low < 1e-6) continue;
      const layer = `${low.toFixed(3)} ${face.middle.z > -0.01 ? "face" : "back"}`;
      layers.set(layer, (layers.get(layer) ?? new Set()).add(face.colour.getHexString()));
    }
    expect(layers.size).toBeGreaterThan(10);
    for (const [layer, colours] of layers) expect(colours.size, layer).toBe(1);
  });

  it("stands behind its face on its own patch of ground", () => {
    for (const p of corners(crag)) expect(Math.hypot(p.x, p.z + CRAG_DEPTH)).toBeLessThan(CRAG_ROCK.radius + 0.4);
    expect(bounds(crag).min.y).toBeLessThan(-0.2);
    expect(triangles(crag)).toBeLessThan(1600);
  });

  it("cuts a flat shelf into the top of its face for the deck, with the rock rising again behind it", () => {
    const shelf = LEDGE.y - LEDGE.thick;
    // The deck is as thick as the boards on it, and the shelf deeper than the deck.
    expect(LEDGE.thick).toBeGreaterThan(0.05);
    expect(LEDGE.back).toBeGreaterThan(LEDGE.depth + 0.1);
    // The face runs right up to the shelf, and no higher.
    const face = corners(crag).filter((p) => p.z > -0.06);
    expect(Math.max(...face.map((p) => p.y))).toBeCloseTo(shelf, 6);
    // Flat all across the face and all the way back to the rock behind it.
    for (const x of [-2.4, -1.2, 0, 1.2, 2.4]) {
      for (const z of [-0.05, -0.4, -0.8, -LEDGE.back + 0.05]) expect(topAt(crag, x, z), `at ${x}, ${z}`).toBeCloseTo(shelf, 6);
    }
    // Above the shelf, all of the rock is behind it.
    for (const p of corners(crag)) if (p.y > shelf + 1e-6) expect(p.z, spot(p)).toBeLessThan(-LEDGE.back + 1e-6);
    // And it rises well above the deck, a cliff behind the bell.
    expect(bounds(crag).max.y).toBeGreaterThan(LEDGE.y + 1.2);
  });
});

const ALPHABET = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

/** The triangles of a model painted all over in this colour. */
function trianglesIn(geometry: THREE.BufferGeometry, hex: string): THREE.Triangle[] {
  const wanted = new THREE.Color(hex);
  const colors = geometry.attributes.color;
  const same = (i: number) => Math.abs(colors.getX(i) - wanted.r) < 0.004 && Math.abs(colors.getY(i) - wanted.g) < 0.004 && Math.abs(colors.getZ(i) - wanted.b) < 0.004;
  const positions = geometry.attributes.position;
  const index = geometry.index;
  const corner = (i: number) => new THREE.Vector3().fromBufferAttribute(positions, i);
  const list: THREE.Triangle[] = [];
  const count = index ? index.count : positions.count;
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [i, i + 1, i + 2].map((k) => (index ? index.getX(k) : k));
    if (same(a) && same(b) && same(c)) list.push(new THREE.Triangle(corner(a), corner(b), corner(c)));
  }
  return list;
}

/** Whether a point across and up lies on any of these triangles, seen straight on from in front (+z). */
function onFront(triangles: readonly THREE.Triangle[], x: number, y: number): boolean {
  return triangles.some(({ a, b, c }) => {
    const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (Math.abs(area) < 1e-12) return false;
    const u = ((x - a.x) * (c.y - a.y) - (y - a.y) * (c.x - a.x)) / area;
    const v = ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)) / area;
    return u >= -1e-9 && v >= -1e-9 && u + v <= 1 + 1e-9;
  });
}

const facing = new THREE.Vector3();

describe("the holds on Gus's climbing rock", () => {
  const [halfWidth, halfHeight, halfDepth] = HOLDS.size;
  /** How much room a letter leaves to the edge of its face, all round. */
  const ROOM = 0.01;

  it("makes each hold a soft pebble as wide, tall and deep as a hold, round its middle, in the colour of its row", () => {
    for (let row = 0; row < CLIMB.rows; row++) {
      const hold = buildHold(row, null);
      const box = bounds(hold);
      expect(box.min.x, `row ${row}`).toBeCloseTo(-halfWidth, 3);
      expect(box.max.x, `row ${row}`).toBeCloseTo(halfWidth, 3);
      expect(box.min.y, `row ${row}`).toBeCloseTo(-halfHeight, 3);
      expect(box.max.y, `row ${row}`).toBeCloseTo(halfHeight, 3);
      expect(box.min.z, `row ${row}`).toBeCloseTo(-halfDepth, 3);
      expect(box.max.z, `row ${row}`).toBeCloseTo(halfDepth, 3);
      // All of it is in its row's colour, but for the pale face on its front, which is flat and looks straight out from the rock.
      expect(paintedIn(hold, HOLD.rows[row]).length + paintedIn(hold, HOLD.faces[row]).length, `row ${row}`).toBe(corners(hold).length);
      for (const p of paintedIn(hold, HOLD.faces[row])) expect(p.z, `row ${row}`).toBeCloseTo(halfDepth, 4);
      const face = trianglesIn(hold, HOLD.faces[row]);
      expect(face.length, `row ${row}`).toBeGreaterThan(0);
      for (const t of face) expect(t.getNormal(facing).z, `row ${row}`).toBeGreaterThan(0.999);
      expect(triangles(hold), `row ${row}`).toBeLessThanOrEqual(120);
    }
  });

  it("writes a hold's letter on its face, standing up, facing out, with room all round it", () => {
    ALPHABET.forEach((letter, i) => {
      const row = i % CLIMB.rows;
      const hold = buildHold(row, letter);
      const face = trianglesIn(hold, HOLD.faces[row]);
      const ink = trianglesIn(hold, HOLD.ink);
      expect(ink.length, letter).toBeGreaterThan(0);
      expect(paintedIn(hold, HOLD.ink).length, letter).toBe(ink.length * 3);
      for (const t of ink) {
        expect(t.getNormal(facing).z, letter).toBeGreaterThan(0.999);
        for (const p of [t.a, t.b, t.c]) {
          // Just in front of the face: neither sunk into it nor floating off it.
          expect(p.z - halfDepth, `${letter} at ${spot(p)}`).toBeGreaterThan(0.002);
          expect(p.z - halfDepth, `${letter} at ${spot(p)}`).toBeLessThan(0.012);
          for (const [dx, dy] of [
            [0, 0],
            [ROOM, 0],
            [-ROOM, 0],
            [0, ROOM],
            [0, -ROOM],
          ]) {
            expect(onFront(face, p.x + dx, p.y + dy), `${letter} at ${spot(p)}`).toBe(true);
          }
        }
      }
    });
  });

  it("writes each letter the right way up and the right way round, big enough to read from where the camera watches", () => {
    // An F: its bars reach out to the right at its top, and only its stem comes down to its foot, on the left.
    const f = paintedIn(buildHold(0, "F"), HOLD.ink);
    expect(Math.max(...f.filter((p) => p.y < -0.05).map((p) => p.x))).toBeLessThan(0);
    expect(Math.max(...f.filter((p) => p.y > 0.08).map((p) => p.x))).toBeGreaterThan(0.04);
    // As tall as a hand is long, to read from the camera eight metres out from the rock.
    for (const letter of ALPHABET) {
      const ink = paintedIn(buildHold(3, letter), HOLD.ink);
      expect(Math.max(...ink.map((p) => p.y)) - Math.min(...ink.map((p) => p.y)), letter).toBeGreaterThan(0.28);
    }
  });

  it("leaves a hold still to come bare, and lights up the face of a hold Milo has climbed, keeping its letter", () => {
    expect(paintedIn(buildHold(4, null), HOLD.ink)).toHaveLength(0);
    const plain = buildHold(4, "K");
    const climbed = buildHold(4, "K", true);
    expect(paintedIn(climbed, HOLD.faces[4])).toHaveLength(0);
    expect(paintedIn(climbed, HOLD.lit).length).toBe(paintedIn(plain, HOLD.faces[4]).length);
    expect(paintedIn(climbed, HOLD.ink).length).toBe(paintedIn(plain, HOLD.ink).length);
    expect(paintedIn(climbed, HOLD.rows[4]).length).toBe(paintedIn(plain, HOLD.rows[4]).length);
  });

  it("sets each hold in its place on the face, its back sunk into the rock", () => {
    const wall = CLIMBING_WALL;
    /** A point in the world in the rock's own frame: across its face, up from its foot, out from it. */
    const onRock = (p: { x: number; y: number; z: number }): Vec3 => {
      const dx = p.x - wall.x;
      const dz = p.z - wall.z;
      return [dx * Math.cos(wall.yaw) - dz * Math.sin(wall.yaw), p.y - wall.y, dx * Math.sin(wall.yaw) + dz * Math.cos(wall.yaw)];
    };
    const holds: { row: number; column: number; letter: string; climbed: boolean }[] = [];
    for (let row = 0; row < CLIMB.rows; row++) {
      for (let column = 0; column < CLIMB.columns; column++) {
        const middle = holdMiddle(row, column);
        const where = onRock(holdPlace(row, column));
        for (let k = 0; k < 3; k++) expect(middle[k], `row ${row}, column ${column}`).toBeCloseTo(where[k], 9);
        holds.push({ row, column, letter: ALPHABET[row * CLIMB.columns + column], climbed: column === row % CLIMB.columns });
      }
    }
    const all = buildHoldWall(holds);
    expect(triangles(all)).toBe(holds.reduce((sum, h) => sum + triangles(buildHold(h.row, h.letter, h.climbed)), 0));
    for (const h of holds) {
      const [x, y, z] = holdMiddle(h.row, h.column);
      const own = bounds(buildHold(h.row, h.letter, h.climbed));
      const placed = new THREE.Box3().setFromPoints(corners(all).filter((p) => Math.abs(p.x - x) < wall.columnGap / 2 && Math.abs(p.y - y) < wall.rowGap / 2));
      const name = `row ${h.row}, column ${h.column}`;
      expect(placed.min.x, name).toBeCloseTo(own.min.x + x, 6);
      expect(placed.max.x, name).toBeCloseTo(own.max.x + x, 6);
      expect(placed.min.y, name).toBeCloseTo(own.min.y + y, 6);
      expect(placed.max.y, name).toBeCloseTo(own.max.y + y, 6);
      expect(placed.min.z, name).toBeCloseTo(own.min.z + z, 6);
      expect(placed.max.z, name).toBeCloseTo(own.max.z + z, 6);
    }
    // Their backs are in the rock, so none floats in front of the face, and their fronts stand well out from it.
    expect(bounds(all).min.z).toBeLessThan(-0.02);
    expect(bounds(all).max.z).toBeGreaterThan(0.2);
  });

  it("costs little to draw: a whole wall of blank holds, and a wall with a letter on every hold", () => {
    const every = (lettered: boolean) =>
      buildHoldWall(
        Array.from({ length: CLIMB.rows * CLIMB.columns }, (_, i) => ({
          row: Math.floor(i / CLIMB.columns),
          column: i % CLIMB.columns,
          letter: lettered ? ALPHABET[(i * 5) % ALPHABET.length] : null,
        })),
      );
    expect(triangles(every(false))).toBeLessThan(2600);
    expect(triangles(every(true))).toBeLessThan(7200);
    for (const letter of ALPHABET) expect(triangles(buildHold(0, letter)), letter).toBeLessThan(340);
  });
});

describe("Gus's climbing rock as it stands", () => {
  it("is the rock with its deck and the bell's arch on top, all in one, with no holds and no bell", () => {
    const rock = buildClimbingRock();
    const parts = [buildCrag(), buildClimbLedge(), buildBellArch()];
    expect(triangles(rock)).toBe(parts.reduce((sum, part) => sum + triangles(part), 0));
    const box = bounds(rock);
    const outer = parts.map(bounds).reduce((a, b) => a.union(b));
    expect(box.min.distanceTo(outer.min)).toBeLessThan(1e-6);
    expect(box.max.distanceTo(outer.max)).toBeLessThan(1e-6);
  });
});

describe("the deck and the bell at the top of Gus's climbing rock", () => {
  const ledge = buildClimbLedge();
  const arch = buildBellArch();
  const bell = buildSummitBell();
  const crag = trianglesOf(buildCrag());
  /** Milo standing up: as round as his body, and as tall as a bunny with his ears up. */
  const STANDING = { radius: PLAYER.radius, height: 1.75 };
  /** Where he stands on the deck, either side of the bell. */
  const stands = [-1, 1].map((side) => ({ x: side * TOP_STAND.x, z: TOP_STAND.out }));

  /** Whether a triangle keeps out of Milo standing at `stand`: no point of it is inside him. */
  function clearOfMilo(t: THREE.Triangle, stand: { x: number; z: number }): boolean {
    const steps = 12;
    const point = new THREE.Vector3();
    for (let i = 0; i <= steps; i++) {
      for (let j = 0; i + j <= steps; j++) {
        point
          .copy(t.a)
          .multiplyScalar(1 - (i + j) / steps)
          .addScaledVector(t.b, i / steps)
          .addScaledVector(t.c, j / steps);
        const inside = point.y > LEDGE.y + 0.01 && point.y < LEDGE.y + STANDING.height && Math.hypot(point.x - stand.x, point.z - stand.z) < STANDING.radius;
        if (inside) return false;
      }
    }
    return true;
  }

  it("lays a deck of boards on the shelf at the top of the face, where Milo stands either side of the bell", () => {
    for (const stand of stands) {
      for (const dx of [-0.3, 0, 0.3]) for (const dz of [-0.3, 0, 0.3]) expect(topAt(ledge, stand.x + dx, stand.z + dz)).toBeCloseTo(LEDGE.y, 6);
    }
    const box = bounds(ledge);
    expect(box.max.y).toBeCloseTo(LEDGE.y, 6);
    // Lying on the shelf, from just over the edge of the face back towards the rock behind.
    expect(box.min.y).toBeGreaterThan(LEDGE.y - LEDGE.thick - 0.06);
    expect(box.min.y).toBeLessThan(LEDGE.y - LEDGE.thick + 1e-6);
    expect(box.max.z).toBeCloseTo(LEDGE.lip, 3);
    expect(box.min.z).toBeCloseTo(-LEDGE.depth, 3);
    // Wider than the three columns of holds, and no wider than the face.
    expect(box.min.x).toBeLessThan(-(CLIMBING_WALL.columnGap + 0.6));
    expect(box.max.x).toBeGreaterThan(CLIMBING_WALL.columnGap + 0.6);
    expect(Math.max(-box.min.x, box.max.x)).toBeLessThan(CLIMBING_WALL.width / 2 - 0.15);
    // Milo stands on it, behind the edge of the face.
    for (const stand of stands) expect(stand.z).toBeLessThan(-STANDING.radius);
  });

  it("raises an arch on the deck to hang the bell from, leaving room for Milo on either side of the bell", () => {
    const box = bounds(arch);
    expect(box.min.y).toBeGreaterThan(LEDGE.y - 0.12);
    expect(box.min.y).toBeLessThan(LEDGE.y + 0.01);
    expect(box.min.z).toBeGreaterThan(-LEDGE.depth);
    expect(box.max.z).toBeLessThan(0);
    // A hook right above where the bell hangs.
    const hook = corners(arch).filter((p) => Math.hypot(p.x, p.z - SUMMIT_BELL.out) < 0.08 && p.y > SUMMIT_BELL.y - 0.02 && p.y < SUMMIT_BELL.y + 0.2);
    expect(hook.length).toBeGreaterThan(0);
    for (const t of trianglesOf(arch)) for (const stand of stands) expect(clearOfMilo(t, stand), `${spot(t.a)} where Milo stands at ${stand.x}`).toBe(true);
    expect(touching(trianglesOf(arch), crag)).toBeNull();
  });

  it("hangs a big golden bell from the arch, clear of Milo, the arch and the rock however far it swings", () => {
    const box = bounds(bell);
    // It hangs from the top of its loop.
    expect(box.max.y).toBeGreaterThan(-0.01);
    expect(box.max.y).toBeLessThan(0.08);
    expect(box.min.y).toBeLessThan(-0.6);
    expect(Math.max(box.max.x, -box.min.x)).toBeGreaterThan(0.3);
    expect(SUMMIT_BELL.swing).toBeGreaterThan(0.25);
    const frame = trianglesOf(arch);
    for (const swing of [-1, -0.5, 0, 0.5, 1].map((share) => share * SUMMIT_BELL.swing)) {
      const hung = new THREE.Matrix4().compose(
        new THREE.Vector3(0, SUMMIT_BELL.y, SUMMIT_BELL.out),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(swing, 0, 0)),
        new THREE.Vector3(1, 1, 1),
      );
      const swung = trianglesOf(bell, hung);
      for (const t of swung) for (const stand of stands) expect(clearOfMilo(t, stand), `swung ${swing.toFixed(2)}, at ${spot(t.a)}`).toBe(true);
      // Only its loop is on the hook.
      expect(touching(swung.filter((t) => Math.max(t.a.y, t.b.y, t.c.y) < SUMMIT_BELL.y - 0.1), frame), `swung ${swing.toFixed(2)}`).toBeNull();
      expect(touching(swung, crag), `swung ${swing.toFixed(2)}`).toBeNull();
    }
  });
});

describe("the start gate and the finish arch", () => {
  it("stands the gate's posts either side of the run, with its banner high over Milo on his sled", () => {
    const gate = buildStartGate();
    const posts = corners(gate).filter((p) => p.y < 1.5);
    for (const p of posts) expect(Math.abs(p.x)).toBeGreaterThan(runHalfWidth(0.5) + GATE_OUT - 0.4);
    for (const p of corners(gate)) if (Math.abs(p.x) < runHalfWidth(0.5)) expect(p.y).toBeGreaterThan(2.2);
    expect(triangles(gate)).toBeLessThan(900);
  });

  it("arches a rainbow over the finish, clear of the sleds in the middle of the run", () => {
    const arch = buildFinishArch();
    for (const p of corners(arch)) if (Math.abs(p.x) < runHalfWidth(RUN_FINISH) - 0.8) expect(p.y).toBeGreaterThan(2.6);
    expect(reach(arch, (p) => p.y < 0.2)).toBeGreaterThan(runHalfWidth(RUN_FINISH) + GATE_OUT - 0.4);
    expect(triangles(arch)).toBeLessThan(1000);
  });

  it("goes over from one colour of the rainbow to the next straight across the tube, without teeth", () => {
    const arch = buildFinishArch();
    GEM_RAINBOW.slice(0, 7).forEach((hex, band) => {
      const points = paintedIn(arch, hex).filter((p) => p.y > 0.6);
      expect(points.length).toBeGreaterThan(0);
      for (const p of points) {
        // As round as it was before it was stretched: 0 at its right foot and 7 at its left one.
        const at = (Math.atan2((p.y - 0.35) / 1.1, p.x) / Math.PI) * 7;
        expect(at).toBeGreaterThan(band - 0.01);
        expect(at).toBeLessThan(band + 1.01);
      }
    });
  });

  it("flies little flags on poles along the run, the flag taking its colour", () => {
    const flag = buildRunFlag();
    expect(bounds(flag).max.y).toBeGreaterThan(1);
    expect(bounds(flag).max.y).toBeLessThan(1.6);
    expect(tinted(flag).some(Boolean)).toBe(true);
    corners(flag).forEach((p, i) => {
      if (p.y < 0.5) expect(tinted(flag)[i]).toBe(false);
    });
    expect(triangles(flag)).toBeLessThan(40);
  });

  it.each(FORK_MARKERS.map((marker) => [marker.kind, marker] as const))("sets a %s in the middle of each fork, no wider than its patch", (_, marker) => {
    const model = buildForkMarker(marker.kind);
    expect(reach(model, (p) => p.y < 1.4)).toBeLessThan(marker.radius + 0.05);
    expect(bounds(model).max.y).toBeGreaterThan(1.2);
    expect(bounds(model).min.y).toBeLessThan(0);
    expect(triangles(model)).toBeLessThan(700);
  });
});

describe("the crystal grotto", () => {
  it.each(GROTTO_WALLS.map((wall, i) => [i, wall] as const))("builds wall rock %i taller than Milo, with crystals glittering on its inside", (i, wall) => {
    const rock = buildGrottoWall(i);
    expect(reach(rock, (p) => p.y < 1)).toBeLessThan(wall.radius + 0.15);
    expect(bounds(rock).max.y).toBeGreaterThan(2.6);
    expect(bounds(rock).max.y).toBeLessThan(4.8);
    const crystals = paintedIn(rock, ...CRYSTALS);
    expect(crystals.length).toBeGreaterThan(10);
    // The inside faces the grotto's floor, at +z.
    for (const p of crystals) expect(p.z).toBeGreaterThan(0);
    expect(triangles(rock)).toBeLessThan(700);
  });
});

describe("the lambs' meadow", () => {
  const fence = buildMeadowFence();
  const fenceCorners = corners(fence);

  it("runs its fence along every line of the meadow, following the ground", () => {
    for (const run of MEADOW_FENCE) {
      for (const along of [0.25, 0.5, 0.75]) {
        const [x, z] = [run.ax + (run.bx - run.ax) * along, run.az + (run.bz - run.az) * along];
        const near = fenceCorners.filter((p) => Math.hypot(p.x - x, p.z - z) < 0.6);
        expect(near.length, `fence at ${x}, ${z}`).toBeGreaterThan(0);
        // A rail at about the height of a lamb's back above the ground there.
        expect(Math.max(...near.map((p) => p.y)) - terrainHeight(x, z)).toBeGreaterThan(0.6);
      }
    }
  });

  it("leaves the gate open, so Milo and the lambs walk straight in", () => {
    for (const p of fenceCorners) {
      const inGap = Math.abs(p.x - MEADOW_GATE.x) < 0.3 && Math.abs(p.z - MEADOW_GATE.z) < MEADOW_GATE.width / 2 - 0.3;
      if (inGap) expect(p.y - terrainHeight(MEADOW_GATE.x, MEADOW_GATE.z), `at ${p.x}, ${p.y}, ${p.z}`).toBeGreaterThan(2);
    }
  });

  it("marks one pen blue and the other yellow", () => {
    expect(paintedIn(fence, PENS.blue).length).toBeGreaterThan(10);
    expect(paintedIn(fence, PENS.yellow).length).toBeGreaterThan(10);
    expect(triangles(fence)).toBeLessThan(6000);
  });
});

describe("the gates of the lambs' pens", () => {
  const pen = PADDOCK.pens[0];
  const length = penGateLength(pen);
  const gate = buildPenGate(length, PENS.blue);
  const box = bounds(gate);

  it("has two leaves that close a pen's mouth from post to post, with a little gap where they meet", () => {
    expect(2 * length + 2 * PEN_GATE.inset + PEN_GATE.gap).toBeCloseTo(2 * pen.halfWidth, 9);
    expect(PEN_GATE.gap).toBeGreaterThan(0);
    expect(PEN_GATE.gap).toBeLessThan(0.1);
    // Each leaf reaches from its hinge, at the origin, along +x to its free end.
    expect(box.min.x).toBeGreaterThanOrEqual(-1e-6);
    expect(box.min.x).toBeLessThan(0.02);
    expect(box.max.x).toBeLessThanOrEqual(length + 1e-6);
    expect(box.max.x).toBeGreaterThan(length - 0.02);
  });

  it("hangs just off the ground, as high as the fence, too low for a lamb to slip under", () => {
    expect(box.min.y).toBeGreaterThan(0.03);
    expect(box.min.y).toBeLessThan(0.2);
    expect(box.max.y).toBeGreaterThan(0.9);
    expect(box.max.y).toBeLessThan(1.02);
  });

  it("is thin enough to lie open along the inside of a pen's side, clear of its posts", () => {
    const halfThick = Math.max(-box.min.z, box.max.z);
    expect(halfThick).toBeLessThan(0.05);
    // The fence's posts are 0.14 thick, on the line of the pen's side.
    expect(PEN_GATE.inset - halfThick - 0.07).toBeGreaterThan(0.02);
  });

  it("has rails at the fence's own heights all along it, painted the colour of the pen", () => {
    const painted = paintedIn(gate, PENS.blue);
    for (const y of RAILS) {
      // Each rail runs from the upright at the hinge to the one at the free end.
      const xs = painted.filter((p) => Math.abs(p.y - y) < 0.07).map((p) => p.x);
      expect(Math.min(...xs), `rail at ${y}`).toBeLessThan(0.12);
      expect(Math.max(...xs), `rail at ${y}`).toBeGreaterThan(length - 0.12);
    }
    expect(paintedIn(buildPenGate(length, PENS.yellow), PENS.yellow).length).toBe(painted.length);
    expect(triangles(gate)).toBeLessThan(400);
  });
});

describe("things to hop onto and bounce on", () => {
  it.each([...LOOKOUT, ...HAY].map((step) => [step.id, step] as const))("makes %s as high and as wide as its step", (id, step) => {
    const model = id.includes("hay") ? buildHayBale(step) : buildLookoutStone(step);
    expect(bounds(model).max.y).toBeGreaterThan(step.height - 0.04);
    expect(bounds(model).max.y).toBeLessThan(step.height + 0.06);
    expect(reach(model, (p) => p.y > step.height - 0.05)).toBeGreaterThan(step.radius * 0.8);
    expect(reach(model)).toBeLessThan(step.radius + 0.12);
    expect(bounds(model).min.y).toBeLessThan(0);
  });

  it.each(TRAMPOLINES.map((spec) => [spec.id, spec] as const))("makes %s with its mat at the height it bounces from", (_, spec) => {
    const model = buildTrampoline(spec);
    expect(bounds(model).max.y).toBeGreaterThan(spec.capHeight - 0.05);
    expect(bounds(model).max.y).toBeLessThan(spec.capHeight + 0.12);
    expect(reach(model)).toBeLessThan(spec.capRadius + 0.15);
  });
});

describe("the summit, the nest and the cubs' bed", () => {
  it("piles the cairn on its patch, with a pennant flying above it", () => {
    const cairn = buildCairn();
    expect(reach(cairn, (p) => p.y < 1)).toBeLessThan(CAIRN.radius + 0.05);
    expect(bounds(cairn).max.y).toBeGreaterThan(2);
  });

  it("weaves Skye's nest as a low ring with room for her in the middle", () => {
    const nest = buildNest();
    expect(reach(nest)).toBeLessThan(NEST_RING.radius + 0.1);
    expect(bounds(nest).max.y).toBeLessThan(0.7);
    const middle = corners(nest).filter((p) => out(p) < 0.55);
    for (const p of middle) expect(p.y).toBeLessThan(0.25);
  });

  it("lays the cubs' bed of leaves flat, as wide as the bed", () => {
    const bed = buildLeafBed();
    expect(reach(bed)).toBeLessThan(CUB_BED.radius + 0.1);
    expect(reach(bed)).toBeGreaterThan(CUB_BED.radius - 0.2);
    expect(bounds(bed).max.y).toBeLessThan(0.2);
  });
});

describe("the cable car", () => {
  it("hangs each cabin, its floor at the bottom, from an arm that reaches up round the outside of the rope", () => {
    const box = bounds(CABIN);
    expect(box.min.y).toBeGreaterThan(-0.15);
    expect(box.min.y).toBeLessThan(0.05);
    // Up to just under the rope, where the grip takes hold of the arm.
    expect(box.max.y).toBeGreaterThan(CABIN_HANGER - 0.25);
    expect(box.max.y).toBeLessThan(CABIN_HANGER - ROPE_RADIUS);
    // Above the roof the arm keeps to the outside of the rope (+x), out of the way of each tower's wheel under the rope.
    const arm = corners(CABIN).filter((p) => p.y > CABIN_SIZE.height + 0.05);
    expect(Math.min(...arm.map((p) => p.x))).toBeGreaterThan(-0.1);
    expect(Math.max(...arm.map((p) => p.x))).toBeGreaterThan(0.25);
    expect(CABIN_SIZE.width + 0.4).toBeLessThan(CABLE_SPREAD * 2);
    expect(box.max.x - box.min.x).toBeLessThan(CABIN_SIZE.width + 0.1);
    // Milo fits inside: as tall as a bunny with his ears up.
    expect(CABIN_SIZE.height).toBeGreaterThan(1.7);
    expect(triangles(CABIN)).toBeLessThan(1500);
  });

  it("runs each grip on wheels on top of the rope, hanging down only on the outside, where the cabin's arm takes hold", () => {
    const wheels = paintedIn(GRIP, CABLE.wheel);
    expect(Math.abs(Math.min(...wheels.map((p) => p.y)) - ROPE_RADIUS)).toBeLessThan(0.012);
    for (const p of corners(GRIP)) if (p.y < ROPE_RADIUS) expect(p.x, `below the rope at ${spot(p)}`).toBeGreaterThan(ROPE_RADIUS + 0.02);
    // The arm's top reaches into the grip.
    const armTop = Math.max(...corners(CABIN).map((p) => p.y)) - CABIN_HANGER;
    const plate = corners(GRIP).filter((p) => p.x > ROPE_RADIUS + 0.02);
    expect(Math.min(...plate.map((p) => p.y))).toBeLessThan(armTop - 0.1);
    expect(bounds(GRIP).max.z + bounds(GRIP).min.z).toBeCloseTo(0, 5);
    expect(triangles(GRIP)).toBeLessThan(200);
  });

  it("builds each tower to carry both ropes at its top, on a foot no wider than its patch", () => {
    for (const { height } of TOWERS) {
      const tower = buildCableTower(height);
      expect(bounds(tower).max.y).toBeGreaterThan(height - 0.1);
      expect(bounds(tower).max.y).toBeLessThan(height + 0.6);
      expect(reach(tower, (p) => p.y < 2)).toBeLessThan(0.85);
      expect(bounds(tower).max.x).toBeGreaterThan(CABLE_SPREAD);
      expect(bounds(tower).min.x).toBeLessThan(-CABLE_SPREAD);
    }
  });

  it("rests each rope on the top of a wheel on each tower", () => {
    for (const { height } of TOWERS) {
      const wheels = paintedIn(buildCableTower(height), CABLE.wheel);
      for (const side of [-1, 1]) {
        const under = wheels.filter((p) => Math.abs(p.x - side * CABLE_SPREAD) < 0.1);
        expect(under.length).toBeGreaterThan(0);
        expect(Math.abs(Math.max(...under.map((p) => p.y)) - (height - ROPE_RADIUS))).toBeLessThan(0.012);
      }
    }
  });

  it("carries each cabin past both towers without touching them, on either rope, however steeply the rope comes and goes", () => {
    for (const [i, { height, coming, going }] of TOWERS.entries()) {
      const tower = trianglesOf(buildCableTower(height));
      for (const side of [-1, 1] as const) {
        for (let step = -16; step <= 16; step++) {
          const along = step / 10;
          const slope = along < 0 ? coming : going;
          const where = touching(cabinOnRope(side, along, height + slope * along, slope), tower);
          expect(where, `tower ${i + 1}, the ${side < 0 ? "left" : "right"} rope, ${along.toFixed(1)} m along`).toBeNull();
        }
      }
    }
  });
});

describe("the cable car's stations", () => {
  const UP = new THREE.Vector3(0, 1, 0);

  it("leaves a dock for a cabin under each rope, with nothing in the way of the cabin or its arm", () => {
    for (const rise of Object.values(RISE)) {
      const station = buildCableStation(rise);
      for (const side of [-1, 1] as const) {
        // The space a docked cabin takes up: its body, and above it the arm it hangs from, each with a hand's width to spare.
        const body = new THREE.Box3();
        const arm = new THREE.Box3();
        for (const p of corners(CABIN)) {
          p.applyAxisAngle(UP, cabinTurn(side, rise).yaw);
          (p.y <= CABIN_SIZE.height + 0.01 ? body : arm).expandByPoint(p);
        }
        body.expandByScalar(0.05);
        arm.expandByScalar(0.05);
        const dock = new THREE.Vector3(side * CABLE_SPREAD, DOCK_FLOOR, 0);
        for (const p of corners(station)) {
          const inDock = p.clone().sub(dock);
          expect(body.containsPoint(inDock), `in the cabin's way at ${spot(p)}`).toBe(false);
          expect(arm.containsPoint(inDock), `in the way of the cabin's arm at ${spot(p)}`).toBe(false);
        }
      }
    }
  });

  it("lets each cabin ride out of its dock and away up the rope without touching the station", () => {
    for (const [name, rise] of Object.entries(RISE)) {
      const station = trianglesOf(buildCableStation(rise));
      for (const side of [-1, 1] as const) {
        for (let step = 0; step <= 35; step++) {
          const along = step / 10;
          const where = touching(cabinOnRope(side, along, DOCK_FLOOR + CABIN_HANGER + rise * along, rise), station);
          expect(where, `the ${name} station, the ${side < 0 ? "left" : "right"} rope, ${along.toFixed(1)} m out`).toBeNull();
        }
      }
    }
  });

  it("turns both ropes round one big wheel behind the docks, the rope running straight on from it through each dock", () => {
    expect(BULL_WHEEL.z).toBeLessThan(-CABIN_SIZE.depth / 2 - 0.2);
    expect(BULL_WHEEL.radius).toBeCloseTo(CABLE_SPREAD, 5);
    for (const [name, rise] of Object.entries(RISE)) {
      const station = buildCableStation(rise);
      // On the line of the rope as it leaves the dock.
      const y = bullWheelHeight(rise);
      expect(y).toBeCloseTo(DOCK_FLOOR + CABIN_HANGER + rise * BULL_WHEEL.z, 5);
      const wheel = paintedIn(station, CABLE.wheel);
      for (const side of [-1, 1]) {
        const nearRope = wheel.filter((p) => Math.hypot(p.x - side * CABLE_SPREAD, p.z - BULL_WHEEL.z) < 0.25 && Math.abs(p.y - y) < 0.25);
        expect(nearRope.length, `the ${name} station's wheel where the ${side < 0 ? "left" : "right"} rope turns`).toBeGreaterThan(0);
        // Nothing else of the station is in the rope's way, from the wheel out past the front.
        const triangles = trianglesOf(station);
        for (const [dx, dy] of [[0, 0], [ROPE_RADIUS, 0], [-ROPE_RADIUS, 0], [0, ROPE_RADIUS], [0, -ROPE_RADIUS]]) {
          const from = new THREE.Vector3(side * CABLE_SPREAD + dx, y + dy + rise * 0.12, BULL_WHEEL.z + 0.12);
          const to = new THREE.Vector3(side * CABLE_SPREAD + dx, DOCK_FLOOR + CABIN_HANGER + dy + rise * 3, 3);
          const blocked = triangles.find((t) => pierces(from, to, t));
          expect(blocked && spot(blocked.a), `the ${name} station, in the way of the ${side < 0 ? "left" : "right"} rope`).toBeUndefined();
        }
      }
    }
  });

  it("stands on its own patch of ground, its roof high over everything", () => {
    for (const rise of Object.values(RISE)) {
      const station = buildCableStation(rise);
      expect(reach(station, (p) => p.y < 2.5)).toBeLessThan(CABLE_STATIONS[0].radius + 0.6);
      expect(reach(station)).toBeLessThan(CABLE_STATIONS[0].radius + 1.2);
      expect(bounds(station).max.y).toBeGreaterThan(DOCK_FLOOR + CABIN_HANGER + 0.4);
      expect(bounds(station).max.y).toBeLessThan(6);
      expect(triangles(station)).toBeLessThan(2000);
    }
  });
});

describe("how much the mountain's landmarks cost to draw", () => {
  it("adds up to no more than a well-filled world", () => {
    const all = [
      buildChalet(),
      buildCrag(),
      buildClimbLedge(),
      buildBellArch(),
      buildSummitBell(),
      buildHoldWall(Array.from({ length: CLIMB.rows * CLIMB.columns }, (_, i) => ({ row: Math.floor(i / CLIMB.columns), column: i % CLIMB.columns, letter: null }))),
      buildStartGate(),
      buildFinishArch(),
      ...FORK_MARKERS.map((marker) => buildForkMarker(marker.kind)),
      ...GROTTO_WALLS.map((_, i) => buildGrottoWall(i)),
      buildMeadowFence(),
      ...[...LOOKOUT, ...HAY].map((step) => (step.id.includes("hay") ? buildHayBale(step) : buildLookoutStone(step))),
      ...TRAMPOLINES.map((spec) => buildTrampoline(spec)),
      buildCairn(),
      buildNest(),
      buildLeafBed(),
      buildCabin(),
      buildCabin(),
      buildCabinGrip(),
      buildCabinGrip(),
      ...TOWERS.map(({ height }) => buildCableTower(height)),
      buildCableStation(RISE.bottom),
      buildCableStation(RISE.top),
    ];
    expect(all.reduce((sum, geometry) => sum + triangles(geometry), 0)).toBeLessThan(26000);
    // Every one of them is lit from the light of its own corners: nothing is painted black.
    for (const geometry of all) for (let i = 0; i < geometry.attributes.position.count; i += 7) expect(light(geometry, i)).toBeGreaterThan(0.05);
  });
});
