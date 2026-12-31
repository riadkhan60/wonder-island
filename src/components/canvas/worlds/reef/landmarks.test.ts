import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { bridgeDeckHeight } from "@/game/world/props";
import {
  ANCHOR,
  ARCH,
  ARCH_PILLARS,
  BRAIN_CORALS,
  CHEST,
  DEN,
  FINISH_FLAG,
  GANGPLANK,
  GIANT_ANEMONES,
  GIANT_CLAM,
  HELMET,
  HOME,
  MAST,
  NURSERY,
  NURSERY_PLACES,
  RINGS,
  SHIP,
  SHIP_DECK,
  STERN_DECK,
  TABLE_CORALS,
  VENTS,
} from "@/game/world/reef/layout";
import { STATIONS } from "@/game/world/reef/sites";
import { terrainHeight } from "@/game/world/reef/terrain";
import { topAt } from "../../lib/geometry";
import {
  ANCHOR_SOLID,
  ANEMONE_SIZE,
  ARCH_SOLID,
  buildAnchor,
  buildArch,
  buildBrainCoral,
  buildChest,
  buildDen,
  buildFinishFlag,
  buildGangplank,
  buildGiantAnemone,
  buildGiantClam,
  buildHelmet,
  buildHoop,
  buildNursery,
  buildShip,
  buildSubmarine,
  buildTableCoral,
  buildVent,
  CHEST_SOLID,
  CLAM_SOLID,
  CLAM_YAW,
  DEN_SOLID,
  FLAG_SOLID,
  HELMET_SOLID,
  SHIP_SOLID,
  SUB_SOLID,
  TABLE_SOLID,
  type SolidBox,
  type SolidPost,
} from "./landmarks";
import {
  BRAIN_TINTS,
  BRASS,
  DOORWAY,
  FLAG_CHECKS,
  HOOP,
  IRON,
  NURSERY_BED,
  PEARL_CLAM,
  SHELLS,
  STONE,
  SUB,
  TABLE_TINTS,
  TREASURE,
  VENT_ROCK,
  WRECK,
} from "./palette";

/** How tall Milo stands, ears aside. */
const MILO = (PLAYER.radius + PLAYER.halfHeight) * 2;

const triangles = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

/** Every corner of a model. */
function corners(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const positions = geometry.attributes.position;
  return Array.from({ length: positions.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, i));
}

const out = (point: THREE.Vector3) => Math.hypot(point.x, point.z);

/** The furthest any corner, of those that pass `where`, is from the upright line through the middle. */
function reach(geometry: THREE.BufferGeometry, where: (point: THREE.Vector3) => boolean = () => true): number {
  let furthest = 0;
  for (const point of corners(geometry)) if (where(point)) furthest = Math.max(furthest, out(point));
  return furthest;
}

const highest = (points: readonly THREE.Vector3[]) => Math.max(...points.map((p) => p.y));
const lowest = (points: readonly THREE.Vector3[]) => Math.min(...points.map((p) => p.y));

/** How many corners of a model take the instance's own colour, and how many move in the current. */
function traitsOf(geometry: THREE.BufferGeometry): { tinted: number; swaying: number; count: number } {
  const traits = geometry.attributes.traits;
  let tinted = 0;
  let swaying = 0;
  for (let i = 0; i < traits.count; i++) {
    if (traits.getX(i) > 0.5) tinted++;
    if (traits.getY(i) > 0) swaying++;
  }
  return { tinted, swaying, count: traits.count };
}

/** Every corner with how far it sways, and how bright it is painted before any tint. */
function cornersWithTraits(geometry: THREE.BufferGeometry): { at: THREE.Vector3; sway: number; light: number }[] {
  const traits = geometry.attributes.traits;
  const colors = geometry.attributes.color;
  return corners(geometry).map((at, i) => ({ at, sway: traits.getY(i), light: (colors.getX(i) + colors.getY(i) + colors.getZ(i)) / 3 }));
}

const sameColour = (colors: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number, colour: THREE.Color) =>
  Math.abs(colors.getX(i) - colour.r) < 0.004 && Math.abs(colors.getY(i) - colour.g) < 0.004 && Math.abs(colors.getZ(i) - colour.b) < 0.004;

/** The corners of a model painted in any of these colours. */
function paintedIn(geometry: THREE.BufferGeometry, ...hexes: readonly string[]): THREE.Vector3[] {
  const wanted = hexes.map((hex) => new THREE.Color(hex));
  const colors = geometry.attributes.color;
  return corners(geometry).filter((_, i) => wanted.some((colour) => sameColour(colors, i, colour)));
}

/** The corners painted anywhere on the blend from one colour to another, the way a gradient paints them. */
function paintedAlong(geometry: THREE.BufferGeometry, from: string, to: string): THREE.Vector3[] {
  const a = new THREE.Color(from).toArray();
  const b = new THREE.Color(to).toArray();
  // Read how far along the blend a corner is from the channel that changes most.
  let k = 0;
  for (let j = 1; j < 3; j++) if (Math.abs(b[j] - a[j]) > Math.abs(b[k] - a[k])) k = j;
  const colors = geometry.attributes.color;
  return corners(geometry).filter((_, i) => {
    const c = [colors.getX(i), colors.getY(i), colors.getZ(i)];
    const t = (c[k] - a[k]) / (b[k] - a[k]);
    if (t < -0.01 || t > 1.01) return false;
    return [0, 1, 2].every((j) => Math.abs(c[j] - (a[j] + (b[j] - a[j]) * t)) < 0.004);
  });
}

const middleOf = (points: readonly THREE.Vector3[]) => points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);

/** Everything painted is ready for the materials: coloured, with traits and normals. */
function expectPainted(geometry: THREE.BufferGeometry, name: string) {
  expect(geometry.attributes.color, name).toBeDefined();
  expect(geometry.attributes.traits, name).toBeDefined();
  expect(geometry.attributes.normal, name).toBeDefined();
  expect(geometry.attributes.color.count, name).toBe(geometry.attributes.position.count);
}

/** Whether a point is inside a box that stops Milo, turned the way the box is turned. */
function inBox(box: SolidBox, point: THREE.Vector3, slack = 0.02): boolean {
  const unturn = new THREE.Quaternion().setFromEuler(new THREE.Euler(box.pitch ?? 0, box.yaw ?? 0, 0)).invert();
  const local = point.clone().sub(new THREE.Vector3(...box.at)).applyQuaternion(unturn);
  return Math.abs(local.x) <= box.half[0] + slack && Math.abs(local.y) <= box.half[1] + slack && Math.abs(local.z) <= box.half[2] + slack;
}

/** The eight corners of a box that stops Milo, where they are in the model. */
function boxCorners(box: SolidBox): THREE.Vector3[] {
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(box.pitch ?? 0, box.yaw ?? 0, 0));
  const found: THREE.Vector3[] = [];
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      for (const z of [-1, 1]) {
        found.push(new THREE.Vector3(x * box.half[0], y * box.half[1], z * box.half[2]).applyQuaternion(turn).add(new THREE.Vector3(...box.at)));
      }
    }
  }
  return found;
}

/** Whether a point is inside an upright post that stops Milo. */
function inPost(post: SolidPost, point: THREE.Vector3, slack = 0.02): boolean {
  return Math.hypot(point.x - post.x, point.z - post.z) <= post.radius + slack && point.y >= post.from - slack && point.y <= post.to + slack;
}

/** Whether a point is inside an outline seen from above. */
function insideOutline(outline: readonly (readonly [number, number])[], x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, zi] = outline[i];
    const [xj, zj] = outline[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Whether an outline only ever turns one way, as the solid made from it must. */
function isConvex(outline: readonly (readonly [number, number])[]): boolean {
  let sign = 0;
  for (let i = 0; i < outline.length; i++) {
    const [ax, az] = outline[i];
    const [bx, bz] = outline[(i + 1) % outline.length];
    const [cx, cz] = outline[(i + 2) % outline.length];
    const turn = (bx - ax) * (cz - bz) - (bz - az) * (cx - bx);
    if (Math.abs(turn) < 1e-9) continue;
    if (sign === 0) sign = Math.sign(turn);
    else if (Math.sign(turn) !== sign) return false;
  }
  return true;
}

/** A point on the reef in the ship's own frame: its length runs along +z, from bow to stern, and its north side is +x. */
function toShip(x: number, z: number): { x: number; z: number } {
  const dx = x - SHIP.x;
  const dz = z - SHIP.z;
  const c = Math.cos(SHIP.yaw);
  const s = Math.sin(SHIP.yaw);
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

/** How high Milo walks on the main deck and on the stern deck, above the sand the ship lies on. */
const DECK = bridgeDeckHeight(SHIP_DECK, 0) - SHIP.y;
const STERN = bridgeDeckHeight(STERN_DECK, 0) - SHIP.y;

describe("the sunken ship", () => {
  const ship = buildShip();
  const hull = paintedAlong(ship, WRECK.hullDark, WRECK.hull);
  const mastAt = toShip(MAST.x, MAST.z);
  const head = toShip(GANGPLANK.x + (GANGPLANK.dirX * GANGPLANK.length) / 2, GANGPLANK.z + (GANGPLANK.dirZ * GANGPLANK.length) / 2);
  const deckAt = (z: number) => (z < SHIP.deckTo ? DECK : STERN);

  it("lies along its bed of sand from bow to stern, no wider than its decks, with its keel down in the sand", () => {
    expect(hull.length).toBeGreaterThan(0);
    const along = hull.map((p) => p.z);
    expect(Math.min(...along)).toBeGreaterThan(SHIP.bow - 0.05);
    expect(Math.min(...along)).toBeLessThan(SHIP.bow + 0.3);
    expect(Math.max(...along)).toBeLessThan(SHIP.sternTo + 0.05);
    expect(Math.max(...along)).toBeGreaterThan(SHIP.sternTo - 0.2);
    expect(Math.max(...hull.map((p) => Math.abs(p.x)))).toBeLessThan(SHIP.halfBeam + 0.2);
    expect(lowest(hull)).toBeLessThan(-0.2);
    expect(lowest(hull)).toBeGreaterThan(-1.2);
  });

  it("has its boards facing up, where Milo and the camera see them", () => {
    const normals = ship.attributes.normal;
    const colors = ship.attributes.color;
    const boards = [new THREE.Color(WRECK.deck), new THREE.Color(WRECK.deckDark)];
    let seen = 0;
    corners(ship).forEach((p, i) => {
      // The front of the stern deck, the step up from the main deck, is boards standing upright.
      if (Math.abs(p.z - SHIP.deckTo) < 0.05) return;
      if (Math.abs(p.y - deckAt(p.z)) > 0.01) return;
      if (!boards.some((colour) => sameColour(colors, i, colour))) return;
      seen++;
      expect(normals.getY(i), `${p.x}, ${p.z}`).toBeGreaterThan(0.9);
    });
    expect(seen).toBeGreaterThan(100);
  });

  it("comes to a point at its bow", () => {
    const bow = hull.filter((p) => p.z < SHIP.bow + 0.3);
    expect(bow.length).toBeGreaterThan(0);
    for (const p of bow) expect(Math.abs(p.x)).toBeLessThan(0.35);
  });

  it("has flat decks of boards exactly as high as the game says Milo walks, from one end to the other", () => {
    // The mast with its sail, and the ship's wheel, are in the way of a look straight down; everywhere else it is bare boards.
    const clear = (x: number, z: number) => Math.abs(z - mastAt.z) > 0.8 && !(Math.abs(x) < 0.8 && Math.abs(z - SHIP_SOLID.wheel.z) < 0.7);
    let looked = 0;
    for (let z = SHIP.deckFrom + 0.2; z < SHIP.sternTo - 0.2; z += 0.5) {
      // The step up to the stern deck.
      if (Math.abs(z - SHIP.deckTo) < 0.15) continue;
      for (const x of [-1.9, -1.2, -0.4, 0.4, 1.2, 1.9]) {
        if (!clear(x, z)) continue;
        expect(topAt(ship, x, z), `${x}, ${z}`).toBeCloseTo(deckAt(z), 2);
        looked++;
      }
    }
    expect(looked).toBeGreaterThan(100);
    expect(paintedIn(ship, WRECK.deck).length).toBeGreaterThan(0);
    expect(paintedIn(ship, WRECK.deckDark).length).toBeGreaterThan(0);
  });

  it("walls its decks in all round, but leaves a gap on the south side where the gangplank comes aboard", () => {
    expect(head.x).toBeCloseTo(-SHIP.halfBeam, 5);
    const walled = (p: THREE.Vector3) => SHIP_SOLID.walls.some((wall) => inBox(wall, p));
    const edge = SHIP.halfBeam - 0.08;
    const gap = GANGPLANK.width / 2 + 0.05;
    for (let z = SHIP.deckFrom; z <= SHIP.sternTo - 0.05; z += 0.25) {
      const y = deckAt(z) + 0.3;
      expect(walled(new THREE.Vector3(edge, y, z)), `north side at ${z}`).toBe(true);
      expect(walled(new THREE.Vector3(-edge, y, z)), `south side at ${z}`).toBe(Math.abs(z - head.z) >= gap);
    }
    for (let x = -SHIP.halfBeam + 0.1; x <= SHIP.halfBeam - 0.1; x += 0.25) {
      expect(walled(new THREE.Vector3(x, STERN + 0.3, SHIP.sternTo - 0.08)), `across the stern at ${x}`).toBe(true);
    }
    // Nothing stands in the gap, from the boards to well over Milo's head: not a wall, and nothing drawn either.
    for (let y = DECK + 0.05; y < DECK + MILO + 0.5; y += 0.1) {
      for (let z = head.z - GANGPLANK.width / 2; z <= head.z + GANGPLANK.width / 2; z += 0.1) expect(walled(new THREE.Vector3(-edge, y, z))).toBe(false);
    }
    const inGap = corners(ship).filter((p) => p.x < -SHIP.halfBeam + 0.5 && Math.abs(p.z - head.z) < GANGPLANK.width / 2 - 0.05 && p.y > DECK + 0.1 && p.y < DECK + MILO + 0.3);
    expect(inGap).toHaveLength(0);
    // Every wall comes up to a bunny's middle above the deck it stands on, with a golden rail along its top.
    for (const wall of SHIP_SOLID.walls) expect(wall.at[1] + wall.half[1]).toBeGreaterThanOrEqual(deckAt(wall.at[2]) + 0.5);
    const trim = paintedIn(ship, WRECK.trim).filter((p) => p.y > DECK + 0.4);
    expect(trim.some((p) => p.x > SHIP.halfBeam - 0.4)).toBe(true);
    expect(trim.some((p) => p.x < -SHIP.halfBeam + 0.4)).toBe(true);
  });

  it("is held up where its decks are: a hull as high as the main deck, and a box under the stern deck", () => {
    const { outline, top, bottom } = SHIP_SOLID.hull;
    expect(top).toBeCloseTo(DECK, 5);
    expect(bottom).toBeLessThan(0);
    expect(isConvex(outline)).toBe(true);
    // The solid fills the whole deck and stays inside the drawn hull.
    for (let z = SHIP.deckFrom; z <= SHIP.sternTo; z += 0.5) {
      for (const x of [-SHIP.halfBeam + 0.2, 0, SHIP.halfBeam - 0.2]) expect(insideOutline(outline, x, z), `${x}, ${z}`).toBe(true);
    }
    for (const [x, z] of outline) {
      expect(z).toBeGreaterThanOrEqual(SHIP.bow - 0.05);
      expect(z).toBeLessThanOrEqual(SHIP.sternTo + 0.05);
      const beside = hull.filter((p) => Math.abs(p.z - z) < 0.3 && p.y > DECK - 0.6);
      expect(beside.length, `${x}, ${z}`).toBeGreaterThan(0);
      expect(Math.abs(x), `${x}, ${z}`).toBeLessThanOrEqual(Math.max(...beside.map((p) => Math.abs(p.x))) + 0.05);
    }
    const stern = SHIP_SOLID.stern;
    expect(stern.at[1] + stern.half[1]).toBeCloseTo(STERN, 5);
    expect(stern.at[1] - stern.half[1]).toBeLessThanOrEqual(DECK);
    expect(stern.at[2] - stern.half[2]).toBeGreaterThanOrEqual(SHIP.deckTo - 0.02);
    for (let z = SHIP.deckTo + 0.05; z <= SHIP.sternTo - 0.05; z += 0.25) {
      for (const x of [-SHIP.halfBeam + 0.2, 0, SHIP.halfBeam - 0.2]) expect(inBox(stern, new THREE.Vector3(x, STERN - 0.1, z)), `${x}, ${z}`).toBe(true);
    }
  });

  it("keeps its mast where the layout puts it, as tall as the layout says, with a lookout's basket near the top", () => {
    const fromMast = (p: THREE.Vector3) => Math.hypot(p.x - mastAt.x, p.z - mastAt.z);
    const pole = paintedIn(ship, WRECK.mast).filter((p) => fromMast(p) <= MAST.radius + 0.03);
    expect(pole.length).toBeGreaterThan(0);
    expect(highest(pole)).toBeCloseTo(MAST.height, 1);
    expect(lowest(pole)).toBeLessThanOrEqual(DECK + 0.05);
    expect(Math.max(...pole.map(fromMast))).toBeGreaterThan(MAST.radius * 0.85);
    const { mast, nest } = SHIP_SOLID;
    expect(mast.x).toBeCloseTo(mastAt.x, 5);
    expect(mast.z).toBeCloseTo(mastAt.z, 5);
    expect(mast.radius).toBe(MAST.radius);
    expect(mast.from).toBeLessThanOrEqual(DECK);
    expect(mast.to).toBeLessThanOrEqual(MAST.height);
    expect(mast.to).toBeGreaterThan(MAST.height - 0.3);
    const basket = corners(ship).filter((p) => fromMast(p) < 1.2 && fromMast(p) > MAST.radius + 0.2 && Math.abs(p.y - MAST.nest) < 0.6);
    expect(basket.length).toBeGreaterThan(0);
    expect(nest.x).toBeCloseTo(mastAt.x, 5);
    expect(nest.z).toBeCloseTo(mastAt.z, 5);
    expect(nest.to).toBeCloseTo(MAST.nest, 1);
    expect(nest.radius).toBeGreaterThan(MAST.radius + 0.3);
    expect(nest.radius).toBeLessThanOrEqual(Math.max(...basket.map(fromMast)) + 0.02);
  });

  it("flies a pale, tattered sail from its yard, high over Milo's head on the deck", () => {
    const sail = paintedIn(ship, WRECK.sail, WRECK.sailShade);
    expect(sail.length).toBeGreaterThan(0);
    expect(lowest(sail)).toBeGreaterThan(DECK + MILO + 0.2);
    expect(highest(sail)).toBeLessThan(MAST.nest);
    expect(Math.max(...sail.map((p) => p.x)) - Math.min(...sail.map((p) => p.x))).toBeGreaterThan(SHIP.halfBeam);
    // Its foot is ragged: down each line of cloth it ends at a different height.
    const foot = new Map<number, number>();
    for (const p of sail) {
      const column = Math.round(p.x * 20);
      foot.set(column, Math.min(foot.get(column) ?? Infinity, p.y));
    }
    const ends = [...foot.values()];
    expect(Math.max(...ends) - Math.min(...ends)).toBeGreaterThan(0.25);
  });

  it("shows a dark hole in its side towards the trail, and round portholes along both sides", () => {
    const hole = paintedIn(ship, WRECK.hole);
    expect(hole.length).toBeGreaterThan(0);
    for (const p of hole) {
      expect(p.x).toBeLessThan(-SHIP.halfBeam + 0.6);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(DECK - 0.3);
    }
    const glass = paintedIn(ship, WRECK.glass);
    expect(glass.some((p) => p.x > SHIP.halfBeam - 0.3)).toBe(true);
    expect(glass.some((p) => p.x < -SHIP.halfBeam + 0.3)).toBe(true);
  });

  it("has a ship's wheel to steer by on the stern deck, which Milo bumps into", () => {
    const wheel = SHIP_SOLID.wheel;
    expect(wheel.z).toBeGreaterThan(SHIP.deckTo + 0.8);
    expect(wheel.z).toBeLessThan(SHIP.sternTo - 0.8);
    expect(wheel.from).toBeLessThanOrEqual(STERN);
    const brass = paintedIn(ship, WRECK.brass).filter((p) => p.z > SHIP.deckTo && p.y > STERN);
    expect(brass.length).toBeGreaterThan(0);
    const hub = middleOf(brass);
    expect(Math.hypot(hub.x - wheel.x, hub.z - wheel.z)).toBeLessThan(0.3);
    expect(hub.y).toBeGreaterThan(STERN + 0.5);
    expect(hub.y).toBeLessThan(wheel.to + 0.6);
  });

  it("has weed growing up its sides from the sand", () => {
    const weed = paintedIn(ship, WRECK.weed);
    expect(weed.some((p) => p.x > 1.5)).toBe(true);
    expect(weed.some((p) => p.x < -1.5)).toBe(true);
    expect(lowest(weed)).toBeLessThan(0.1);
    expect(highest(weed)).toBeLessThan(DECK - 0.5);
  });
});

describe("the gangplank", () => {
  const plank = buildGangplank(GANGPLANK);

  it("is a board from the sand up to the deck, its top just where the game says Milo walks", () => {
    for (let s = -GANGPLANK.length / 2 + 0.2; s <= GANGPLANK.length / 2 - 0.2; s += 0.2) {
      const top = topAt(plank, 0, s)!;
      expect(top, `at ${s}`).toBeGreaterThan(bridgeDeckHeight(GANGPLANK, s) - 0.01);
      expect(top, `at ${s}`).toBeLessThan(bridgeDeckHeight(GANGPLANK, s) + 0.06);
    }
    expect(bounds(plank).min.y).toBeLessThan(GANGPLANK.startHeight);
  });

  it("has a rail on each side, where the bridge's rails stop Milo and no higher than they reach", () => {
    const railX = GANGPLANK.width / 2 - 0.14;
    for (const side of [-1, 1]) {
      const rail = corners(plank).filter((p) => Math.abs(p.x - side * railX) < 0.15 && p.y > bridgeDeckHeight(GANGPLANK, p.z) + 0.5);
      expect(rail.length, `side ${side}`).toBeGreaterThan(0);
      for (const p of rail) expect(p.y).toBeLessThan(bridgeDeckHeight(GANGPLANK, p.z) + 1.2);
    }
  });

  it("stays within its own length and width, in the ship's old wood", () => {
    const box = bounds(plank);
    expect(box.max.x).toBeLessThanOrEqual(GANGPLANK.width / 2 + 0.1);
    expect(box.min.x).toBeGreaterThanOrEqual(-GANGPLANK.width / 2 - 0.1);
    expect(box.max.z).toBeLessThanOrEqual(GANGPLANK.length / 2 + 0.1);
    expect(box.min.z).toBeGreaterThanOrEqual(-GANGPLANK.length / 2 - 0.3);
    expect(paintedIn(plank, WRECK.deck, WRECK.deckDark).length).toBeGreaterThan(0);
  });
});

describe("Milo's submarine", () => {
  const sub = buildSubmarine();
  const box = bounds(sub);
  const body = paintedIn(sub, SUB.body, SUB.bodyShade);
  const along = Math.max(...body.map((p) => Math.abs(p.x)));
  const across = Math.max(...body.map((p) => Math.abs(p.z)));

  it("fits its place and rests on the sand, as tall as a house with its periscope up", () => {
    expect(reach(sub)).toBeLessThanOrEqual(HOME.radius);
    expect(box.min.y).toBeLessThan(0.02);
    expect(box.min.y).toBeGreaterThan(-0.5);
    expect(box.max.y).toBeGreaterThan(3.2);
    expect(box.max.y).toBeLessThan(5);
  });

  it("lies long from nose to tail across the front of its place, sunshine yellow", () => {
    expect(body.length).toBeGreaterThan(0);
    expect(along).toBeGreaterThan(across * 1.5);
  });

  it("has its darker belly under one straight line from nose to tail", () => {
    const round = (p: THREE.Vector3) => Math.atan2(p.y - SUB_SOLID.body.y, Math.abs(p.z));
    // Not the very tips of the pill, where all the lines come together.
    const [upper, belly] = [SUB.body, SUB.bodyShade].map((hex) => paintedIn(sub, hex).filter((p) => Math.abs(p.z) > 0.1 && p.y < SUB_SOLID.body.y));
    expect(belly.length).toBeGreaterThan(20);
    for (const p of belly) expect(round(p)).toBeLessThan(-Math.PI / 8 + 0.01);
    for (const p of upper) expect(round(p)).toBeGreaterThan(-Math.PI / 8 - 0.01);
  });

  it("has a round door at the front, low enough for a bunny, with a ramp up to it", () => {
    const door = paintedIn(sub, SUB.door, SUB.doorDark);
    expect(door.length).toBeGreaterThan(0);
    const middle = middleOf(door);
    expect(Math.abs(middle.x)).toBeLessThan(0.6);
    expect(middle.z).toBeGreaterThan(SUB_SOLID.body.radius * 0.8);
    expect(lowest(door)).toBeLessThan(1.1);
    expect(highest(door)).toBeGreaterThan(1.6);
    const ramp = SUB_SOLID.ramp;
    // Low enough to walk up without a hop, from the sand in front up to the side of the boat.
    expect(ramp.at[1] + ramp.half[1]).toBeLessThanOrEqual(0.4);
    expect(ramp.at[2] + ramp.half[2]).toBeLessThanOrEqual(HOME.radius);
    expect(ramp.at[2] - ramp.half[2]).toBeLessThanOrEqual(SUB_SOLID.body.radius + 0.1);
    expect(Math.abs(ramp.at[0] - middle.x)).toBeLessThan(0.2);
  });

  it("has round windows along both sides and a stripe round its middle", () => {
    const glass = paintedIn(sub, SUB.window, SUB.windowShine);
    expect(glass.some((p) => p.z > 0.6)).toBe(true);
    expect(glass.some((p) => p.z < -0.6)).toBe(true);
    for (const p of glass) expect(p.y).toBeGreaterThan(1);
    expect(paintedIn(sub, SUB.stripe).length).toBeGreaterThan(0);
  });

  it("has a tower on top with a periscope, and a propeller at its tail", () => {
    const top = corners(sub).filter((p) => p.y > box.max.y - 0.3);
    expect(Math.abs(middleOf(top).z)).toBeLessThan(0.5);
    const beyond = corners(sub).filter((p) => Math.abs(p.x) > along + 0.05);
    expect(beyond.length).toBeGreaterThan(0);
    expect(beyond.every((p) => Math.sign(p.x) === Math.sign(beyond[0].x))).toBe(true);
  });

  it("stops Milo at its body, its tower and its ramp, never in thin air", () => {
    const { radius, halfLength, y } = SUB_SOLID.body;
    expect(radius).toBeLessThanOrEqual(across + 0.02);
    expect(radius).toBeGreaterThan(across * 0.85);
    expect(halfLength + radius).toBeLessThanOrEqual(along + 0.02);
    expect(halfLength + radius).toBeGreaterThan(along * 0.85);
    // It rests on its skids, clear of the sand.
    expect(y - radius).toBeGreaterThan(0);
    const tower = SUB_SOLID.tower;
    expect(tower.at[1] + tower.half[1]).toBeLessThanOrEqual(box.max.y);
    expect(tower.at[1] - tower.half[1]).toBeLessThanOrEqual(y + radius);
    for (const p of boxCorners(tower)) expect(Math.hypot(p.x, p.z)).toBeLessThan(HOME.radius);
  });
});

describe("the table corals", () => {
  it("each have a flat top exactly as high as their step, and as wide", () => {
    TABLE_CORALS.forEach((step, i) => {
      const coral = buildTableCoral(step, i);
      for (let r = 0; r <= step.radius * 0.9; r += 0.3) {
        for (let a = 0; a < Math.PI * 2; a += 0.7) expect(topAt(coral, Math.cos(a) * r, Math.sin(a) * r), step.id).toBeCloseTo(step.height, 2);
      }
      const top = corners(coral).filter((p) => p.y > step.height - 0.05);
      expect(Math.max(...top.map(out))).toBeLessThanOrEqual(step.radius + 0.02);
      expect(Math.max(...top.map(out))).toBeGreaterThan(step.radius * 0.95);
      expect(bounds(coral).max.y).toBeCloseTo(step.height, 3);
      expect(bounds(coral).min.y).toBeLessThan(0);
      // The plate is as thick as what stops Milo there.
      const rim = corners(coral).filter((p) => out(p) > step.radius * 0.8);
      expect(lowest(rim)).toBeCloseTo(step.height - TABLE_SOLID.plate, 1);
    });
  });

  it("stand on a slender stem, so the plate overhangs it all round by more than Milo is wide", () => {
    TABLE_CORALS.forEach((step, i) => {
      const coral = buildTableCoral(step, i);
      const stem = corners(coral).filter((p) => p.y > 0.3 && p.y < step.height - TABLE_SOLID.plate - 0.45);
      expect(stem.length, step.id).toBeGreaterThan(0);
      const thickest = Math.max(...stem.map(out));
      expect(step.radius - thickest).toBeGreaterThan(PLAYER.radius * 2);
      expect(TABLE_SOLID.stemRadius).toBeLessThanOrEqual(thickest + 0.02);
      expect(TABLE_SOLID.stemRadius).toBeGreaterThan(0.25);
    });
  });

  it("are each a colour of their own, paler on top", () => {
    TABLE_CORALS.forEach((step, i) => {
      const coral = buildTableCoral(step, i);
      const top = paintedIn(coral, TABLE_TINTS[i].top);
      expect(top.length, step.id).toBeGreaterThan(0);
      for (const p of top) expect(p.y).toBeGreaterThan(step.height - 0.05);
      expect(paintedIn(coral, TABLE_TINTS[i].side).length, step.id).toBeGreaterThan(0);
    });
  });
});

describe("the giant clam", () => {
  const clam = buildGiantClam(GIANT_CLAM);
  const shell = paintedIn(clam, PEARL_CLAM.shell, PEARL_CLAM.shellDark, PEARL_CLAM.lip);

  it("is as wide as its step, with its rim as high as the step", () => {
    const low = shell.filter((p) => p.y < GIANT_CLAM.height + 0.1);
    expect(Math.max(...low.map(out))).toBeLessThanOrEqual(GIANT_CLAM.radius + 0.05);
    expect(Math.max(...low.map(out))).toBeGreaterThan(GIANT_CLAM.radius * 0.9);
    const lip = paintedIn(clam, PEARL_CLAM.lip).filter((p) => p.z > 0);
    expect(lip.length).toBeGreaterThan(0);
    for (const p of lip) expect(Math.abs(p.y - GIANT_CLAM.height)).toBeLessThan(0.08);
    expect(bounds(clam).min.y).toBeLessThan(0);
  });

  it("is soft and pink inside, level with its rim, so Milo can stand anywhere on it in front of its lid", () => {
    for (let r = 0.7; r < GIANT_CLAM.radius * 0.85; r += 0.25) {
      for (let a = 0; a < Math.PI * 2; a += 0.5) {
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (z < -0.6) continue;
        const top = topAt(clam, x, z)!;
        expect(top, `${x}, ${z}`).toBeGreaterThan(GIANT_CLAM.height - 0.12);
        expect(top, `${x}, ${z}`).toBeLessThan(GIANT_CLAM.height + 0.03);
      }
    }
    expect(paintedIn(clam, PEARL_CLAM.inside).length).toBeGreaterThan(0);
  });

  it("holds a big pearl in the middle, resting on its soft inside", () => {
    const pearl = paintedIn(clam, PEARL_CLAM.pearl, PEARL_CLAM.pearlShade);
    expect(pearl.length).toBeGreaterThan(0);
    const middle = middleOf(pearl);
    expect(Math.hypot(middle.x, middle.z)).toBeLessThan(0.1);
    expect(lowest(pearl)).toBeGreaterThan(GIANT_CLAM.height - 0.15);
    expect((highest(pearl) - lowest(pearl)) / 2).toBeCloseTo(CLAM_SOLID.pearl.radius, 1);
    expect(CLAM_SOLID.pearl.y).toBeCloseTo(middle.y, 1);
  });

  it("stands its lid wide open at the back, so it faces Simon with its way in wide open", () => {
    const lid = shell.filter((p) => p.y > GIANT_CLAM.height + 0.3);
    expect(lid.length).toBeGreaterThan(0);
    for (const p of lid) expect(p.z).toBeLessThan(-GIANT_CLAM.radius * 0.6);
    expect(highest(lid)).toBeGreaterThan(3);
    const facing = new THREE.Vector3(Math.sin(CLAM_YAW), 0, Math.cos(CLAM_YAW));
    const toSimon = new THREE.Vector3(STATIONS.simon.x - GIANT_CLAM.x, 0, STATIONS.simon.z - GIANT_CLAM.z).normalize();
    expect(facing.dot(toSimon)).toBeGreaterThan(0.99);
    // What stops Milo at the lid lies along it, behind the opening.
    const box = CLAM_SOLID.lid;
    expect(inBox(box, middleOf(lid), 0.5)).toBe(true);
    for (const p of boxCorners(box)) {
      expect(p.z).toBeLessThan(-GIANT_CLAM.radius * 0.55);
      expect(p.y).toBeLessThan(highest(lid) + 0.2);
    }
  });
});

describe("the bubble vents", () => {
  it("are low rings of rock with their top where Milo lands, no wider than their cap", () => {
    for (const spec of VENTS) {
      const vent = buildVent(spec);
      expect(bounds(vent).max.y, spec.id).toBeGreaterThan(spec.capHeight - 0.08);
      expect(bounds(vent).max.y, spec.id).toBeLessThan(spec.capHeight + 0.12);
      expect(reach(vent), spec.id).toBeLessThanOrEqual(spec.capRadius * 1.15);
      expect(reach(vent), spec.id).toBeGreaterThan(spec.capRadius * 0.95);
      expect(bounds(vent).min.y, spec.id).toBeLessThan(0);
    }
  });

  it("have a dark mouth in the middle where the bubbles come out", () => {
    const spec = VENTS[0];
    const vent = buildVent(spec);
    const mouth = paintedIn(vent, VENT_ROCK.mouth);
    expect(mouth.length).toBeGreaterThan(0);
    for (const p of mouth) expect(out(p)).toBeLessThan(spec.capRadius * 0.6);
    expect(topAt(vent, 0, 0)!).toBeLessThan(spec.capHeight - 0.25);
  });

  it("are each a little different, as rocks are", () => {
    const a = corners(buildVent(VENTS[0]));
    const b = corners(buildVent(VENTS[1]));
    expect(a.length).toBe(b.length);
    expect(a.some((p, i) => p.distanceTo(b[i]) > 0.02)).toBe(true);
  });
});

describe("the hoops over the trail", () => {
  it("are rings Milo swims through: wide open in the middle, and turned to face along the trail", () => {
    for (const ring of RINGS) {
      const hoop = buildHoop(ring);
      const weave = paintedIn(hoop, HOOP.weave, HOOP.weaveDark);
      expect(weave.length, ring.id).toBeGreaterThan(0);
      for (const p of weave) expect(Math.abs(p.z)).toBeLessThan(0.3);
      expect(Math.max(...weave.map((p) => p.x))).toBeGreaterThan(ring.radius);
      expect(Math.min(...weave.map((p) => p.y))).toBeLessThan(-ring.radius);
      // Nothing at all in the opening.
      for (const p of corners(hoop)) if (Math.abs(p.z) < 0.3) expect(Math.hypot(p.x, p.y), ring.id).toBeGreaterThanOrEqual(ring.radius * 0.95);
    }
  });

  it("float with an orange float on top, tied by a line to the sand below", () => {
    for (const ring of RINGS) {
      const hoop = buildHoop(ring);
      const hover = ring.y - terrainHeight(ring.x, ring.z);
      const float = paintedIn(hoop, HOOP.float);
      expect(float.length, ring.id).toBeGreaterThan(0);
      expect(lowest(float), ring.id).toBeGreaterThan(ring.radius);
      const line = paintedIn(hoop, HOOP.line);
      expect(line.length, ring.id).toBeGreaterThan(0);
      expect(lowest(line), ring.id).toBeLessThan(-hover + 0.05);
      expect(lowest(line), ring.id).toBeGreaterThan(-hover - 0.4);
    }
  });
});

describe("the stone arch", () => {
  const arch = buildArch();
  const inner = ARCH.span / 2 - ARCH.pillarRadius;

  it("stands on two legs where the layout puts them, reaching down into the sand where it dips", () => {
    for (const side of [-1, 1]) {
      const legX = (side * ARCH.span) / 2;
      const leg = corners(arch).filter((p) => p.y < ARCH.height - 1 && Math.sign(p.x) === side);
      expect(leg.length).toBeGreaterThan(0);
      const middle = middleOf(leg);
      expect(Math.abs(middle.x - legX)).toBeLessThan(0.4);
      expect(Math.abs(middle.z)).toBeLessThan(0.4);
      expect(Math.max(...leg.map((p) => Math.hypot(p.x - legX, p.z)))).toBeLessThan(ARCH.pillarRadius * 1.25);
      const pillar = ARCH_PILLARS[side < 0 ? 0 : 1];
      expect(lowest(leg)).toBeLessThan(Math.min(0, pillar.y - ARCH.y) - 0.2);
    }
  });

  it("leaves the way through wide open, under a span as high as the layout says", () => {
    for (const p of corners(arch)) if (Math.abs(p.x) < inner - 0.1) expect(p.y, `${p.x}, ${p.z}`).toBeGreaterThan(ARCH.height - 0.05);
    const span = corners(arch).filter((p) => Math.abs(p.x) < inner);
    expect(lowest(span)).toBeLessThan(ARCH.height + 0.1);
    expect(highest(span)).toBeGreaterThan(ARCH.height + ARCH.thickness - 0.3);
    expect(highest(span)).toBeLessThan(ARCH.height + ARCH.thickness + 0.3);
  });

  it("has moss along its top", () => {
    const moss = paintedIn(arch, STONE.moss);
    expect(moss.length).toBeGreaterThan(0);
    for (const p of moss) expect(p.y).toBeGreaterThan(ARCH.height + ARCH.thickness * 0.5);
  });

  it("stops Milo at its legs and its span, and nowhere in the way through", () => {
    expect(ARCH_SOLID.pillars).toHaveLength(2);
    ARCH_SOLID.pillars.forEach((post, i) => {
      expect(post.x).toBeCloseTo(((i === 0 ? -1 : 1) * ARCH.span) / 2, 5);
      expect(post.z).toBe(0);
      expect(post.radius).toBeLessThanOrEqual(ARCH.pillarRadius);
      expect(post.radius).toBeGreaterThan(ARCH.pillarRadius * 0.8);
      expect(post.to).toBeGreaterThanOrEqual(ARCH.height);
      expect(post.from).toBeLessThan(Math.min(0, ARCH_PILLARS[i].y - ARCH.y));
    });
    const { span } = ARCH_SOLID;
    expect(span.at[1] - span.half[1]).toBeCloseTo(ARCH.height, 1);
    expect(span.at[1] + span.half[1]).toBeLessThanOrEqual(ARCH.height + ARCH.thickness + 0.05);
    for (let y = 0.2; y < ARCH.height - MILO; y += 0.3) {
      for (let z = -2; z <= 2; z += 0.5) {
        for (const x of [-0.4, 0, 0.4]) {
          const p = new THREE.Vector3(x, y, z);
          expect(inBox(span, p) || ARCH_SOLID.pillars.some((post) => inPost(post, p))).toBe(false);
        }
      }
    }
  });
});

describe("the old anchor", () => {
  const anchor = buildAnchor();
  const box = bounds(anchor);

  it("lies in its patch of sand in dark iron, spotted with rust, taller than Milo", () => {
    expect(reach(anchor)).toBeLessThanOrEqual(ANCHOR.radius);
    expect(box.max.y).toBeGreaterThan(MILO * 1.4);
    expect(box.max.y).toBeLessThan(3.5);
    expect(box.min.y).toBeLessThan(0);
    expect(paintedIn(anchor, IRON.iron, IRON.ironDark, IRON.chain).length).toBeGreaterThan(corners(anchor).length * 0.5);
    expect(paintedIn(anchor, IRON.rust).length).toBeGreaterThan(0);
  });

  it("has two arms at its foot, one reaching out each way, and leans back with its ring up in the water", () => {
    const foot = corners(anchor).filter((p) => p.y < box.max.y * 0.35);
    expect(Math.max(...foot.map((p) => p.x))).toBeGreaterThan(0.7);
    expect(Math.min(...foot.map((p) => p.x))).toBeLessThan(-0.7);
    const top = corners(anchor).filter((p) => p.y > box.max.y - 0.5);
    expect(middleOf(top).z).toBeLessThan(-0.3);
  });

  it("shows its arms or the bar across its top from every side, and never looks like a plain stick", () => {
    // As on a real anchor, the bar at the top crosses at right angles to the arms, so one or the other is always across the view.
    const foot = corners(anchor).filter((p) => p.y < box.max.y * 0.35);
    const head = corners(anchor).filter((p) => p.y > box.max.y * 0.55 && p.y < box.max.y - 0.6);
    /** How wide some of it looks, from side to side, seen from the direction (sin a, 0, cos a). */
    const across = (points: THREE.Vector3[], a: number) => {
      const side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
      const d = points.map((p) => p.dot(side));
      return Math.max(...d) - Math.min(...d);
    };
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8;
      expect(Math.max(across(foot, a), across(head, a)), `seen from ${a.toFixed(2)}`).toBeGreaterThan(0.9);
    }
  });

  it("trails an iron chain from its ring down to the sand, the surest sign of an anchor from any side", () => {
    const chain = paintedIn(anchor, IRON.chain);
    expect(chain.length).toBeGreaterThan(0);
    // It hangs from the ring at the top...
    expect(highest(chain)).toBeGreaterThan(box.max.y - 0.7);
    // ...all the way down to the sand, where it lies a little way out from the anchor's foot.
    const onSand = chain.filter((p) => p.y < 0.2);
    expect(onSand.length).toBeGreaterThan(0);
    expect(Math.max(...onSand.map(out))).toBeGreaterThan(0.8);
    expect(lowest(chain)).toBeGreaterThan(-0.15);
  });

  it("stops Milo along its shank and across its arms", () => {
    const { shank, arms } = ANCHOR_SOLID;
    expect(shank.from[1]).toBeLessThan(0.6);
    expect(shank.to[1]).toBeLessThan(box.max.y);
    expect(shank.to[1]).toBeGreaterThan(box.max.y * 0.6);
    expect(shank.to[2]).toBeLessThan(-0.2);
    expect(shank.radius).toBeLessThan(0.35);
    for (const end of [shank.from, shank.to]) expect(Math.hypot(end[0], end[2])).toBeLessThan(ANCHOR.radius);
    const foot = corners(anchor).filter((p) => p.y < box.max.y * 0.35);
    expect(arms.half[0]).toBeLessThanOrEqual(Math.max(...foot.map((p) => Math.abs(p.x))) + 0.02);
    expect(arms.at[1] + arms.half[1]).toBeLessThan(box.max.y * 0.45);
  });
});

describe("the treasure chest", () => {
  const chest = buildChest();
  const wood = paintedIn(chest, TREASURE.wood, TREASURE.woodDark);
  const boxTop = CHEST_SOLID.at[1] + CHEST_SOLID.half[1];

  it("sits in its patch of sand, its lid standing open at the back over a heap of gold with a pink gem on top", () => {
    expect(reach(chest)).toBeLessThanOrEqual(CHEST.radius);
    const gold = paintedIn(chest, TREASURE.gold, TREASURE.goldDark);
    expect(gold.length).toBeGreaterThan(0);
    const gem = paintedIn(chest, TREASURE.gem);
    expect(gem.length).toBeGreaterThan(0);
    expect(highest(gem)).toBeGreaterThan(boxTop);
    expect(paintedIn(chest, TREASURE.band).length).toBeGreaterThan(0);
    const lid = wood.filter((p) => p.y > boxTop + 0.3);
    expect(lid.length).toBeGreaterThan(0);
    for (const p of lid) expect(p.z).toBeLessThan(0);
  });

  it("has spilled a few coins on the sand in front", () => {
    const coins = paintedIn(chest, TREASURE.gold, TREASURE.goldDark).filter((p) => p.z > CHEST_SOLID.at[2] + CHEST_SOLID.half[2] && p.y < 0.2);
    expect(coins.length).toBeGreaterThan(0);
  });

  it("stops Milo at the box, which is no bigger than the chest's wood", () => {
    const body = wood.filter((p) => p.y <= boxTop + 0.05);
    expect(CHEST_SOLID.half[0]).toBeLessThanOrEqual(Math.max(...body.map((p) => Math.abs(p.x))) + 0.02);
    expect(CHEST_SOLID.half[2]).toBeLessThanOrEqual(Math.max(...body.map((p) => Math.abs(p.z))) + 0.02);
    expect(boxTop).toBeLessThanOrEqual(highest(body) + 0.02);
    expect(CHEST_SOLID.at[1] - CHEST_SOLID.half[1]).toBeLessThan(0);
  });
});

describe("the old diving helmet", () => {
  const helmet = buildHelmet();

  it("is as tall as Milo and fits its patch of sand", () => {
    expect(bounds(helmet).max.y).toBeGreaterThan(MILO - 0.1);
    expect(bounds(helmet).max.y).toBeLessThan(MILO + 0.35);
    expect(reach(helmet)).toBeLessThanOrEqual(HELMET.radius);
    expect(bounds(helmet).min.y).toBeLessThan(0);
  });

  it("is brass, with round windows of glass at the front and on both sides, and none at the back", () => {
    expect(paintedIn(helmet, BRASS.brass, BRASS.brassDark).length).toBeGreaterThan(0);
    const glass = paintedIn(helmet, BRASS.glass, BRASS.glassShine);
    expect(glass.filter((p) => p.z > 0.3 && Math.abs(p.x) < 0.3).length).toBeGreaterThan(0);
    expect(glass.filter((p) => p.x < -0.3).length).toBeGreaterThan(0);
    expect(glass.filter((p) => p.x > 0.3).length).toBeGreaterThan(0);
    expect(glass.filter((p) => p.z < -0.2)).toHaveLength(0);
    expect(paintedIn(helmet, BRASS.bolt).length).toBeGreaterThan(0);
  });

  it("stops Milo where it stands, no wider or taller than it", () => {
    expect(HELMET_SOLID.to).toBeLessThanOrEqual(bounds(helmet).max.y);
    expect(HELMET_SOLID.radius).toBeLessThanOrEqual(reach(helmet));
    expect(HELMET_SOLID.radius).toBeGreaterThan(reach(helmet) * 0.7);
    expect(HELMET_SOLID.from).toBeLessThan(0);
  });
});

describe("the brain corals", () => {
  it("are each as tall and as wide as the layout says, in a colour of their own", () => {
    BRAIN_CORALS.forEach((spec, i) => {
      const coral = buildBrainCoral(spec, i);
      expect(bounds(coral).max.y, spec.id).toBeCloseTo(spec.height, 1);
      expect(reach(coral), spec.id).toBeLessThanOrEqual(spec.radius + 0.02);
      expect(reach(coral), spec.id).toBeGreaterThan(spec.radius * 0.9);
      expect(bounds(coral).min.y, spec.id).toBeLessThan(0);
      expect(paintedIn(coral, BRAIN_TINTS[i]).length, spec.id).toBeGreaterThan(0);
    });
  });

  it("have soft edges to their grooves: a corner has one colour, whichever face it belongs to", () => {
    const coral = buildBrainCoral(BRAIN_CORALS[0], 0);
    const colors = coral.attributes.color;
    const seen = new Map<string, number>();
    corners(coral).forEach((p, i) => {
      const key = [p.x, p.y, p.z].map((v) => v.toFixed(3)).join();
      const before = seen.get(key);
      if (before !== undefined) expect(colors.getX(i)).toBeCloseTo(colors.getX(before), 3);
      else seen.set(key, i);
    });
    // Between ridge and groove there are shades of both.
    expect(new Set(Array.from({ length: colors.count }, (_, i) => colors.getX(i).toFixed(2))).size).toBeGreaterThan(5);
  });

  it("are grooved like a walnut: dark grooves sunk between pale ridges, all over", () => {
    const spec = BRAIN_CORALS[0];
    const coral = buildBrainCoral(spec, 0);
    const ridge = new THREE.Color(BRAIN_TINTS[0]);
    const colors = coral.attributes.color;
    const middle = new THREE.Vector3(0, spec.height / 2, 0);
    // How far out a corner is, against the round shape the coral is drawn on.
    const swell = (p: THREE.Vector3) => Math.hypot(p.x / spec.radius, (p.y - middle.y) / (spec.height / 2), p.z / spec.radius);
    const above = corners(coral)
      .map((at, i) => ({ at, i }))
      .filter(({ at }) => at.y > spec.height * 0.3);
    const ridges = above.filter(({ i }) => sameColour(colors, i, ridge));
    const grooves = above.filter(({ i }) => !sameColour(colors, i, ridge));
    expect(grooves.length / above.length).toBeGreaterThan(0.2);
    expect(grooves.length / above.length).toBeLessThan(0.65);
    for (const { i } of grooves) expect(colors.getX(i) + colors.getY(i) + colors.getZ(i)).toBeLessThan((ridge.r + ridge.g + ridge.b) * 0.9);
    const mean = (list: { at: THREE.Vector3 }[]) => list.reduce((sum, { at }) => sum + swell(at), 0) / list.length;
    expect(mean(grooves)).toBeLessThan(mean(ridges) - 0.03);
  });
});

describe("the giant anemones", () => {
  const anemone = buildGiantAnemone();

  it("stand on a thick column, with their arms spreading out from the top", () => {
    expect(bounds(anemone).max.y).toBeCloseTo(ANEMONE_SIZE.height, 1);
    expect(bounds(anemone).min.y).toBeLessThan(0);
    const column = corners(anemone).filter((p) => p.y < ANEMONE_SIZE.height * 0.55);
    expect(Math.max(...column.map(out))).toBeLessThanOrEqual(ANEMONE_SIZE.column + 0.02);
    expect(Math.max(...column.map(out))).toBeGreaterThan(ANEMONE_SIZE.column * 0.85);
    expect(reach(anemone)).toBeLessThanOrEqual(ANEMONE_SIZE.crown + 0.02);
    expect(reach(anemone)).toBeGreaterThan(ANEMONE_SIZE.column + 0.3);
  });

  it("have a dozen arms or more, all the way round", () => {
    const tips = corners(anemone).filter((p) => out(p) > ANEMONE_SIZE.crown * 0.8);
    const directions = new Set(tips.map((p) => Math.round(Math.atan2(p.z, p.x) * 4)));
    expect(directions.size).toBeGreaterThanOrEqual(12);
  });

  it("wave their arms in the current, while the column stays put", () => {
    const all = cornersWithTraits(anemone);
    for (const { at, sway } of all) if (at.y < ANEMONE_SIZE.height * 0.4) expect(sway).toBe(0);
    const tips = all.filter(({ at }) => out(at) > ANEMONE_SIZE.crown * 0.8);
    expect(tips.length).toBeGreaterThan(0);
    for (const { sway } of tips) expect(sway).toBeGreaterThan(0);
  });

  it("take their colour from the garden, paler at the tips of their arms", () => {
    const traits = traitsOf(anemone);
    expect(traits.tinted).toBe(traits.count);
    const all = cornersWithTraits(anemone);
    const tips = all.filter(({ at }) => out(at) > ANEMONE_SIZE.crown * 0.8);
    const column = all.filter(({ at }) => at.y < ANEMONE_SIZE.height * 0.5);
    const average = (list: { light: number }[]) => list.reduce((sum, { light }) => sum + light, 0) / list.length;
    expect(average(tips)).toBeGreaterThan(average(column) + 0.1);
  });

  it("each have room in the garden, and grow as tall as the layout says", () => {
    for (const [i, a] of GIANT_ANEMONES.entries()) {
      for (const b of GIANT_ANEMONES.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(ANEMONE_SIZE.crown * 2);
      expect(a.height / ANEMONE_SIZE.height).toBeGreaterThan(0.8);
      expect(a.height / ANEMONE_SIZE.height).toBeLessThan(1.6);
      expect(ANEMONE_SIZE.column).toBeLessThanOrEqual(a.radius);
    }
  });
});

describe("Opal's den", () => {
  const den = buildDen();

  it("is a snug dome of stones in its patch of sand, as tall as the layout says", () => {
    expect(bounds(den).max.y).toBeCloseTo(DEN.height, 1);
    expect(reach(den)).toBeLessThanOrEqual(DEN.radius);
    expect(bounds(den).min.y).toBeLessThan(0);
    expect(paintedIn(den, STONE.light, STONE.mid, STONE.dark).length).toBeGreaterThan(0);
  });

  it("has a round dark doorway at the front, down at the sand", () => {
    const door = paintedIn(den, DOORWAY);
    expect(door.length).toBeGreaterThan(0);
    const middle = middleOf(door);
    expect(middle.z).toBeGreaterThan(0.5);
    expect(Math.abs(middle.x)).toBeLessThan(0.2);
    expect(lowest(door)).toBeLessThan(0.1);
    expect(highest(door)).toBeGreaterThan(0.6);
    expect(highest(door)).toBeLessThan(DEN.height * 0.75);
  });

  it("has shells laid all round it", () => {
    const shells = paintedIn(den, ...SHELLS);
    const quarters = new Set(shells.map((p) => Math.floor((Math.atan2(p.z, p.x) + Math.PI) / (Math.PI / 2)) % 4));
    expect(quarters.size).toBe(4);
  });

  it("stops Milo at the dome, no wider or taller than it", () => {
    // The dome, without the little porch round its doorway.
    const stones = paintedIn(den, STONE.light, STONE.mid, STONE.dark).filter((p) => p.z < 0.4);
    const widest = Math.max(...stones.map(out));
    expect(DEN_SOLID.radius).toBeLessThanOrEqual(widest);
    expect(DEN_SOLID.radius).toBeGreaterThan(widest * 0.7);
    expect(DEN_SOLID.to).toBeLessThanOrEqual(DEN.height);
    expect(DEN_SOLID.from).toBeLessThan(0);
    expect(DEN_SOLID.x).toBe(0);
    expect(DEN_SOLID.z).toBe(0);
  });
});

describe("Della's finish flag", () => {
  const flag = buildFinishFlag();

  it("stands on a pole as tall as the layout says, inside its patch of open sand", () => {
    expect(bounds(flag).max.y).toBeCloseTo(FINISH_FLAG.height, 1);
    expect(reach(flag)).toBeLessThanOrEqual(FINISH_FLAG.radius + 1.2);
    expect(bounds(flag).min.y).toBeLessThan(0);
    expect(paintedIn(flag, FLAG_CHECKS.pole).length).toBeGreaterThan(0);
  });

  it("flies a cloth of light and dark checks, high over Milo's head", () => {
    const light = paintedIn(flag, FLAG_CHECKS.light);
    const dark = paintedIn(flag, FLAG_CHECKS.dark);
    for (const squares of [light, dark]) {
      expect(squares.length).toBeGreaterThan(0);
      expect(lowest(squares)).toBeGreaterThan(MILO + 0.1);
      // Checks, not stripes: each colour is found in more than one row and more than one column.
      expect(new Set(squares.map((p) => Math.round(p.y * 10))).size).toBeGreaterThan(2);
      expect(new Set(squares.map((p) => Math.round(out(p) * 10))).size).toBeGreaterThan(2);
    }
  });

  it("is checked, not striped: light and dark take turns along its top edge and down its edge by the pole", () => {
    expect(flag.index).toBeNull();
    const positions = flag.attributes.position;
    const colors = flag.attributes.color;
    const light = new THREE.Color(FLAG_CHECKS.light);
    const dark = new THREE.Color(FLAG_CHECKS.dark);
    // The middle of every triangle of the cloth, and which colour it is.
    const squares: { middle: THREE.Vector3; light: boolean }[] = [];
    for (let i = 0; i + 2 < positions.count; i += 3) {
      const isLight = sameColour(colors, i, light);
      if (!isLight && !sameColour(colors, i, dark)) continue;
      const middle = new THREE.Vector3();
      for (let k = 0; k < 3; k++) middle.add(new THREE.Vector3().fromBufferAttribute(positions, i + k));
      squares.push({ middle: middle.divideScalar(3), light: isLight });
    }
    const top = Math.max(...squares.map(({ middle }) => middle.y));
    const bottom = Math.min(...squares.map(({ middle }) => middle.y));
    const near = Math.min(...squares.map(({ middle }) => out(middle)));
    const far = Math.max(...squares.map(({ middle }) => out(middle)));
    const alongTop = squares.filter(({ middle }) => middle.y > top - (top - bottom) / 6);
    const byPole = squares.filter(({ middle }) => out(middle) < near + (far - near) / 10);
    for (const edge of [alongTop, byPole]) {
      expect(edge.some((square) => square.light)).toBe(true);
      expect(edge.some((square) => !square.light)).toBe(true);
    }
  });

  it("stops Milo at its pole only", () => {
    expect(FLAG_SOLID.x).toBe(0);
    expect(FLAG_SOLID.z).toBe(0);
    expect(FLAG_SOLID.radius).toBeLessThanOrEqual(0.2);
    expect(FLAG_SOLID.to).toBeLessThanOrEqual(FINISH_FLAG.height);
    expect(FLAG_SOLID.from).toBeLessThan(0);
  });
});

describe("Simon's nursery", () => {
  const nursery = buildNursery();

  it("is a soft green bed lying low on the sand, as wide as its place", () => {
    const bed = paintedIn(nursery, NURSERY_BED.bed, NURSERY_BED.bedEdge);
    expect(bed.length).toBeGreaterThan(0);
    expect(Math.max(...bed.map(out))).toBeLessThanOrEqual(NURSERY.radius + 0.02);
    expect(Math.max(...bed.map(out))).toBeGreaterThan(NURSERY.radius * 0.9);
    expect(bounds(nursery).max.y).toBeLessThan(0.6);
    expect(bounds(nursery).min.y).toBeLessThan(0);
  });

  it("has a pink cradle at each of the five places where the babies sleep, and nowhere else", () => {
    const cradles = paintedIn(nursery, NURSERY_BED.cradle, NURSERY_BED.cradleDark);
    const places = NURSERY_PLACES.map((place) => ({ x: place.x - NURSERY.x, z: place.z - NURSERY.z }));
    for (const place of places) {
      const mine = cradles.filter((p) => Math.hypot(p.x - place.x, p.z - place.z) < 0.6);
      expect(mine.length).toBeGreaterThan(0);
      const middle = middleOf(mine);
      expect(Math.hypot(middle.x - place.x, middle.z - place.z)).toBeLessThan(0.08);
    }
    for (const p of cradles) expect(places.some((place) => Math.hypot(p.x - place.x, p.z - place.z) < 0.6)).toBe(true);
  });
});

describe("how much the landmarks of Sparkle Reef cost to draw", () => {
  it("keeps every landmark modest", () => {
    expect(triangles(buildShip())).toBeLessThan(2600);
    expect(triangles(buildGangplank(GANGPLANK))).toBeLessThan(400);
    expect(triangles(buildSubmarine())).toBeLessThan(2200);
    TABLE_CORALS.forEach((step, i) => expect(triangles(buildTableCoral(step, i)), step.id).toBeLessThan(300));
    expect(triangles(buildGiantClam(GIANT_CLAM))).toBeLessThan(1200);
    for (const spec of VENTS) expect(triangles(buildVent(spec)), spec.id).toBeLessThan(300);
    for (const ring of RINGS) expect(triangles(buildHoop(ring)), ring.id).toBeLessThan(500);
    expect(triangles(buildArch())).toBeLessThan(1200);
    expect(triangles(buildAnchor())).toBeLessThan(700);
    expect(triangles(buildChest())).toBeLessThan(800);
    expect(triangles(buildHelmet())).toBeLessThan(800);
    BRAIN_CORALS.forEach((spec, i) => expect(triangles(buildBrainCoral(spec, i)), spec.id).toBeLessThan(700));
    expect(triangles(buildGiantAnemone())).toBeLessThan(700);
    expect(triangles(buildDen())).toBeLessThan(1000);
    expect(triangles(buildFinishFlag())).toBeLessThan(300);
    expect(triangles(buildNursery())).toBeLessThan(1000);
  });

  it("draws all of them together in under 18,000 triangles", () => {
    let total = triangles(buildShip()) + triangles(buildGangplank(GANGPLANK)) + triangles(buildSubmarine());
    TABLE_CORALS.forEach((step, i) => (total += triangles(buildTableCoral(step, i))));
    total += triangles(buildGiantClam(GIANT_CLAM));
    for (const spec of VENTS) total += triangles(buildVent(spec));
    for (const ring of RINGS) total += triangles(buildHoop(ring));
    total += triangles(buildArch()) + triangles(buildAnchor()) + triangles(buildChest()) + triangles(buildHelmet());
    BRAIN_CORALS.forEach((spec, i) => (total += triangles(buildBrainCoral(spec, i))));
    total += triangles(buildGiantAnemone()) * GIANT_ANEMONES.length;
    total += triangles(buildDen()) + triangles(buildFinishFlag()) + triangles(buildNursery());
    expect(total).toBeLessThan(18_000);
  });

  it("paints every landmark, ready for the materials", () => {
    const models: Record<string, THREE.BufferGeometry> = {
      ship: buildShip(),
      gangplank: buildGangplank(GANGPLANK),
      submarine: buildSubmarine(),
      table: buildTableCoral(TABLE_CORALS[0], 0),
      clam: buildGiantClam(GIANT_CLAM),
      vent: buildVent(VENTS[0]),
      hoop: buildHoop(RINGS[0]),
      arch: buildArch(),
      anchor: buildAnchor(),
      chest: buildChest(),
      helmet: buildHelmet(),
      brainCoral: buildBrainCoral(BRAIN_CORALS[0], 0),
      anemone: buildGiantAnemone(),
      den: buildDen(),
      flag: buildFinishFlag(),
      nursery: buildNursery(),
    };
    for (const [name, geometry] of Object.entries(models)) expectPainted(geometry, name);
  });
});
