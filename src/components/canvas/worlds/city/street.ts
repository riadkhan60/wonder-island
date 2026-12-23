/**
 * What stands along the streets of Cogwheel City: the lamps, the start
 * banner and the little flags between the first four of them, the posts that
 * carry the letter tube, the stands that hold the great gears up over the
 * rooftops, the frame of the drum that turns the pavement, the two big
 * boards games are played on, the bridges, the reels of wire to climb and
 * the coil to bounce on. What never moves is modelled where it stands, on
 * the real map; what a component places is modelled at nothing.
 */
import * as THREE from "three";
import { CANAL, GEAR_BOARD, GEAR_TRAIN_Z, SPARK_BOARD, SWITCH_SITE } from "@/game/world/city/sites";
import { ENGINE, FLOWER_BOX, FOOTBRIDGE, HOUSES, LAMPS, POSTS, WHEELHOUSE } from "@/game/world/city/layout";
import { GREAT_GEARS } from "@/game/world/city/greatGears";
import { BASE_HEIGHT, terrainHeight } from "@/game/world/city/terrain";
import { TUBE, TUBE_LINE } from "@/game/world/city/tube";
import { BRIDGE_RAIL_INSET, bridgeDeckHeight } from "@/game/world/props";
import type { BouncerSpec, BridgeSpec, StepSpec } from "@/game/world/types";
import { ball, box, cylinder, dome, extrude, merge, paint, paintFaces, part, rod, sheet, softBox, torus, tube, turned, turnTo, type Triangle, twoSided, type Vec3 } from "../../lib/geometry";
import { buildFlowerBox, SIZES } from "./buildings";
import { withoutBack, type Geo } from "./kit";
import { BRASS, COPPER, ENAMEL, PANE, PAVING, RACE, SIGN_PAINT, STEEL, WALL, WOOD } from "./palette";
import { sparkSpot, SWITCH } from "./play";
import { LEVER_ARM } from "./sparkPieces";

const TO_SOUTH: Vec3 = [Math.PI / 2, 0, 0];

/** How high a lamp is: the four masts by the race road, and all the others. */
export const LAMP_HIGH = { mast: 6.5, street: 3.7 } as const;
/** The four lamps that hold the banner and the flags up. */
export const MASTS = LAMPS.slice(0, 4);

/** A street lamp: a copper post with a warm globe on top, and at its foot the little battery it runs on. */
export function buildLamp(high: number): Geo {
  return merge([
    part(cylinder(0.2, 0.28, 0.5, 9), COPPER.deep, { p: [0, 0.1, 0] }),
    part(cylinder(0.075, 0.12, high - 0.4, 7), COPPER.mid, { p: [0, high / 2 + 0.1, 0] }),
    part(cylinder(0.16, 0.16, 0.12, 9), BRASS.mid, { p: [0, high * 0.55, 0] }),
    part(turned([[0.06, high - 0.2], [0.24, high], [0.2, high + 0.05], [0, high + 0.05]], 10), COPPER.dark),
    part(ball(0.34, 2), PANE.warm, { p: [0, high + 0.34, 0] }),
    part(dome(0.27, 10, 3), COPPER.dark, { p: [0, high + 0.56, 0], s: [1, 0.6, 1] }),
    part(ball(0.07, 0), BRASS.light, { p: [0, high + 0.76, 0] }),
    // The battery: a little tin, red with a yellow end and a round stud on top.
    part(cylinder(0.12, 0.12, 0.26, 9), ENAMEL.red, { p: [0.33, 0.13, 0] }),
    part(cylinder(0.122, 0.122, 0.09, 9), ENAMEL.yellow, { p: [0.33, 0.29, 0] }),
    part(cylinder(0.04, 0.04, 0.05, 6), STEEL.light, { p: [0.33, 0.36, 0] }),
    paint(rod([0.3, 0.36, 0], [0.09, 0.52, 0], 0.02, 4), ENAMEL.red),
  ]);
}

/** The start banner: where it hangs, how high its lower edge is over the road, and how high the cloth is. */
export const BANNER = { x: MASTS[1].x, from: MASTS[3].z, to: MASTS[1].z, low: 4.5, high: 1.25, sag: 0.3 } as const;

/** The banner over the start of the race: chequers above and below, and three brass cogs on blue between them, seen from both sides. */
export function buildBanner(): Geo {
  const { x, from, to, low, high, sag } = BANNER;
  const [columns, rows] = [28, 5];
  const ground = BASE_HEIGHT + low;
  const at = (t: number, up: number): Vec3 => [x, ground + up * high - sag * (1 - (2 * t - 1) ** 2), from + 0.12 + (to - from - 0.24) * t];
  const cloth = sheet(Array.from({ length: columns + 1 }, (_, i) => Array.from({ length: rows + 1 }, (__, k) => at(i / columns, k / rows))), "each");
  const painted = paintFaces(cloth, (p) => {
    const t = (p.z - from - 0.12) / (to - from - 0.24);
    const row = Math.floor(((p.y - ground + sag * (1 - (2 * t - 1) ** 2)) / high) * rows);
    const column = Math.floor(t * columns);
    if (row === 0 || row === rows - 1) return (row === 0 ? column : column + 1) % 2 ? RACE.start : ENAMEL.cream;
    return ENAMEL.blue;
  });
  const emblem = (t: number, side: number) => {
    const [, y, z] = at(t, 0.5);
    const middle: Vec3 = [x + side * 0.03, y, z];
    return [
      part(cylinder(0.27, 0.27, 0.04, 12), BRASS.light, { p: middle, r: [0, 0, Math.PI / 2] }),
      ...Array.from({ length: 6 }, (_, k) => part(box(0.04, 0.13, 0.74), BRASS.light, { p: middle, r: [(k * Math.PI) / 6, 0, 0] })).filter((_, k) => k % 2 === 0),
      part(cylinder(0.1, 0.1, 0.06, 8), ENAMEL.blue, { p: middle, r: [0, 0, Math.PI / 2] }),
    ];
  };
  return merge([painted, ...[-1, 1].flatMap((side) => [0.25, 0.5, 0.75].flatMap((t) => emblem(t, side)))]);
}

/** Little flags on a cord between the two masts on the west side of the avenue. */
export function buildFlags(): Geo {
  const [a, b] = [MASTS[0], MASTS[2]];
  const colours = [ENAMEL.red, ENAMEL.yellow, ENAMEL.teal, ENAMEL.cream, ENAMEL.blue];
  const at = (t: number): Vec3 => [a.x, BASE_HEIGHT + 6 - 0.75 * (1 - (2 * t - 1) ** 2), a.z + (b.z - a.z) * t];
  const flags = 14;
  return merge([
    ...Array.from({ length: 12 }, (_, i) => paint(rod(at(i / 12), at((i + 1) / 12), 0.025, 4), ENAMEL.cream)),
    ...Array.from({ length: flags }, (_, i) => {
      const [p, q] = [at((i + 0.14) / flags), at((i + 0.86) / flags)];
      const tip: Vec3 = [p[0], (p[1] + q[1]) / 2 - 0.72, (p[2] + q[2]) / 2];
      return paint(twoSided([[p, q, tip]] as Triangle[], "each"), colours[i % colours.length]);
    }),
  ]);
}

/** Where the letter tube passes over a post, and the way it runs there. */
export function tubeOverPost(post: { x: number; z: number }): { at: THREE.Vector3; along: THREE.Vector3 } {
  let best = 0;
  TUBE_LINE.forEach((p, i) => {
    if (Math.hypot(p.x - post.x, p.z - post.z) < Math.hypot(TUBE_LINE[best].x - post.x, TUBE_LINE[best].z - post.z)) best = i;
  });
  const [before, after] = [TUBE_LINE[Math.max(0, best - 1)], TUBE_LINE[Math.min(TUBE_LINE.length - 1, best + 1)]];
  return { at: new THREE.Vector3(TUBE_LINE[best].x, TUBE_LINE[best].y, TUBE_LINE[best].z), along: new THREE.Vector3(after.x - before.x, after.y - before.y, after.z - before.z).normalize() };
}

/** One of the tall posts, up to the ring that holds the tube. */
export function buildPost(index: number): Geo {
  const post = POSTS[index];
  const { at, along } = tubeOverPost(post);
  const top = at.y - TUBE.radius - 0.1;
  const foot: Vec3 = [post.x, post.y, post.z];
  return merge([
    part(cylinder(0.36, 0.46, 0.7, 10), WALL.plinth, { p: [foot[0], foot[1] + 0.15, foot[2]] }),
    paint(rod([post.x, post.y + 0.3, post.z], [at.x, top, at.z], 0.2, 8), COPPER.mid),
    ...[0.25, 0.5, 0.75].map((t) => part(cylinder(0.27, 0.27, 0.2, 8), COPPER.dark, { p: [post.x + (at.x - post.x) * t, post.y + (top - post.y) * t, post.z + (at.z - post.z) * t] })),
    part(torus(TUBE.radius + 0.1, 0.1, 20, 6), COPPER.dark, { p: [at.x, at.y, at.z], r: turnTo(along, new THREE.Vector3(0, 0, 1)) }),
  ]);
}

/** How far behind the great gears the stands are that hold them up. */
const STAND_Z = GEAR_TRAIN_Z - 0.5;

/** The stands of the great gears: poles up from the roofs to a brass bearing behind the middle of each. The first gear is on the water wheel's own shaft, in the wall of the wheelhouse. */
export function buildGearStands(): Geo {
  const row = HOUSES.filter((house) => house.z === GEAR_TRAIN_Z);
  const roofs = [
    { from: WHEELHOUSE.x - SIZES.wheelhouse.half, to: WHEELHOUSE.x + SIZES.wheelhouse.half, y: BASE_HEIGHT + SIZES.wheelhouse.wall, z: WHEELHOUSE.z + SIZES.wheelhouse.half - 0.1 },
    ...row.map((house) => ({ from: house.x - SIZES.house.half, to: house.x + SIZES.house.half, y: house.y + house.height, z: STAND_Z })),
  ];
  const pieces = GREAT_GEARS.slice(1).flatMap((gear) => {
    // A foot on the nearest roof to either side, or two feet on the roof that is right under it.
    const near = roofs.filter((roof) => gear.x > roof.from - 3.6 && gear.x < roof.to + 3.6);
    const feet = near.flatMap((roof) => {
      const inner = [roof.from + 0.35, roof.to - 0.35];
      return (gear.x > inner[0] && gear.x < inner[1] ? inner.map((x) => (Math.abs(x - gear.x) > 1.5 ? gear.x + Math.sign(x - gear.x) * 1.5 : x)) : [gear.x <= inner[0] ? inner[0] : inner[1]]).map((x) => ({ x, y: roof.y, z: roof.z }));
    });
    return [
      ...feet.map((foot) => paint(rod([foot.x, foot.y - 0.05, foot.z], [gear.x, gear.y, STAND_Z], 0.1, 6), COPPER.dark)),
      ...feet.map((foot) => part(cylinder(0.2, 0.24, 0.16, 8), COPPER.deep, { p: [foot.x, foot.y + 0.05, foot.z] })),
      part(cylinder(0.24, 0.24, 0.34, 10), BRASS.mid, { p: [gear.x, gear.y, STAND_Z], r: TO_SOUTH }),
    ];
  });
  return merge(pieces);
}

/** The drum that turns the pavement: how high its middle is over the ground, and how big it is. */
export const DRUM = { up: 2, radius: 0.85, long: 1.3 } as const;

/** What the drum turns in: two uprights on a plinth with a red box between them, a dial on that, and the casing its shaft runs down to the end of the moving pavement in. */
export function buildEngine(): Geo {
  const { x, y, z } = ENGINE;
  const reach = DRUM.long / 2 + 0.16;
  return merge([
    part(box(1.9, 0.6, 2.2), WALL.plinth, { p: [x, y, z] }),
    part(softBox(1.5, 0.75, 1.36, 0.08, 1), ENAMEL.red, { p: [x, y + 0.62, z] }),
    // The dial, on the side of the street behind the houses, its hand on "slowly".
    part(cylinder(0.27, 0.27, 0.06, 14), ENAMEL.cream, { p: [x + 0.76, y + 0.64, z], r: [0, 0, Math.PI / 2] }),
    part(torus(0.27, 0.04, 14, 4), BRASS.mid, { p: [x + 0.78, y + 0.64, z], r: [0, Math.PI / 2, 0] }),
    paint(rod([x + 0.8, y + 0.64, z], [x + 0.8, y + 0.78, z + 0.16], 0.025, 4), COPPER.deep),
    ...[-1, 1].flatMap((side) => [
      part(box(0.42, DRUM.up + 0.1, 0.16), COPPER.dark, { p: [x, y + DRUM.up / 2 + 0.05, z + side * reach] }),
      part(cylinder(0.3, 0.3, 0.22, 12), BRASS.mid, { p: [x, y + DRUM.up, z + side * reach], r: TO_SOUTH }),
      paint(rod([x - 0.75, y + 0.25, z + side * reach], [x, y + DRUM.up - 0.3, z + side * reach], 0.07, 5), COPPER.mid),
      paint(rod([x + 0.75, y + 0.25, z + side * reach], [x, y + DRUM.up - 0.3, z + side * reach], 0.07, 5), COPPER.mid),
    ]),
    // The casing, half sunk in the ground: Milo walks over it.
    paint(rod([x + 0.7, y + 0.02, z + 1], [-4.5, y + 0.02, 18.4], 0.16, 7), COPPER.mid),
    ...[0.3, 0.7].map((t) => part(box(0.5, 0.1, 0.3), COPPER.dark, { p: [x + 0.7 + (-4.5 - x - 0.7) * t, y + 0.14, z + 1 + (18.4 - z - 1) * t], r: [0, 0.75, 0] })),
  ]);
}

/** An upright board on two legs in a copper frame, its face to the south at `z`: what is on it is drawn by the game that is played at it. */
function board(site: { x: number; z: number; width: number; height: number; foot: number }, panel: string): Geo[] {
  const { x, z, width, height, foot } = site;
  const [low, high] = [BASE_HEIGHT + foot, BASE_HEIGHT + foot + height];
  const middle = (low + high) / 2;
  return [
    part(box(width, height, 0.16), panel, { p: [x, middle, z - 0.08] }),
    ...[low - 0.09, high + 0.09].map((y) => part(box(width + 0.56, 0.24, 0.34), COPPER.mid, { p: [x, y, z - 0.1] })),
    ...[-1, 1].flatMap((side) => [
      part(box(0.28, height + 0.36, 0.34), COPPER.mid, { p: [x + side * (width / 2 + 0.14), middle, z - 0.1] }),
      part(box(0.28, foot + 0.5, 0.34), COPPER.dark, { p: [x + side * (width / 2 + 0.14), BASE_HEIGHT + foot / 2 - 0.25, z - 0.1] }),
      ...[low, high].map((y) => part(cylinder(0.11, 0.11, 0.42, 8), BRASS.light, { p: [x + side * (width / 2 + 0.14), y, z - 0.1], r: TO_SOUTH })),
    ]),
  ];
}

/** The colours of the two big boards, behind what is played on them, and of the leaf with the big switch. */
export const BOARD_PAINT = { gears: "#356a78", sparks: "#2f4a7e", switch: "#26406f" } as const;
export const buildGearBoard = (): Geo => merge(board(GEAR_BOARD, BOARD_PAINT.gears));
/** Greta's board and the leaf beside it with the big switch, under a little roof of their own. The lever goes over from a pale eye at the left, where it is off, to a golden spark at the right. */
export const buildSparkBoard = (): Geo => {
  const { x, z, width, height, foot } = SPARK_BOARD;
  const top = BASE_HEIGHT + foot + height;
  const [west, east] = [x - width / 2 - 0.14, SWITCH_SITE.x + SWITCH_SITE.width / 2 + 0.14];
  const turns = sparkSpot(SWITCH.x, SWITCH.y, 0);
  const eye = (side: number) => [turns.x + side * Math.sin(SWITCH.swing) * LEVER_ARM, turns.y + Math.cos(SWITCH.swing) * LEVER_ARM] as const;
  const [[offX, offY], [onX, onY]] = [eye(-1), eye(1)];
  const star = new THREE.Shape(Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8).map((angle, i) => new THREE.Vector2(Math.cos(angle) * (i % 2 ? 0.12 : 0.24), Math.sin(angle) * (i % 2 ? 0.12 : 0.24))));
  return merge([
    ...board(SPARK_BOARD, BOARD_PAINT.sparks),
    ...board({ ...SPARK_BOARD, x: SWITCH_SITE.x, width: SWITCH_SITE.width }, BOARD_PAINT.switch),
    part(box(east - west + 0.82, 0.14, 1), ENAMEL.teal, { p: [(west + east) / 2, top + 0.42, z - 0.05], r: [0.16, 0, 0] }),
    ...[west, x + width / 2 + 0.14, east].map((post) => part(box(0.2, 0.4, 0.2), COPPER.dark, { p: [post, top + 0.26, z - 0.1] })),
    part(withoutBack(cylinder(0.34, 0.38, 0.08, 20).rotateX(Math.PI / 2)), ENAMEL.cream, { p: [turns.x, turns.y, z + 0.04] }),
    part(withoutBack(torus(0.15, 0.035, 16, 4)), SIGN_PAINT.unlit, { p: [offX, offY, z + 0.02] }),
    part(withoutBack(extrude(star, 0.03, 0)), SIGN_PAINT.lit, { p: [onX, onY, z + 0.02] }),
  ]);
};

/** Stone coping along both banks of the canal, but for where the race road crosses it. */
export function buildCoping(): Geo {
  const reach = CANAL.halfWidth + CANAL.bank + 0.1;
  const pieces: Geo[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0, x = -81; x < CANAL.end + 2; i++, x += 1.5) {
      if (Math.abs(x + 62) < 6.4 || Math.abs(x - FOOTBRIDGE.x) < 1.9) continue;
      const z = CANAL.z + side * reach;
      if (terrainHeight(x, z) < BASE_HEIGHT - 0.25) continue;
      pieces.push(part(box(1.4, 0.3, 0.5), i % 3 ? WALL.plinth : PAVING.tiles[1], { p: [x, terrainHeight(x, z) - 0.04, z] }));
    }
  }
  return merge(pieces);
}

/** A bridge of pale planks on copper hoops, with brass hand rails: over the canal, and from roof to roof. In its own space z runs along it, and y is the real height. */
export function buildCityBridge(bridge: BridgeSpec): Geo {
  const { length, width } = bridge;
  const planks = Math.round(length / 0.7);
  const step = length / planks;
  const y = (s: number) => bridgeDeckHeight(bridge, s);
  const slope = (s: number) => -Math.atan((y(s + 0.1) - y(s - 0.1)) / 0.2);
  const posts = Math.max(3, Math.round(length / 1.9) + 1);
  const rail = 0.85;
  return merge([
    ...Array.from({ length: planks }, (_, i) => -length / 2 + (i + 0.5) * step).map((s, i) => part(softBox(width, 0.14, step * 0.92, 0.04, 1), [WOOD.light, "#f0d3a4", WOOD.light, WOOD.mid][i % 4], { p: [0, y(s) - 0.07, s], r: [slope(s), 0, 0] })),
    ...[-1, 1].flatMap((side) => {
      const x = side * (width / 2 - BRIDGE_RAIL_INSET);
      const spots = Array.from({ length: posts }, (_, i) => -length / 2 + 0.25 + (i * (length - 0.5)) / (posts - 1));
      return [
        ...spots.flatMap((s) => [part(cylinder(0.06, 0.08, rail + 0.2, 6), COPPER.mid, { p: [x, y(s) + rail / 2 - 0.05, s] }), part(ball(0.12, 1), BRASS.light, { p: [x, y(s) + rail + 0.08, s] })]),
        ...spots.slice(1).flatMap((s, i) => [rail - 0.02, rail * 0.5].map((up) => paint(rod([x, y(spots[i]) + up, spots[i]], [x, y(s) + up, s], up > 0.6 ? 0.05 : 0.032, 5), up > 0.6 ? BRASS.mid : COPPER.dark))),
        paint(tube(Array.from({ length: 7 }, (_, i) => -length / 2 + 0.1 + (i * (length - 0.2)) / 6).map((s) => ({ p: [x, y(s) - 0.2, s] as Vec3, r: 0.09 })), 6, 2), COPPER.dark),
      ];
    }),
  ]);
}

/** A great wooden reel of copper wire, lying flat, to hop up on. */
export function buildReel(step: StepSpec): Geo {
  const { radius, height } = step;
  const turns = Math.max(3, Math.round((height - 0.4) / 0.33));
  const [low, high] = [0.2, height - 0.2];
  const wire: [number, number][] = Array.from({ length: turns }, (_, i) => i).flatMap((i) => {
    const each = (high - low) / turns;
    return [[radius * 0.8, low + each * i], [radius * 0.88, low + each * (i + 0.5)]] as [number, number][];
  });
  return merge([
    ...[0.1 - 0.15, height - 0.1].map((y, i) => part(cylinder(radius, radius, i ? 0.2 : 0.5, 16), WOOD.mid, { p: [0, y, 0] })),
    // The wire: every other half of a turn darker, so that each is seen.
    paintFaces(turned([...wire, [radius * 0.8, high]], 16), (p) => (Math.floor(((p.y - low) / (high - low)) * turns * 2) % 2 ? COPPER.light : COPPER.mid)),
    // The top: a ring of paler wood, and the hole a pole would go through.
    part(cylinder(radius * 0.86, radius * 0.86, 0.012, 16), WOOD.light, { p: [0, height, 0] }),
    part(cylinder(radius * 0.2, radius * 0.2, 0.02, 10), WOOD.dark, { p: [0, height, 0] }),
    ...Array.from({ length: 4 }, (_, i) => part(box(0.05, 0.016, radius * 1.3), WOOD.mid, { p: [Math.cos((i * Math.PI) / 2) * radius * 0.52, height + 0.002, Math.sin((i * Math.PI) / 2) * radius * 0.52], r: [0, (i * Math.PI) / 2, 0], s: [1, 1, 0.42] })),
  ]);
}

/** The big copper spring, with a cushion in red and cream on top of it. */
export function buildCoil(spec: BouncerSpec): Geo {
  const { capRadius, capHeight } = spec;
  const turns = 2.6;
  const joints = Math.round(turns * 9);
  const reach = capRadius * 0.72;
  return merge([
    paint(
      tube(
        Array.from({ length: joints + 1 }, (_, i) => {
          const angle = (i / joints) * turns * Math.PI * 2;
          return { p: [Math.cos(angle) * reach, 0.06 + (i / joints) * (capHeight - 0.24), Math.sin(angle) * reach] as Vec3, r: 0.085 };
        }),
        7,
        1,
      ),
      COPPER.light,
    ),
    paintFaces(turned([[0, capHeight - 0.26], [capRadius * 0.8, capHeight - 0.26], [capRadius, capHeight - 0.13], [capRadius * 0.82, capHeight - 0.02], [0, capHeight]], 24), (p) =>
      Math.floor(((Math.atan2(p.z, p.x) + Math.PI) / (Math.PI * 2)) * 8 + 1e-6) % 2 ? ENAMEL.red : ENAMEL.cream,
    ),
    part(ball(0.17, 1), ENAMEL.yellow, { p: [0, capHeight - 0.02, 0], s: [1, 0.35, 1] }),
  ]);
}

/** The flower box in front of the lowest gear, where it stands. */
export const FLOWERS = { half: 1.35, deep: 0.42 } as const;
export const buildFlowers = (): Geo => buildFlowerBox(FLOWERS.half, FLOWERS.deep).translate(FLOWER_BOX.x, FLOWER_BOX.y, FLOWER_BOX.z);
