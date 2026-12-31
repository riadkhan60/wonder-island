/**
 * The castle itself, on its island in the moat: the low walls, the round
 * towers under their pointed roofs, the gatehouse with its doors standing
 * open, the great hall and the library with their fronts cut away like a
 * doll's house, Percy's tower, the well, two suits of armour with their arms
 * full of flowers, and the kitchen garden. Each is made looking along +z, its
 * foot on the ground, and put in its place in `landmarks.ts`.
 *
 * It is a home and a library, never a fortress: there is a light in every
 * window and flowers on the sills, and every door is open.
 */
import * as THREE from "three";
import { createRng, randRange } from "@/game/core/rng";
import { HALL_TABLES, LIBRARY_LAP, PUMPKINS } from "@/game/world/castle/layout";
import { CASTLE, CORNER_TOWERS, GATE, GATE_TOWERS, HALL_SITE, KITCHEN_GARDEN, LIBRARY_SITE, TALL } from "@/game/world/castle/sites";
import { at, ball, box, cone, cylinder, disc, dome, paint, paintGradient, part, rod, skin, starShape, torus, type Vec3 } from "../../lib/geometry";
import { archDoor, archShape, archWindow, crown, cutOut, finial, type Geo, hanging, ivy, lowWall, patch, pennant, pointedRoof, put, quiet, roundWall, shownStones, slab, slope, whole } from "./masonry";
import { CLOTH, FRUIT, GREY, LEAF, METAL, PAVING, ROOF, STONE, TIMBER, WINDOW } from "./palette";
import { BOARD_THICK, board } from "./signs";

/** How big the buildings are, for what stops Milo and for what hangs on them: how high each wall goes, from the ground. */
export const SIZES = {
  towers: [7.6, 5.7, 6.7],
  gate: { wall: 4.7, arch: 5.7, deep: 0.62 },
  banner: 5.5,
  hall: { wall: 4.6, ridge: 8, over: 0.62, table: 0.95 },
  library: { wall: 9.3, rim: 8, thick: CASTLE.thick, shelf: 0.36 },
  well: { ring: 0.8, radius: 1.3 },
  armour: 1.9,
} as const;

/** A name to read on a small hanging board, or on both sides of one that stands free. */
export const nameBoard = (word: string, size = 0.62, edge: string = CLOTH.plum, both = false): Geo =>
  board(word, { size, weight: size * 0.058, ink: CLOTH.ink, face: CLOTH.cream, edge, margin: size * 0.16, both });

/** A name on a board on top of a post, looking along +z, to be read from behind as well. The post ends inside the board. */
export function signPost(word: string, size = 0.55, edge: string = CLOTH.plum): Geo[] {
  return [at(nameBoard(word, size, edge, true), { p: [0, 1.28, BOARD_THICK / 2] }), part(box(0.1, 1.5, 0.08), TIMBER.mid, { p: [0, 0.62, 0] }), part(ball(0.07, 0), ROOF.gold, { p: [0, 1.42 + size * 0.7, 0] })];
}

// ---------------------------------------------------------------------------
// Walls and towers
// ---------------------------------------------------------------------------

/** One stretch of the castle's low wall, its middle at the origin, along x. */
export const buildWall = (long: number, seed: number): Geo => whole(lowWall(long, CASTLE.high, CASTLE.thick, seed));

const SLATES = [ROOF.plum, ROOF.moss, ROOF.plum] as const;
const FLAGS = [CLOTH.gold, CLOTH.rose, CLOTH.sky] as const;

/** One of the round towers at the corners, in the order of `CORNER_TOWERS`: a lit window looking each way, higher up on each side than on the last, and flowers on two of the sills. */
export function buildTower(index: number): Geo {
  const { radius } = CORNER_TOWERS[index];
  const wall = SIZES.towers[index];
  const top = radius - 0.16;
  const windows = [0.35, 1.9, 3.5, 5.1].flatMap((turn, i) => {
    const y = wall * (0.42 + 0.11 * i);
    const r = radius + (top - radius) * (y / wall) - 0.02;
    return put(archWindow(0.62, 1.15, i % 2 === 0), Math.sin(turn) * r, y, Math.cos(turn) * r, turn);
  });
  return whole([
    ...roundWall(radius, top, wall, 40 + index * 7, 30),
    ...quiet([part(cylinder(radius + 0.12, radius + 0.2, 0.7, 18), STONE.dark, { p: [0, 0.02, 0] })]),
    ...crown(top, wall, 0.6),
    ...windows,
    ...put(pointedRoof(radius + 0.42, TALL.corners[index] - wall - 0.6, SLATES[index]), 0, wall + 0.6, 0),
    ...put(hanging(0.95, 2.1, CLOTH.plum, CLOTH.gold, (["star", "crown", "book"] as const)[index], CLOTH.gold), Math.sin(0.35 + 0.72) * radius, wall - 0.4, Math.cos(0.35 + 0.72) * radius, 0.35 + 0.72),
    ...put(ivy(1.5, 3, 11 + index), Math.sin(2.7) * (radius - 0.05), 0.2, Math.cos(2.7) * (radius - 0.05), 2.7),
  ]);
}

/** Percy's tower, half way along the west wall: slimmer than the others, with a round window under its roof. */
export function buildBannerTower(): Geo {
  const radius = 2;
  const wall = SIZES.banner;
  return whole([
    ...roundWall(radius, 1.86, wall, 71, 22),
    ...quiet([part(cylinder(radius + 0.1, radius + 0.18, 0.7, 18), STONE.dark, { p: [0, 0.02, 0] })]),
    ...crown(1.86, wall, 0.5, 10),
    ...put(pointedRoof(2.35, TALL.banner - wall - 0.5, ROOF.plum), 0, wall + 0.5, 0),
    // It looks towards the courtyard: a round window high up, and a little door.
    ...quiet([part(torus(0.5, 0.1, 14, 4), WINDOW.frame, { p: [0, wall - 0.9, 1.9] }), part(disc(0.48, 14), WINDOW.lit, { p: [0, wall - 0.9, 1.93], r: [Math.PI / 2, 0, 0] })]),
    ...put(archDoor(0.95, 1.75, CLOTH.moss), 0, 0, 1.9),
  ]);
}

/** The gatehouse, its middle between its two towers: a round arch from one to the other with an open book over it, and both doors folded right back against the towers. */
export function buildGatehouse(): Geo {
  const { wall, arch, deep } = SIZES.gate;
  const half = GATE_TOWERS[1].x;
  const radius = GATE_TOWERS[1].radius;
  const tower = (side: number): Geo[] => [
    ...roundWall(radius, radius - 0.1, wall, side < 0 ? 81 : 82, 18, 16),
    ...quiet([part(cylinder(radius + 0.1, radius + 0.18, 0.7, 16), STONE.dark, { p: [0, 0.02, 0] })]),
    ...crown(radius - 0.1, wall, 0.5, 10),
    ...put(pointedRoof(radius + 0.36, TALL.gate - wall - 0.5, ROOF.plum, 14), 0, wall + 0.5, 0),
    // A window that looks out over the bridge; on the courtyard's side a leaf of the door is folded back there.
    ...put(archWindow(0.56, 1, true), 0, wall * 0.72, radius - 0.06),
  ];
  // The wall over the gate: a slab with a round-topped way through it.
  const shape = new THREE.Shape();
  const reach = half - radius + 0.35;
  shape.moveTo(-reach, 0);
  shape.lineTo(-GATE.half - 0.05, 0);
  shape.lineTo(-GATE.half - 0.05, 2.7);
  shape.absellipse(0, 2.7, GATE.half + 0.05, 2, Math.PI, 0, true);
  shape.lineTo(GATE.half + 0.05, 0);
  shape.lineTo(reach, 0);
  shape.lineTo(reach, arch);
  shape.lineTo(-reach, arch);
  shape.closePath();
  const ring = Array.from({ length: 13 }, (_, i) => {
    const angle = (i / 12) * Math.PI;
    const [x, y] = [Math.cos(angle) * (GATE.half + 0.24), 2.7 + Math.sin(angle) * 2.2];
    return [1, -1].map((side) => part(box(0.34, 0.56, 0.1), i % 2 ? STONE.dark : STONE.pale, { p: [x, y, side * (deep + 0.02)], r: [0, 0, Math.atan2(Math.sin(angle) * (GATE.half + 0.24), Math.cos(angle) * 2.2) - Math.PI / 2] }));
  }).flat();
  const door = (side: number): Geo[] => {
    // A leaf of the door, folded back flat along the inside of its tower: half of a round-topped door of planks.
    const leaf = new THREE.Shape();
    leaf.moveTo(0, 0);
    leaf.lineTo(GATE.half - 0.1, 0);
    leaf.lineTo(GATE.half - 0.1, 2.9);
    leaf.absellipse(0, 2.9, GATE.half - 0.1, 1.5, 0, Math.PI / 2, false);
    leaf.closePath();
    const parts = [
      part(slab(leaf, 0.14, 6), TIMBER.mid),
      ...quiet([
        ...[0.5, 1.1, 1.7].map((x) => part(box(0.05, 3.1, 0.17), TIMBER.dark, { p: [x, 1.6, 0] })),
        ...[0.7, 2.6].map((y) => part(box(GATE.half - 0.2, 0.14, 0.19), ROOF.gold, { p: [(GATE.half - 0.1) / 2, y, 0] })),
      ]),
    ].map((g) => (side < 0 ? at(g, { r: [0, Math.PI, 0] }) : g));
    return put(parts, side * (GATE.half + 0.1), 0.05, -radius - 0.12);
  };
  return whole([
    ...[-1, 1].flatMap((side) => put(tower(side), side * half, 0, 0)),
    part(slab(shape, deep * 2, 10), STONE.light),
    ...quiet(ring),
    // Teeth along the top, as on the walls.
    ...[-2, -1, 0, 1, 2].map((k) => part(box(0.72, 0.42, deep * 2 - 0.05), STONE.pale, { p: [k * 1.22, arch + 0.2, 0] })),
    ...quiet([part(box(reach * 2, 0.16, deep * 2 + 0.16), STONE.pale, { p: [0, arch - 0.06, 0] })]),
    // The open book on a plum shield, on both faces.
    ...[0, Math.PI].flatMap((turn) => put(crest(0.62), Math.sin(turn) * (deep + 0.06), arch - 0.28, Math.cos(turn) * (deep + 0.06), turn)),
    ...door(-1),
    ...door(1),
    ...[-1, 1].flatMap((side) => put(hanging(0.9, 2.2, side < 0 ? CLOTH.plum : CLOTH.moss, CLOTH.gold, "star", CLOTH.gold), side * half, wall * 0.5 + 0.08, radius + 0.14)),
  ]);
}

/** The castle's own sign: an open book, cream on a plum round with a gold edge. */
function crest(size: number): Geo[] {
  const page = (side: number) => {
    const leaf = new THREE.Shape();
    const points = [[0.03, -0.42], [0.72, -0.3], [0.72, 0.42], [0.03, 0.3]].map(([x, y]) => [x * size * side, y * size] as const);
    const order = side > 0 ? points : [...points].reverse();
    leaf.moveTo(order[0][0], order[0][1]);
    for (const [x, y] of order.slice(1)) leaf.lineTo(x, y);
    leaf.closePath();
    return at(cutOut(leaf, CLOTH.cream), { p: [0, 0, 0.075] });
  };
  return quiet([part(cylinder(size * 1.12, size * 1.12, 0.06, 18), ROOF.gold, { r: [Math.PI / 2, 0, 0] }), part(disc(size, 18), CLOTH.plum, { p: [0, 0, 0.06], r: [Math.PI / 2, 0, 0] }), page(-1), page(1)]);
}

// ---------------------------------------------------------------------------
// The great hall
// ---------------------------------------------------------------------------

/** The great hall: two side walls with gables, the castle's wall at its back, a big plum roof that reaches out over an open front, and two long tables laid for tea. */
export function buildHall(): Geo {
  const { halfX, halfZ } = HALL_SITE;
  const { wall, ridge, over, table } = SIZES.hall;
  const thick = CASTLE.thick;
  const parts: Geo[] = [];
  // The side walls go up into gables. Drawn looking along x, then turned.
  const side = new THREE.Shape();
  side.moveTo(-halfZ - thick / 2, -0.3);
  side.lineTo(halfZ, -0.3);
  side.lineTo(halfZ, wall);
  side.lineTo(0, ridge - 0.12);
  side.lineTo(-halfZ - thick / 2, wall);
  side.closePath();
  for (const k of [-1, 1]) {
    parts.push(part(slab(side, thick), STONE.light, { p: [k * halfX, 0, 0], r: [0, -Math.PI / 2, 0] }));
    // A pier at each front corner, with a wider foot and a cap.
    parts.push(part(box(thick + 0.34, wall - 0.1, 0.9), STONE.pale, { p: [k * halfX, wall / 2 - 0.35, halfZ - 0.1] }));
    parts.push(...quiet([part(box(thick + 0.6, 0.7, 1.15), STONE.dark, { p: [k * halfX, 0.05, halfZ - 0.1] })]));
    // A curved bracket from the pier to the beam.
    parts.push(...quiet([0, 1, 2].map((i) => part(box(0.95, 0.26, 0.3), TIMBER.mid, { p: [k * (halfX - 0.75 - i * 0.62), wall - 1.65 + i * 0.42, halfZ - 0.1], r: [0, 0, k * (-0.95 + i * 0.3)] }))));
    parts.push(...put(shownStones(halfZ * 2 - 1, 0.5, wall - 0.3, thick / 2 + 0.012, 12, 91 + k), k * halfX, 0, 0, (k * Math.PI) / 2));
    parts.push(...put(archWindow(0.7, 1.5), k * (halfX + thick / 2 - 0.02), 2.7, 0.6, (k * Math.PI) / 2));
    parts.push(...put(archWindow(0.7, 1.5), k * (halfX - thick / 2 + 0.02), 2.7, 0.6, (-k * Math.PI) / 2));
  }
  // The wall at the back, plastered inside, with planks along its foot.
  parts.push(part(box(halfX * 2, wall + 0.3, thick), STONE.pale, { p: [0, wall / 2 - 0.15, -halfZ] }));
  parts.push(...quiet([part(box(halfX * 2 - thick, 1.05, 0.1), TIMBER.mid, { p: [0, 0.52, -halfZ + thick / 2 + 0.04] }), part(box(halfX * 2 - thick, 0.12, 0.16), TIMBER.dark, { p: [0, 1.08, -halfZ + thick / 2 + 0.05] })]));
  parts.push(...put([-3, -1, 1, 3].flatMap((k) => put(archWindow(0.7, 1.5, true), k * 2.4, 2.8, 0)), 0, 0, -halfZ - thick / 2 - 0.02, Math.PI));
  // The roof: two slopes of slates, the dark boards under them, and a ridge of gold.
  const deep = halfZ + over;
  const rise = ridge - wall + (over * (ridge - wall)) / halfZ;
  const long = (halfX + thick / 2 + 0.35) * 2;
  for (const turn of [0, Math.PI]) parts.push(...put(slope(long, deep, rise, ROOF.plum, 8), 0, ridge - rise, Math.cos(turn) * deep, turn));
  parts.push(part(box(long + 0.1, 0.2, 0.34), ROOF.gold, { p: [0, ridge + 0.13, 0] }));
  for (const k of [-1, 1]) parts.push(...quiet([part(ball(0.24, 1), ROOF.gold, { p: [(k * long) / 2, ridge + 0.2, 0] })]));
  // The beam across the front, and the timbers of the roof, seen from inside.
  parts.push(part(box(halfX * 2, 0.46, 0.42), TIMBER.dark, { p: [0, wall - 0.42, halfZ - 0.1] }));
  for (const x of [-1, -0.33, 0.33, 1]) {
    const px = x * (halfX - 0.6);
    parts.push(...quiet([part(box(0.26, 0.3, halfZ * 2 - 0.3), TIMBER.mid, { p: [px, wall + 0.05, 0] }), part(rod([px, wall + 0.1, 0], [px, ridge - 0.3, 0], 0.11, 5), TIMBER.mid)]));
  }
  // Little flags along the beam.
  for (let i = 0; i < 13; i++) parts.push(...put(hanging(0.52, 0.72, [CLOTH.gold, CLOTH.rose, CLOTH.moss, CLOTH.sky][i % 4], CLOTH.cream, null), -halfX + 2.1 + i * ((halfX * 2 - 4.2) / 12), wall - 0.62, halfZ + 0.14));
  // A small gable in the middle of the roof with the castle's sign on it.
  const front = new THREE.Shape();
  front.moveTo(-1.5, 0);
  front.lineTo(1.5, 0);
  front.lineTo(0, 1.95);
  front.closePath();
  const gableAt = halfZ - 0.55;
  parts.push(part(slab(front, 1.6), STONE.pale, { p: [0, wall + 0.62, gableAt - 0.7] }));
  for (const k of [-1, 1]) {
    const lean = Math.atan2(1.95, 1.5);
    parts.push(part(box(2.72, 0.13, 2.4), ROOF.plum[0], { p: [k * 0.8, wall + 0.62 + 1.03, gableAt - 0.95], r: [0, 0, -k * lean] }));
  }
  parts.push(...put(crest(0.52), 0, wall + 1.32, gableAt + 0.14));
  // The tables, laid for tea.
  const rng = createRng(17);
  for (const t of HALL_TABLES) {
    const [x, z] = [t.x - HALL_SITE.x, t.z - HALL_SITE.z];
    parts.push(part(box(t.halfX * 2, 0.12, t.halfZ * 2), TIMBER.light, { p: [x, table - 0.06, z] }));
    const laid: Geo[] = [part(box(0.62, 0.02, t.halfZ * 2 + 0.03), CLOTH.plum, { p: [x, table + 0.008, z] })];
    for (const k of [-1, 1]) parts.push(part(box(t.halfX * 1.6, table - 0.1, 0.16), TIMBER.mid, { p: [x, (table - 0.1) / 2, z + k * (t.halfZ - 0.55)] }));
    for (let i = 0; i < 5; i++) {
      const pz = z - t.halfZ + 0.5 + i;
      const px = x + (i % 2 ? 0.36 : -0.36);
      laid.push(part(cylinder(0.2, 0.14, 0.035, 10), CLOTH.cream, { p: [px, table + 0.03, pz] }));
      laid.push(part(cylinder(0.075, 0.06, 0.14, 7), [CLOTH.rose, CLOTH.sky, CLOTH.gold][i % 3], { p: [x - (px - x) * 0.7, table + 0.08, pz + randRange(rng, -0.1, 0.1)] }));
    }
    // A bowl of apples in the middle.
    laid.push(part(cylinder(0.27, 0.15, 0.16, 10), TIMBER.pale, { p: [x, table + 0.09, z] }));
    for (const [ax, az] of [[-0.1, 0], [0.1, 0.05], [0, -0.1], [0.02, 0.08]]) laid.push(part(ball(0.1, 0), FRUIT.apple, { p: [x + ax, table + 0.2 + (az > 0.06 ? 0.08 : 0), z + az] }));
    parts.push(...quiet(laid));
  }
  parts.push(...put([nameBoard("hall", 0.7)], halfX - 0.05, wall - 1.45, halfZ + 0.42));
  // A stout chimney at the east end.
  parts.push(part(box(0.95, ridge - wall + 1, 0.95), STONE.mid, { p: [halfX - 1.4, (ridge + wall) / 2 + 0.05, -2.3] }));
  parts.push(part(box(1.2, 0.24, 1.2), STONE.pale, { p: [halfX - 1.4, TALL.hall - 0.12, -2.3] }));
  return whole(parts);
}

// ---------------------------------------------------------------------------
// The library
// ---------------------------------------------------------------------------

/** A band of round wall between two radiuses and two heights, from one angle to another: 0 looks along +z, a quarter turn is +x. Seen from outside, inside, on top, underneath and at both ends. */
function band(inner: number, outer: number, low: number, high: number, from: number, to: number, colours: { outside: string; inside: string; edge: string }, steps = 24): Geo[] {
  const ring = (radius: number, y: number): Vec3[] => Array.from({ length: steps + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / steps;
    return [Math.sin(angle) * radius, y, Math.cos(angle) * radius];
  });
  const end = (angle: number): Vec3[][] => [low, high].map((y) => [inner, outer].map((r): Vec3 => [Math.sin(angle) * r, y, Math.cos(angle) * r]));
  return [
    paint(skin([ring(outer, low), ring(outer, high)], true), colours.outside),
    paint(skin([ring(inner, low), ring(inner, high)]), colours.inside),
    paint(skin([ring(inner, high), ring(outer, high)]), colours.edge),
    paint(skin([ring(inner, low), ring(outer, low)], true), colours.edge),
    ...(to - from < Math.PI * 2 - 0.01 ? [paint(skin(end(from)), colours.edge), paint(skin(end(to), true), colours.edge)] : []),
  ];
}

const SPINES = [CLOTH.plum, CLOTH.rose, CLOTH.gold, CLOTH.moss, CLOTH.sky, CLOTH.coral, CLOTH.cream, "#4f6d9c", "#a35c43"] as const;

/** A book standing on a shelf, its back to +z: only the faces that can be seen, since there are hundreds. */
function shelved(wide: number, high: number, deep: number): Geo {
  const [w, d] = [wide / 2, deep / 2];
  const g = new THREE.BufferGeometry();
  const face = (a: Vec3, b: Vec3, c: Vec3, e: Vec3) => [...a, ...b, ...c, ...a, ...c, ...e];
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [
        ...face([-w, 0, d], [w, 0, d], [w, high, d], [-w, high, d]),
        ...face([-w, high, d], [w, high, d], [w, high, -d], [-w, high, -d]),
        ...face([w, high * 0.5, d], [w, high * 0.5, -d], [w, high, -d], [w, high, d]),
        ...face([-w, high * 0.5, -d], [-w, high * 0.5, d], [-w, high, d], [-w, high, -d]),
      ],
      3,
    ),
  );
  g.computeVertexNormals();
  return g;
}

/** Rows of books on a round shelf, their backs to the middle of the room. */
function shelfOfBooks(radius: number, y: number, tall: number, from: number, to: number, seed: number): Geo[] {
  const rng = createRng(seed);
  const books: Geo[] = [];
  let angle = from + 0.02;
  let before = -1;
  while (angle < to - 0.05) {
    const wide = randRange(rng, 0.2, 0.44);
    const turn = wide / radius;
    // Now and then a gap, with nothing in it.
    if (rng() < 0.07) {
      angle += turn * 1.6;
      continue;
    }
    let shade = Math.floor(rng() * SPINES.length);
    if (shade === before) shade = (shade + 1) % SPINES.length;
    before = shade;
    const high = tall * randRange(rng, 0.62, 0.93);
    const middle = angle + turn / 2;
    const r = radius + 0.02 + randRange(rng, 0, 0.05);
    // The shelf goes round the room, so a book turns its back to the middle of it.
    const facing = middle + Math.PI;
    books.push(part(shelved(wide - 0.02, high, 0.24), SPINES[shade], { p: [Math.sin(middle) * r, y, Math.cos(middle) * r], r: [0, facing, 0] }));
    // A gold line on the back of every third.
    const line = wide / 2 - 0.03;
    if (books.length % 3 === 0) books.push(at(patch([[-line, 0, 0.126], [line, 0, 0.126], [line, 0.05, 0.126], [-line, 0.05, 0.126]], ROOF.gold), { p: [Math.sin(middle) * r, y + high * 0.76, Math.cos(middle) * r], r: [0, facing, 0] }));
    angle += turn;
  }
  return quiet(books);
}

/** The library: a round tower with its south side cut away, books right round it from the floor to under the roof, a gallery half way up, a ladder, and a ceiling painted like the night. */
export function buildLibrary(): Geo {
  const { wall, rim, thick, shelf } = SIZES.library;
  const outer = LIBRARY_SITE.radius + thick / 2;
  const inner = LIBRARY_SITE.radius - thick / 2;
  // The wall goes from a little past the west side round by the north to a little past the east. Angles are from the front, so it is open round 0.
  const from = Math.PI / 2 - LIBRARY_LAP;
  const to = Math.PI * 2 - from;
  const stone = { outside: STONE.light, inside: STONE.pale, edge: STONE.mid };
  const parts: Geo[] = [
    ...band(inner, outer, -0.3, wall, from, to, stone, 28),
    ...quiet(band(inner - 0.05, outer + 0.14, -0.3, 0.45, from, to, { outside: STONE.dark, inside: STONE.dark, edge: STONE.dark }, 28)),
    // The rim closes the ring over the open front.
    ...band(inner + 0.1, outer + 0.12, rim, wall, 0, Math.PI * 2, { outside: STONE.pale, inside: STONE.mid, edge: STONE.dark }, 30),
    ...quiet(band(inner, outer + 0.2, rim - 0.16, rim + 0.06, 0, Math.PI * 2, { outside: STONE.dark, inside: STONE.dark, edge: STONE.dark }, 30)),
    ...put(pointedRoof(6.6, TALL.library - wall, ROOF.moss, 24), 0, wall, 0),
  ];
  // The two edges of the cut are finished with a slim round pillar each.
  for (const angle of [from, to]) {
    const [x, z] = [Math.sin(angle) * LIBRARY_SITE.radius, Math.cos(angle) * LIBRARY_SITE.radius];
    parts.push(part(cylinder(0.5, 0.56, rim, 12), STONE.pale, { p: [x, rim / 2, z] }));
    parts.push(...quiet([part(cylinder(0.74, 0.8, 0.5, 12), STONE.dark, { p: [x, 0.2, z] }), part(cylinder(0.78, 0.56, 0.36, 12), STONE.dark, { p: [x, rim - 0.34, z] })]));
  }
  // Four rows of shelves; the lowest is Pandora's, and is filled in the game.
  const back = { from: from + 0.14, to: to - 0.14 };
  // What is in the room stands in its shade already: none of it needs a shadow of its own.
  const boardAt = (y: number, deep: number) => quiet(band(inner - deep, inner + 0.02, y - 0.09, y, back.from, back.to, { outside: TIMBER.dark, inside: TIMBER.mid, edge: TIMBER.light }, 22));
  const ROWS = [
    [0.42, 1.0],
    [1.62, 1.0],
    [2.84, 1.05],
    [5.0, 1.1],
    [6.3, 1.15],
  ] as const;
  ROWS.forEach(([y, tall], i) => {
    parts.push(...boardAt(y, shelf));
    parts.push(...shelfOfBooks(inner - shelf / 2 - 0.04, y, tall, back.from + 0.03, back.to - 0.03, 200 + i));
  });
  parts.push(...boardAt(7.62, shelf));
  // The gallery, on brackets, with a rail.
  parts.push(...quiet(band(inner - 1.25, inner, 4.02, 4.2, back.from, back.to, { outside: TIMBER.dark, inside: TIMBER.dark, edge: TIMBER.light }, 22)));
  const rail = (y: number) => quiet(band(inner - 1.28, inner - 1.2, y, y + 0.09, back.from, back.to, { outside: TIMBER.pale, inside: TIMBER.pale, edge: TIMBER.pale }, 22));
  parts.push(...rail(4.95));
  for (let i = 0; i <= 16; i++) {
    const angle = back.from + ((back.to - back.from) * i) / 16;
    parts.push(...quiet([part(box(0.07, 0.8, 0.07), TIMBER.pale, { p: [Math.sin(angle) * (inner - 1.24), 4.58, Math.cos(angle) * (inner - 1.24)], r: [0, angle, 0] })]));
  }
  // A ladder up to it, in the north-west.
  const lean = 3.95;
  const ladder = [-0.24, 0.24].map((x) => part(rod([x, 0.05, 0.7], [x, 4.75, 0.05], 0.05, 5), TIMBER.light));
  for (let i = 1; i < 11; i++) ladder.push(part(rod([-0.24, i * 0.42, 0.7 - i * 0.058], [0.24, i * 0.42, 0.7 - i * 0.058], 0.035, 4), TIMBER.light));
  parts.push(...put(quiet(ladder), Math.sin(lean) * (inner - 1.3), 0, Math.cos(lean) * (inner - 1.3), lean + Math.PI));
  // The ceiling: night blue, with gold stars.
  const lofty: Geo[] = [part(disc(inner + 0.3, 28), "#4a3a72", { p: [0, wall - 0.02, 0], r: [Math.PI, 0, 0] })];
  const rng = createRng(5);
  for (let i = 0; i < 16; i++) {
    const [r, a] = [Math.sqrt(rng()) * (inner - 0.6), rng() * Math.PI * 2];
    lofty.push(at(cutOut(starShape(randRange(rng, 0.16, 0.34), 0.12), ROOF.gold), { p: [Math.sin(a) * r, wall - 0.05, Math.cos(a) * r], r: [Math.PI / 2, 0, rng() * 2] }));
  }
  // A lamp of seven lights that hangs from it.
  lofty.push(part(rod([0, 6.1, 0], [0, wall, 0], 0.03, 4), METAL.iron), part(torus(0.85, 0.05, 18, 4), ROOF.gold, { p: [0, 6.1, 0], r: [Math.PI / 2, 0, 0] }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    lofty.push(part(rod([0, 6.75, 0], [Math.sin(a) * 0.85, 6.1, Math.cos(a) * 0.85], 0.018, 3), ROOF.gold), part(ball(0.13, 0), WINDOW.lit, { p: [Math.sin(a) * 0.85, 6.24, Math.cos(a) * 0.85] }));
  }
  parts.push(...quiet(lofty));
  // Windows on its outside, a big round one at the back of the top row, and its name over the front.
  for (const [turn, y] of [[1.9, 2.4], [2.5, 5.4], [Math.PI, 3.2], [3.9, 6.1], [4.4, 2.9]] as const) parts.push(...put(archWindow(0.75, 1.4, y < 5), Math.sin(turn) * (outer - 0.03), y, Math.cos(turn) * (outer - 0.03), turn));
  parts.push(...put([nameBoard("library", 0.86, CLOTH.gold)], 0, (rim + wall) / 2, outer + 0.2));
  for (const k of [-1, 1]) parts.push(...put(hanging(0.85, 1.9, k < 0 ? CLOTH.plum : CLOTH.moss, CLOTH.gold, "book", CLOTH.cream), k * 3.4, rim + 0.05, Math.sqrt((outer + 0.24) ** 2 - 3.4 ** 2), Math.asin((k * 3.4) / (outer + 0.24))));
  parts.push(...put(ivy(2.4, 5, 31, 12), Math.sin(4.9) * (outer - 0.06), 0.3, Math.cos(4.9) * (outer - 0.06), 4.9));
  return whole(parts);
}

// ---------------------------------------------------------------------------
// The courtyard
// ---------------------------------------------------------------------------

/** The well: a ring of stones with water in it, a little roof on two posts, and a bucket on a rope. */
export function buildWell(): Geo {
  const { ring, radius } = SIZES.well;
  const parts: Geo[] = [
    part(cylinder(radius, radius + 0.06, ring + 0.3, 16, true), GREY.light, { p: [0, ring / 2 - 0.15, 0] }),
    ...quiet([
      part(cylinder(radius - 0.3, radius - 0.3, ring + 0.1, 16, true), GREY.dark, { p: [0, ring / 2 - 0.05, 0], s: [-1, 1, 1] }),
      part(torus(radius - 0.13, 0.19, 16, 6), GREY.mid, { p: [0, ring, 0], r: [Math.PI / 2, 0, 0] }),
      part(disc(radius - 0.28, 16), "#3c8da4", { p: [0, ring - 0.28, 0] }),
    ]),
  ];
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2;
    parts.push(...quiet([part(box(0.5, 0.24, 0.06), i % 2 ? GREY.mid : GREY.dark, { p: [Math.sin(a) * (radius + 0.02), 0.2 + (i % 2) * 0.3, Math.cos(a) * (radius + 0.02)], r: [0, a, 0] })]));
  }
  for (const k of [-1, 1]) parts.push(part(box(0.16, 1.9, 0.16), TIMBER.mid, { p: [k * (radius - 0.13), ring + 0.9, 0] }));
  parts.push(part(rod([-radius, ring + 1.25, 0], [radius, ring + 1.25, 0], 0.07, 8), TIMBER.light));
  parts.push(...quiet([part(rod([0, ring + 0.42, 0], [0, ring + 1.25, 0], 0.025, 4), "#dcc59a"), part(cylinder(0.21, 0.16, 0.34, 10), TIMBER.pale, { p: [0, ring + 0.3, 0] }), part(torus(0.2, 0.02, 10, 4), ROOF.gold, { p: [0, ring + 0.36, 0], r: [Math.PI / 2, 0, 0] })]));
  for (const turn of [0, Math.PI]) parts.push(...put(slope(radius * 2 + 0.7, 1.05, 0.85, ROOF.plum, 3), 0, ring + 1.72, Math.cos(turn) * 1.05, turn));
  parts.push(part(box(radius * 2 + 0.8, 0.12, 0.18), ROOF.gold, { p: [0, ring + 2.63, 0] }));
  return whole(parts);
}

/** A suit of armour with nobody in it and its arms full of flowers. It has a plume like a brush, and a smile somebody has polished into its visor. */
export function buildArmour(): Geo {
  const { silver, silverDark } = METAL;
  const parts: Geo[] = [
    part(cylinder(0.42, 0.45, 0.2, 12), STONE.dark, { p: [0, 0.02, 0] }),
    ...[-1, 1].map((k) => part(cylinder(0.11, 0.13, 0.6, 8, true), silver, { p: [k * 0.15, 0.44, 0] })),
    part(ball(0.33, 1), silver, { p: [0, 0.95, 0], s: [1, 1.08, 0.86] }),
    ...[-1, 1].map((k) => part(rod([k * 0.36, 1.1, 0.02], [k * 0.13, 0.95, 0.34], 0.085, 6), silver)),
    // The helmet: a round pot with a visor, and a plume on top.
    part(ball(0.24, 1), silver, { p: [0, 1.5, 0], s: [1, 1.12, 1] }),
    part(ball(0.12, 1), CLOTH.rose, { p: [0, 1.79, -0.04], s: [0.55, 0.85, 1.5] }),
    ...quiet([
      ...[-1, 1].map((k) => part(ball(0.14, 0), silverDark, { p: [k * 0.15, 0.17, 0.07], s: [1, 0.7, 1.4] })),
      part(cylinder(0.31, 0.33, 0.1, 12, true), ROOF.gold, { p: [0, 0.76, 0] }),
      ...[-1, 1].flatMap((k) => [part(ball(0.16, 1), silverDark, { p: [k * 0.34, 1.16, 0] }), part(ball(0.1, 0), silverDark, { p: [k * 0.12, 0.96, 0.36] })]),
      part(box(0.34, 0.05, 0.06), CLOTH.ink, { p: [0, 1.54, 0.215] }),
      part(torus(0.1, 0.014, 9, 3, Math.PI), CLOTH.ink, { p: [0, 1.44, 0.232], r: [0, 0, Math.PI] }),
    ]),
  ];
  const flowers = [CLOTH.rose, CLOTH.gold, CLOTH.cream, CLOTH.coral, "#c78fd6"];
  parts.push(part(cone(0.17, 0.42, 8), LEAF.hedge, { p: [0, 1.0, 0.36], r: [Math.PI, 0, 0] }));
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const r = 0.06 * Math.sqrt(i);
    parts.push(...quiet([part(ball(0.082, 0), flowers[i % 5], { p: [Math.sin(a) * r, 1.25 + 0.05 * (i % 3), 0.36 + Math.cos(a) * r * 0.9] })]));
  }
  return whole(parts);
}

/** A ribbed pumpkin, `r` metres across from its middle, sitting on the ground. */
function pumpkin(r: number): Geo[] {
  const [ribs, rows] = [7, 6];
  const rings = Array.from({ length: rows + 1 }, (_, j): Vec3[] => {
    const up = -Math.PI / 2 + (j / rows) * Math.PI;
    return Array.from({ length: ribs * 2 + 1 }, (_, i) => {
      const angle = (i / (ribs * 2)) * Math.PI * 2;
      const out = r * (i % 2 ? 0.98 : 0.8) * Math.cos(up) ** 0.7;
      return [Math.sin(angle) * out, r * 0.66 * (1 + Math.sin(up) * (i % 2 ? 1 : 0.9)), Math.cos(angle) * out];
    });
  });
  return [paintGradient(skin(rings, true), "#dd7626", FRUIT.pumpkin)];
}

/** The kitchen garden: four beds with boards round them, in rows, bean poles, a wheelbarrow of carrots, and the pumpkins to walk round. */
export function buildKitchenGarden(): Geo {
  const parts: Geo[] = [];
  const rng = createRng(23);
  const bed = (x: number, z: number, halfX: number, halfZ: number): void => {
    for (const k of [-1, 1]) {
      parts.push(part(box(halfX * 2 + 0.12, 0.2, 0.1), TIMBER.mid, { p: [x, 0.04, z + k * halfZ] }));
      parts.push(part(box(0.1, 0.2, halfZ * 2), TIMBER.mid, { p: [x + k * halfX, 0.04, z] }));
    }
    parts.push(...quiet([part(box(halfX * 2, 0.16, halfZ * 2), "#7d5539", { p: [x, 0.02, z] })]));
  };
  const grown: Geo[] = [];
  // Cabbages, carrots, lettuces and strawberries, each in a bed of its own.
  const BEDS = [
    [1.9, -3, 2, 1.5, "cabbage"],
    [2.4, 0.6, 1.6, 1.2, "carrot"],
    [-0.9, 3.4, 2, 1.1, "lettuce"],
    [-1.4, -0.4, 1.1, 1.4, "berry"],
  ] as const;
  for (const [x, z, halfX, halfZ, kind] of BEDS) {
    bed(x, z, halfX, halfZ);
    const [cols, rows] = [Math.round(halfX * 2 / 0.72), Math.round(halfZ * 2 / 0.78)];
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const px = x - halfX + ((i + 0.5) * halfX * 2) / cols + randRange(rng, -0.05, 0.05);
        const pz = z - halfZ + ((j + 0.5) * halfZ * 2) / rows;
        if (kind === "cabbage") grown.push(part(ball(0.23, 0), "#a5d58b", { p: [px, 0.24, pz], s: [1, 0.8, 1] }), part(cone(0.34, 0.24, 6), "#74ad63", { p: [px, 0.105, pz], r: [Math.PI, 0, 0] }));
        else if (kind === "carrot") grown.push(part(cone(0.09, 0.16, 6), FRUIT.pumpkin, { p: [px, 0.13, pz], r: [Math.PI, 0, 0] }), part(cone(0.13, 0.42, 5), "#6faa4f", { p: [px, 0.36, pz], r: [Math.PI, 0, 0] }));
        else if (kind === "lettuce") grown.push(part(cone(0.3, 0.26, 7), "#93c45a", { p: [px, 0.2, pz], r: [Math.PI, 0, 0] }), part(cone(0.17, 0.2, 5), "#c9e88f", { p: [px, 0.3, pz] }));
        else grown.push(part(ball(0.2, 0), "#5f9a4f", { p: [px, 0.16, pz], s: [1, 0.7, 1] }), part(ball(0.06, 0), FRUIT.apple, { p: [px + 0.1, 0.2, pz + 0.14] }));
      }
    }
  }
  // Two wigwams of bean poles.
  for (const [x, z] of [[-3.9, 3.9], [4.3, 3.6]]) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      parts.push(part(rod([x + Math.sin(a) * 0.55, 0, z + Math.cos(a) * 0.55], [x - Math.sin(a) * 0.06, 2.2, z - Math.cos(a) * 0.06], 0.03, 4), TIMBER.pale));
      for (const t of [0.25, 0.5, 0.75]) grown.push(part(ball(0.17, 0), t === 0.5 ? LEAF.hedgeTop : LEAF.hedge, { p: [x + Math.sin(a) * 0.55 * (1 - t), 2.2 * t, z + Math.cos(a) * 0.55 * (1 - t)], s: [1, 1.2, 1] }));
      grown.push(part(ball(0.06, 0), CLOTH.coral, { p: [x + Math.sin(a + 0.4) * 0.36, 1 + 0.16 * i, z + Math.cos(a + 0.4) * 0.36] }));
    }
  }
  for (const p of PUMPKINS) {
    const [x, z, r] = [p.x - KITCHEN_GARDEN.x, p.z - KITCHEN_GARDEN.z, p.radius];
    parts.push(...put(pumpkin(r), x, 0, z, x));
    grown.push(part(cylinder(0.05, 0.09, 0.26, 6), LEAF.hedgeDark, { p: [x, r * 1.4, z], r: [0.2, 0, 0.15] }));
  }
  parts.push(...quiet(grown));
  parts.push(...put(signPost("garden", 0.5, CLOTH.moss), -4.6, 0, 5.3, -0.2));
  return whole(parts);
}

/** A pennant for the top of a wall. */
export const buildPennant = (colour: string): Geo => whole(pennant(1.7, 1.1, colour));
export { FLAGS, archDoor, archShape, dome, finial, PAVING };
