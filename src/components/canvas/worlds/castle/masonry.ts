/**
 * The pieces Storybook Castle is put together from: round walls and straight
 * ones in honey stone, pointed roofs in rows of slates with gold on their
 * tips, arched windows with a light in them, banners and ivy. Every piece is
 * made with its foot on y = 0, or its middle at the origin when it hangs on a
 * wall, and looks along +z.
 */
import * as THREE from "three";
import { createRng, randRange } from "@/game/core/rng";
import { at, ball, box, cylinder, disc, madeOf, paint, paintGradient, part, rod, starShape, twoSided, type Triangle, type Vec3 } from "../../lib/geometry";
import { CLOTH, LEAF, ROOF, STONE, TIMBER, WINDOW } from "./palette";
import { quiet } from "./shade";

export { quiet, whole } from "./shade";

export type Geo = THREE.BufferGeometry;

/** Puts a group of painted pieces somewhere, turned about the upright. */
export const put = (parts: Geo[], x: number, y: number, z: number, yaw = 0): Geo[] => parts.map((g) => at(g, { p: [x, y, z], r: [0, yaw, 0] }));

/** A flat patch of paint given by its four corners, going round it as seen from the side it is lit on. */
export function patch(corners: readonly [Vec3, Vec3, Vec3, Vec3], colour: string): Geo {
  const [a, b, c, d] = corners;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.computeVertexNormals();
  return paint(g, colour);
}

/** A flat shape that looks along +z, painted; its middle where the shape's own is. */
export function cutOut(shape: THREE.Shape, colour: string, curves = 6): Geo {
  const g = new THREE.ShapeGeometry(shape, curves);
  g.deleteAttribute("uv");
  return paint(g, colour);
}

// ---------------------------------------------------------------------------
// Walls
// ---------------------------------------------------------------------------

/** The three shades single stones show in on a wall. */
const SHOWN = [STONE.pale, STONE.mid, STONE.dark] as const;

/** A round wall that leans in a little, darker at its foot, with a few of its stones showing. Open at the top. */
export function roundWall(foot: number, top: number, high: number, seed: number, stones = 26, sides = 18): Geo[] {
  const rng = createRng(seed);
  const radiusAt = (y: number) => foot + ((top - foot) * y) / high + 0.012;
  const parts = [paintGradient(at(cylinder(top, foot, high + 0.4, sides, true), { p: [0, high / 2 - 0.2, 0] }), STONE.mid, STONE.light)];
  for (let i = 0; i < stones; i++) {
    const y = randRange(rng, 0.3, high - 0.9);
    const angle = rng() * Math.PI * 2;
    const [wide, tall] = [randRange(rng, 0.42, 0.72), randRange(rng, 0.24, 0.34)];
    // The wall is drawn with flat sides, so a stone lies on the side it is on, not on the true round.
    const side = (Math.floor((angle / (Math.PI * 2)) * sides) + 0.5) * ((Math.PI * 2) / sides);
    const inner = Math.cos(Math.PI / sides);
    const on = (across: number, up: number): Vec3 => {
      const r = radiusAt(up) * inner;
      return [Math.sin(side) * r + Math.cos(side) * across, up, Math.cos(side) * r - Math.sin(side) * across];
    };
    const room = Math.max(0, radiusAt(y) * Math.sin(Math.PI / sides) - wide / 2 - 0.02);
    const middle = randRange(rng, -room, room);
    parts.push(...quiet([patch([on(middle - wide / 2, y), on(middle + wide / 2, y), on(middle + wide / 2, y + tall), on(middle - wide / 2, y + tall)], SHOWN[i % 3])]));
  }
  return parts;
}

/** The crown of a round tower: a wider ring on a row of little brackets. */
export function crown(radius: number, y: number, high = 0.55, brackets = 12): Geo[] {
  return [
    part(cylinder(radius + 0.24, radius + 0.2, high, 18, true), STONE.pale, { p: [0, y + high / 2, 0] }),
    ...quiet([part(cylinder(radius + 0.2, radius - 0.02, 0.22, 18, true), STONE.dark, { p: [0, y - 0.11, 0] })]),
    ...quiet(
      Array.from({ length: brackets }, (_, i) => {
        const angle = (i / brackets) * Math.PI * 2;
        return part(box(0.2, 0.3, 0.26), STONE.mid, { p: [Math.sin(angle) * (radius + 0.08), y - 0.16, Math.cos(angle) * (radius + 0.08)], r: [0, angle, 0] });
      }),
    ),
  ];
}

/** Stones that show on a straight wall that looks along +z, scattered over a stretch of it. */
export function shownStones(wide: number, low: number, high: number, z: number, count: number, seed: number): Geo[] {
  const rng = createRng(seed);
  return quiet(
    Array.from({ length: count }, (_, i) => {
      const [w, h] = [randRange(rng, 0.42, 0.75), randRange(rng, 0.24, 0.34)];
      const x = randRange(rng, -wide / 2, wide / 2 - w);
      const y = randRange(rng, low, Math.max(low, high - h));
      return patch([[x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z]], SHOWN[i % 3]);
    }),
  );
}

/** How a low wall is made up, from the ground: a wider foot, the wall, a paler course of stones, and rounded teeth on top. Its whole height is the height of what stops Milo. */
const TOOTH = { wide: 0.7, gap: 0.55, high: 0.42 } as const;

/** A low wall along x, its middle at the origin, `long` metres of it. */
export function lowWall(long: number, high: number, thick: number, seed: number): Geo[] {
  const body = high - TOOTH.high;
  const teeth = Math.max(1, Math.round((long - TOOTH.gap) / (TOOTH.wide + TOOTH.gap)));
  const step = long / teeth;
  const stones = Math.round(long * 0.85);
  return [
    paintGradient(at(box(long, body + 0.4, thick), { p: [0, body / 2 - 0.2, 0] }), STONE.mid, STONE.light),
    ...quiet([part(box(long, 0.75, thick + 0.18), STONE.dark, { p: [0, -0.02, 0] }), part(box(long, 0.17, thick + 0.16), STONE.pale, { p: [0, body - 0.05, 0] })]),
    ...Array.from({ length: teeth }, (_, i) => paintGradient(at(box(TOOTH.wide, TOOTH.high, thick - 0.04), { p: [-long / 2 + (i + 0.5) * step, body + TOOTH.high / 2 - 0.001, 0] }), STONE.light, STONE.pale)),
    ...shownStones(long - 0.4, 0.45, body - 0.2, thick / 2 + 0.012, stones, seed),
    ...put(shownStones(long - 0.4, 0.45, body - 0.2, thick / 2 + 0.012, stones, seed + 1), 0, 0, 0, Math.PI),
  ];
}

// ---------------------------------------------------------------------------
// Roofs
// ---------------------------------------------------------------------------

/** The gold on the tip of a roof: a ball, a stem and a star, `tall` metres of it from the origin up. */
export function finial(tall: number, colour: string = ROOF.gold): Geo[] {
  const star = tall * 0.3;
  return [
    part(cylinder(tall * 0.035, tall * 0.07, tall * 0.5, 6, true), colour, { p: [0, tall * 0.4, 0] }),
    ...quiet([
      part(ball(tall * 0.17, 0), colour, { p: [0, tall * 0.12, 0] }),
      // Two flat stars, crossed, each seen from both sides, so that it is a star from everywhere.
      ...[0, 1, 2, 3].map((turn) => at(cutOut(starShape(star, star * 0.5), colour), { p: [0, tall - star, 0], r: [0, (turn * Math.PI) / 2, 0] })),
    ]),
  ];
}

/** A pointed roof over a round tower: rows of slates in two shades, each row lapping a little over the one below, and gold on its tip. `radius` is how far its eaves reach and `tall` how high it is from the eaves to the end of the gold. */
export function pointedRoof(radius: number, tall: number, slates: readonly string[], sides = 16): Geo[] {
  const gold = Math.min(1.1, tall * 0.2);
  const rise = tall - gold * 0.92;
  const rows = Math.max(4, Math.round(rise / 0.72));
  const reach = (t: number) => radius * (1 - t) ** 1.2;
  return [
    ...Array.from({ length: rows }, (_, i) => {
      const [low, high] = [i / rows, (i + 1) / rows];
      const y = (low * rise + high * rise) / 2;
      return part(cylinder(Math.max(0.03, reach(high) - 0.02), reach(low) + 0.05, rise / rows, sides, true), slates[i % slates.length], { p: [0, y, 0], r: [0, (i % 2) * (Math.PI / sides), 0] });
    }),
    // The dark underside of the eaves.
    ...quiet([part(disc(radius + 0.05, sides), ROOF.under, { r: [Math.PI, 0, 0] })]),
    ...put(finial(gold), 0, rise - 0.08, 0),
  ];
}

/** One slope of a straight roof as rows of slates, or of thatch when it is thick: it goes up from the eaves at the origin, along x, and away from +z. */
export function slope(long: number, deep: number, rise: number, slates: readonly string[], rows: number, thick = 0.1): Geo[] {
  const lean = Math.atan2(rise, deep);
  const run = Math.hypot(rise, deep) / rows;
  return Array.from({ length: rows }, (_, i) => {
    const middle = (i + 0.5) * run;
    // Each row is tipped up a little at its lower edge, over the row below it.
    return part(box(long, thick, run + 0.05), slates[i % slates.length], { p: [0, Math.sin(lean) * middle + thick / 2, -Math.cos(lean) * middle], r: [lean - 0.05, 0, 0] });
  });
}

// ---------------------------------------------------------------------------
// Windows, doors, banners and ivy
// ---------------------------------------------------------------------------

/** An opening with straight sides and a round top, its foot at y = 0. */
export function archShape(wide: number, tall: number): THREE.Shape {
  const half = wide / 2;
  const spring = tall - half;
  const shape = new THREE.Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(half, 0);
  shape.lineTo(half, spring);
  shape.absarc(0, spring, half, 0, Math.PI, false);
  shape.closePath();
  return shape;
}

/** An arched window with a warm light in it, in a pale frame with a sill; its middle at the origin. */
export function archWindow(wide: number, tall: number, box_ = false, glass: string = WINDOW.lit): Geo[] {
  const parts = [
    ...put([part(plaque(archShape(wide + 0.22, tall + 0.18), 0.12, 3), WINDOW.frame)], 0, -tall / 2 - 0.09, 0),
    ...put([cutOut(archShape(wide, tall), glass, 3)], 0, -tall / 2, 0.075),
    part(box(0.05, tall - 0.04, 0.03), WINDOW.frame, { p: [0, 0, 0.085] }),
    part(box(wide - 0.04, 0.05, 0.03), WINDOW.frame, { p: [0, tall * 0.12, 0.085] }),
    part(box(wide + 0.4, 0.1, 0.24), STONE.pale, { p: [0, -tall / 2 - 0.12, 0.08] }),
  ];
  // A box of flowers on the sill of some.
  if (box_) {
    parts.push(part(box(wide + 0.3, 0.2, 0.22), TIMBER.dark, { p: [0, -tall / 2 + 0.02, 0.16] }));
    [-1, -0.33, 0.33, 1].forEach((k, i) => parts.push(part(ball(0.13, 0), [CLOTH.rose, CLOTH.gold, CLOTH.cream, CLOTH.rose][i], { p: [k * wide * 0.42, -tall / 2 + 0.2, 0.17] })));
  }
  return quiet(parts);
}

/** A shape as a slab of an even thickness, looking along +z. */
export function slab(shape: THREE.Shape, deep: number, curves = 6): Geo {
  const g = new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: curves });
  g.deleteAttribute("uv");
  return g.translate(0, 0, -deep / 2);
}

/** A slab that stands against a wall: without its back, which nobody sees. */
export function plaque(shape: THREE.Shape, deep: number, curves = 6): Geo {
  const g = slab(shape, deep, curves);
  const { normal } = g.attributes;
  g.setIndex(Array.from({ length: normal.count }, (_, i) => i).filter((i) => normal.getZ(i - (i % 3)) > -0.5));
  return g;
}

/** A round-topped door of planks with gold bands and a ring to pull; its foot on the ground. */
export function archDoor(wide: number, tall: number, colour: string): Geo[] {
  return quiet([
    part(plaque(archShape(wide + 0.36, tall + 0.2), 0.2, 5), STONE.pale),
    part(plaque(archShape(wide, tall), 0.12, 5), colour, { p: [0, 0, 0.08] }),
    ...[-0.25, 0, 0.25].map((x) => part(box(0.035, tall - wide / 2, 0.02), TIMBER.dark, { p: [x * wide, (tall - wide / 2) / 2, 0.145] })),
    ...[0.24, 0.62].map((y) => part(box(wide * 0.86, 0.09, 0.03), ROOF.gold, { p: [0, y * tall, 0.15] })),
    part(ball(0.07, 1), ROOF.gold, { p: [wide * 0.3, tall * 0.44, 0.19] }),
  ]);
}

/** What a banner shows. */
export type Emblem = "star" | "book" | "crown";

function emblem(kind: Emblem, size: number, colour: string): Geo[] {
  if (kind === "star") return [cutOut(starShape(size, size * 0.5), colour)];
  const shape = new THREE.Shape();
  if (kind === "crown") {
    const [w, h] = [size * 0.95, size * 0.6];
    shape.moveTo(-w, -h);
    for (const [x, y] of [[w, -h], [w, h * 0.7], [w * 0.5, 0], [0, h * 1.1], [-w * 0.5, 0], [-w, h * 0.7]] as const) shape.lineTo(x, y);
    shape.closePath();
    return [cutOut(shape, colour)];
  }
  // An open book: two leaves that dip to the fold between them.
  return [-1, 1].map((side) => {
    const leaf = new THREE.Shape();
    const points = [[0.04, -0.5], [0.95, -0.36], [0.95, 0.58], [0.04, 0.44]].map(([x, y]) => [x * size * side, y * size] as const);
    const round = side > 0 ? points : [...points].reverse();
    leaf.moveTo(round[0][0], round[0][1]);
    for (const [x, y] of round.slice(1)) leaf.lineTo(x, y);
    leaf.closePath();
    return cutOut(leaf, colour);
  });
}

/** A banner that hangs down from the origin with a notched end, bordered, with a picture on it. Seen from both sides, but its picture only from the front. */
export function hanging(wide: number, long: number, cloth: string, edge: string, picture: Emblem | null, ink: string = CLOTH.cream): Geo[] {
  const half = wide / 2;
  const notch = wide * 0.3;
  const leaf = (h: number, inset: number): Triangle[] => {
    const [top, side, tip] = [-inset, -long + inset * 1.2, -long + notch + inset * 0.4];
    return [
      [[-h, top, 0], [-h, side, 0], [0, tip, 0]],
      [[-h, top, 0], [0, tip, 0], [h, top, 0]],
      [[h, top, 0], [0, tip, 0], [h, side, 0]],
    ];
  };
  const sewn = [
    paint(twoSided(leaf(half, 0), "each"), edge),
    ...[1, -1].map((side) => paint(at(twoSided(leaf(half - 0.1, 0.1), "each"), { p: [0, 0, side * 0.012] }), cloth)),
    ...(picture ? put(emblem(picture, wide * 0.29, ink), 0, -long * 0.4, 0.026) : []),
  ];
  return quiet([
    ...sewn.map((part) => madeOf(part, "cloth")),
    part(rod([-half - 0.12, 0, 0], [half + 0.12, 0, 0], 0.05, 5), TIMBER.dark),
  ]);
}

/** A pennant on a pole that flies to one side; its foot at the origin. */
export function pennant(tall: number, long: number, colour: string): Geo[] {
  const y = tall - 0.12;
  return [
    part(cylinder(0.035, 0.045, tall, 6, true), TIMBER.pale, { p: [0, tall / 2, 0] }),
    ...quiet([part(ball(0.08, 0), ROOF.gold, { p: [0, tall + 0.04, 0] })]),
    madeOf(
      paint(
        twoSided(
          [
            [[0.03, y, 0], [0.03, y - long * 0.5, 0], [long * 0.5, y - long * 0.2, 0.1]],
            [[0.03, y, 0], [long * 0.5, y - long * 0.2, 0.1], [long * 0.5, y - long * 0.08, 0.1]],
            [[long * 0.5, y - long * 0.08, 0.1], [long * 0.5, y - long * 0.2, 0.1], [long, y - long * 0.24, -0.04]],
          ],
          "each",
        ),
        colour,
      ),
      "cloth",
    ),
  ];
}

/** A clump of leaves that lies on something and looks along +z: a low star with its middle standing out. */
export function clump(size: number, colour: string, points = 5, proud = 0.36): Geo {
  const rim = Array.from({ length: points * 2 }, (_, i) => {
    const angle = (i / (points * 2)) * Math.PI * 2;
    const r = size * (i % 2 ? 0.74 : 1);
    return [Math.cos(angle) * r, Math.sin(angle) * r, 0];
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, size * proud, ...rim.flat()], 3));
  g.setIndex(rim.flatMap((_, i) => [0, i + 1, ((i + 1) % rim.length) + 1]));
  g.computeVertexNormals();
  return paint(g, colour);
}

/** A patch of ivy on a wall that looks along +z: clumps of leaves that spread upwards from its foot. */
export function ivy(wide: number, tall: number, seed: number, clumps = 13): Geo[] {
  const rng = createRng(seed);
  return quiet(
    Array.from({ length: clumps }, (_, i) => {
      const t = i / (clumps - 1);
      const x = randRange(rng, -1, 1) * wide * 0.5 * (0.5 + 0.5 * Math.sin(t * 2.6 + 0.4));
      const size = randRange(rng, 0.34, 0.6) * (1.15 - t * 0.5);
      return at(clump(size, i % 3 === 1 ? LEAF.ivyDark : LEAF.ivy), { p: [x, t * tall, 0.015 + (i % 3) * 0.02], r: [0, 0, rng() * 3] });
    }),
  );
}
