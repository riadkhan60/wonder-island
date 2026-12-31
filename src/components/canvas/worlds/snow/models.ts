/**
 * What stands and grows in Snowflake Hills, as plain models: nothing is placed
 * or drawn here. The island puts them where they belong, and the storybook
 * stands some of them round whoever lives there.
 */
import * as THREE from "three";
import { createRng } from "@/game/core/rng";
import { WORLD } from "@/game/world/snow/config";
import { SNOW_TUBES } from "@/game/world/snow/layout";
import type { BouncerSpec, StepSpec } from "@/game/world/types";
import {
  at,
  ball,
  capsule,
  cone,
  cylinder,
  disc,
  dome,
  extrude,
  faceted,
  madeOf,
  merge,
  paint,
  paintGradient,
  part,
  rod,
  softBox,
  starShape,
  torus,
  type Vec3,
} from "../../lib/geometry";
import { MILO, RAINBOW, WOOD } from "../../lib/palette";
import { ICE, IGLOO, PINE, SNOWMAN, TUBES } from "./palette";

const SWAY = 0.03;

function trunk(height: number, top: number, bottom: number): THREE.BufferGeometry {
  return paintGradient(at(cylinder(top, bottom, height, 7, true), { p: [0, height / 2 - 0.2, 0] }), WOOD.trunkDark, WOOD.trunk);
}

/**
 * One tier of a pine: a green skirt of needles with a thick cap of snow on
 * top. `y` is the height of the tier's middle.
 */
function tier(radius: number, height: number, y: number, needle: string, needleDark: string): THREE.BufferGeometry[] {
  const capHeight = height * 0.7;
  return [
    paintGradient(at(cone(radius, height, 9), { p: [0, y, 0] }), needleDark, needle, 0, SWAY),
    // The cap shares the tier's tip and sits a finger's width outside it.
    paintGradient(
      at(cone(radius * 0.78, capHeight, 9), { p: [0, y + (height - capHeight) / 2 + 0.035, 0] }),
      PINE.snowShade,
      PINE.snow,
      0,
      SWAY,
    ),
  ];
}

/** A short, plump pine with snow on every branch. */
export function buildPine(): THREE.BufferGeometry {
  return merge([
    trunk(1.0, 0.18, 0.28),
    ...tier(1.15, 1.5, 1.35, PINE.needle, PINE.needleDark),
    ...tier(0.9, 1.3, 2.2, PINE.needle, PINE.needleDark),
    ...tier(0.62, 1.1, 2.95, PINE.needle, PINE.needleDark),
  ]);
}

/** A tall, slim fir in a deeper green. */
export function buildTallPine(): THREE.BufferGeometry {
  return merge([
    trunk(1.5, 0.16, 0.26),
    ...tier(0.95, 1.5, 1.9, PINE.tall, PINE.tallDark),
    ...tier(0.8, 1.35, 2.75, PINE.tall, PINE.tallDark),
    ...tier(0.62, 1.2, 3.5, PINE.tall, PINE.tallDark),
    ...tier(0.42, 1.0, 4.2, PINE.tall, PINE.tallDark),
  ]);
}

/**
 * A round tree in a coat of frost. The crown is painted in greys and takes its
 * pastel colour from the instance tint; the snow on top stays white.
 */
export function buildFrostTree(): THREE.BufferGeometry {
  const frost = (geometry: THREE.BufferGeometry) => madeOf(paintGradient(geometry, "#b9b9b9", "#ffffff", 1, SWAY), "crown");
  const snowCap = (geometry: THREE.BufferGeometry) => paintGradient(geometry, PINE.snowShade, PINE.snow, 0, SWAY);
  return merge([
    trunk(2.1, 0.16, 0.28),
    frost(at(ball(1.22, 2), { p: [0, 2.75, 0], s: [1, 0.94, 1] })),
    frost(at(ball(0.7, 1), { p: [0.9, 2.2, 0.3] })),
    frost(at(ball(0.62, 1), { p: [-0.78, 2.3, -0.5] })),
    snowCap(at(ball(0.95, 1), { p: [0, 3.36, 0], s: [1, 0.5, 1] })),
    snowCap(at(ball(0.42, 1), { p: [0.94, 2.72, 0.32], s: [1, 0.5, 1] })),
    snowCap(at(ball(0.38, 1), { p: [-0.8, 2.76, -0.52], s: [1, 0.5, 1] })),
  ]);
}

/** A cluster of pointed ice crystals. Painted in greys; the instance tint gives the colour. */
export function buildCrystals(): THREE.BufferGeometry {
  const shard = (radius: number, height: number, x: number, z: number, leanX: number, leanZ: number) => {
    const geometry = cone(radius, height, 5);
    at(geometry, { p: [0, height / 2 - 0.04, 0] });
    at(geometry, { p: [x, 0, z], r: [leanX, 0, leanZ] });
    return madeOf(paintGradient(faceted(geometry), "#a8a8a8", "#ffffff", 1), "crystal");
  };
  return merge([
    shard(0.11, 0.62, 0, 0, 0, 0),
    shard(0.085, 0.42, 0.14, 0.04, 0.12, -0.42),
    shard(0.075, 0.36, -0.12, 0.07, 0.2, 0.46),
    shard(0.06, 0.26, 0.02, -0.13, -0.5, 0.05),
  ]);
}

/** A bumpy rock with a pillow of snow on top. The stone takes the instance tint; the snow stays white. */
export function buildRock(): THREE.BufferGeometry {
  const stone = ball(1, 1);
  const rng = createRng(WORLD.seed + 808);
  const positions = stone.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const bump = 0.84 + rng() * 0.3;
    positions.setXYZ(i, positions.getX(i) * bump, positions.getY(i) * bump, positions.getZ(i) * bump);
  }
  return merge([
    madeOf(paintGradient(faceted(stone), "#a9a9a9", "#ffffff", 1), "rock"),
    paintGradient(at(ball(0.78, 1), { p: [0, 0.74, 0], s: [1, 0.55, 1] }), PINE.snowShade, PINE.snow),
  ]);
}

/** A soft drift of snow. */
export function buildMound(): THREE.BufferGeometry {
  return madeOf(merge([paintGradient(dome(1, 12, 4), "#d3e2f6", "#ffffff")]), "snow");
}

/** A slab of ice adrift on the sea. It rocks a little with the waves. */
export function buildFloe(): THREE.BufferGeometry {
  return merge([paintGradient(at(cylinder(0.94, 1, 0.26, 7), { p: [0, 0, 0] }), ICE.floeEdge, ICE.floe, 0, 0.05)]);
}

/** Thickness of the slab of snow on top of each block. */
const SNOW_SLAB = 0.12;

export function buildIceStep(step: StepSpec): THREE.BufferGeometry {
  const { radius, height } = step;
  const blockTop = height - SNOW_SLAB;
  // Icicles hang from the snow in the middle of four of the block's eight faces.
  const icicle = (face: number, length: number) => {
    const angle = Math.PI / 8 + (face * Math.PI) / 4;
    return part(cone(0.055, length, 5), ICE.light, {
      p: [Math.sin(angle) * radius * 0.96, blockTop - length / 2 + 0.02, Math.cos(angle) * radius * 0.96],
      r: [Math.PI, 0, 0],
    });
  };
  return merge([
    paintGradient(
      faceted(at(cylinder(radius * 0.97, radius * 1.05, blockTop + 0.4, 8), { p: [0, (blockTop - 0.4) / 2, 0] })),
      ICE.deep,
      ICE.light,
    ),
    paintGradient(at(cylinder(radius, radius * 1.04, SNOW_SLAB, 8), { p: [0, height - SNOW_SLAB / 2, 0] }), "#dfeaf8", "#ffffff"),
    icicle(0, 0.26),
    icicle(2, 0.2),
    icicle(4, 0.3),
    icicle(6, 0.18),
  ]);
}

const STRIPES = 8;

export function buildSnowTube(spec: BouncerSpec): THREE.BufferGeometry {
  const { capRadius, capHeight } = spec;
  // A fat ring whose top is exactly as high, and as wide, as the springy part.
  const tube = capHeight / 2;
  const ring = capRadius - tube;
  const colors = TUBES[Math.max(0, SNOW_TUBES.findIndex((other) => other.id === spec.id)) % TUBES.length];
  const seat = capHeight * 0.84;
  const parts: THREE.BufferGeometry[] = [];
  const arc = (Math.PI * 2) / STRIPES;
  for (let i = 0; i < STRIPES; i++) {
    const stripe = at(torus(ring, tube, 5, 8, arc), { r: [0, 0, i * arc] });
    parts.push(paint(at(stripe, { p: [0, tube, 0], r: [Math.PI / 2, 0, 0] }), i % 2 === 0 ? colors.stripe : "#fff6ea"));
  }
  const handle = (side: number) =>
    part(torus(0.14, 0.032, 8, 4, Math.PI), WOOD.rope, { p: [side * ring, capHeight - 0.04, 0], r: [0, Math.PI / 2, 0] });
  parts.push(
    part(disc(ring, 18), colors.seat, { p: [0, seat, 0] }),
    part(extrude(starShape(0.24, 0.12), 0.02, 0, 1), "#ffffff", { p: [0, seat + 0.012, 0], r: [-Math.PI / 2, 0, 0] }),
    handle(-1),
    handle(1),
  );
  return merge(parts);
}

const DOME_RADIUS = 2.25;
const DOME_HEIGHT = 2.0;

/** Heights of the seams between courses of snow blocks. */
const COURSES = [0.5, 1.0, 1.45, 1.8] as const;
const TUNNEL_RADIUS = 0.86;
const TUNNEL_HEIGHT = 0.12;
const TUNNEL_FRONT = 2.65;

/** How wide the dome is at a height. */
function domeRadiusAt(y: number): number {
  return DOME_RADIUS * Math.sqrt(Math.max(0, 1 - (y / DOME_HEIGHT) ** 2));
}

export function buildIgloo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    paintGradient(at(dome(DOME_RADIUS, 20, 7), { s: [1, DOME_HEIGHT / DOME_RADIUS, 1] }), IGLOO.blockShade, IGLOO.block),
  ];

  // --- Snow blocks: a ring for every course, and upright joints that alternate from course to course ---
  for (const y of COURSES) {
    parts.push(part(torus(domeRadiusAt(y) + 0.005, 0.028, 24, 4), IGLOO.seam, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }));
  }
  const levels = [0, ...COURSES];
  for (let course = 0; course < levels.length - 1; course++) {
    const low = levels[course];
    const high = levels[course + 1];
    const lowRadius = domeRadiusAt(low) * 1.012;
    const highRadius = domeRadiusAt(high) * 1.012;
    const joints = Math.max(5, Math.round(domeRadiusAt((low + high) / 2) * 4.2));
    for (let j = 0; j < joints; j++) {
      const angle = ((j + (course % 2) * 0.5) / joints) * Math.PI * 2;
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      parts.push(
        paint(rod([sin * lowRadius, low, cos * lowRadius], [sin * highRadius, high, cos * highRadius], 0.026, 4), IGLOO.seam),
      );
    }
  }

  // --- Entrance tunnel with a round door, facing +z ---
  const tunnelLength = 1.2;
  const tunnelMiddle = TUNNEL_FRONT - tunnelLength / 2;
  parts.push(
    paintGradient(
      at(cylinder(TUNNEL_RADIUS, TUNNEL_RADIUS, tunnelLength, 14), { p: [0, TUNNEL_HEIGHT, tunnelMiddle], r: [Math.PI / 2, 0, 0] }),
      IGLOO.blockShade,
      IGLOO.block,
    ),
    part(torus(TUNNEL_RADIUS + 0.005, 0.026, 14, 4), IGLOO.seam, { p: [0, TUNNEL_HEIGHT, tunnelMiddle - 0.15] }),
    part(torus(TUNNEL_RADIUS + 0.005, 0.026, 14, 4), IGLOO.seam, { p: [0, TUNNEL_HEIGHT, tunnelMiddle + 0.25] }),
    part(torus(0.8, 0.1, 16, 5, Math.PI), WOOD.plank, { p: [0, TUNNEL_HEIGHT, TUNNEL_FRONT + 0.01] }),
    part(at(cylinder(0.72, 0.72, 0.08, 16), { r: [Math.PI / 2, 0, 0] }), IGLOO.door, { p: [0, TUNNEL_HEIGHT, TUNNEL_FRONT + 0.02] }),
    part(softBox(0.035, 0.74, 0.02, 0.008, 1), IGLOO.doorDark, { p: [-0.26, 0.42, TUNNEL_FRONT + 0.065] }),
    part(softBox(0.035, 0.74, 0.02, 0.008, 1), IGLOO.doorDark, { p: [0.26, 0.42, TUNNEL_FRONT + 0.065] }),
    // A little star-shaped window, glowing from the lamp inside.
    part(extrude(starShape(0.15, 0.075), 0.02, 0.01, 1), IGLOO.window, { p: [0, 0.5, TUNNEL_FRONT + 0.07] }),
    part(ball(0.06, 1), MILO.star, { p: [0.4, 0.3, TUNNEL_FRONT + 0.09] }),
  );

  // --- Round windows on either side, lying against the curve of the dome ---
  const windowHeight = 0.95;
  const windowRadius = domeRadiusAt(windowHeight) + 0.02;
  // How far the dome leans back at that height.
  const lean = -Math.atan2(windowHeight / DOME_HEIGHT ** 2, domeRadiusAt(windowHeight) / DOME_RADIUS ** 2);
  const onDome = (geometry: THREE.BufferGeometry, angle: number) =>
    at(at(geometry, { r: [lean, 0, 0] }), {
      p: [Math.sin(angle) * windowRadius, windowHeight, Math.cos(angle) * windowRadius],
      r: [0, angle, 0],
    });
  for (const angle of [1.0, -1.0]) {
    parts.push(
      paint(onDome(at(cylinder(0.3, 0.3, 0.06, 14), { r: [Math.PI / 2, 0, 0] }), angle), IGLOO.window),
      paint(onDome(torus(0.32, 0.055, 14, 5), angle), WOOD.plank),
      paint(onDome(at(softBox(0.6, 0.045, 0.05, 0.015, 1), { p: [0, 0, 0.03] }), angle), WOOD.plank),
      paint(onDome(at(softBox(0.045, 0.6, 0.05, 0.015, 1), { p: [0, 0, 0.03] }), angle), WOOD.plank),
    );
  }

  // --- Bunny ears on top, so everyone knows who lives here ---
  const ear = (x: number, tilt: number) => [
    part(capsule(0.19, 0.95, 8, 3), MILO.fur, { p: [x, DOME_HEIGHT + 0.45, 0], r: [0, 0, tilt] }),
    part(capsule(0.095, 0.7, 6, 2), MILO.pink, { p: [x, DOME_HEIGHT + 0.45, 0.125], r: [0, 0, tilt] }),
  ];
  parts.push(...ear(-0.4, 0.22), ...ear(0.4, -0.22));

  // --- A snow bunny beside the door ---
  const bunnyAngle = 0.62;
  const bunny = merge([
    paintGradient(at(ball(0.27, 2), { p: [0, 0.22, 0], s: [1, 0.9, 1] }), SNOWMAN.snowShade, SNOWMAN.snow),
    paintGradient(at(ball(0.2, 2), { p: [0, 0.58, 0.02] }), SNOWMAN.snowShade, SNOWMAN.snow),
    part(capsule(0.05, 0.22, 6, 2), SNOWMAN.snow, { p: [-0.09, 0.88, 0], r: [0, 0, 0.2] }),
    part(capsule(0.05, 0.22, 6, 2), SNOWMAN.snow, { p: [0.09, 0.88, 0], r: [0, 0, -0.2] }),
    part(cone(0.035, 0.14, 6), SNOWMAN.carrot, { p: [0, 0.57, 0.26], r: [Math.PI / 2, 0, 0] }),
    part(ball(0.026, 1), SNOWMAN.coal, { p: [-0.075, 0.64, 0.185] }),
    part(ball(0.026, 1), SNOWMAN.coal, { p: [0.075, 0.64, 0.185] }),
  ]);
  parts.push(at(bunny, { p: [Math.sin(bunnyAngle) * 2.4, 0, Math.cos(bunnyAngle) * 2.4], r: [0, bunnyAngle, 0] }));

  // --- And a sled on the other side ---
  const sled = merge([
    part(softBox(0.5, 0.05, 1.0, 0.02, 1), IGLOO.sled, { p: [0, 0.2, 0] }),
    part(softBox(0.05, 0.12, 1.12, 0.02, 1), WOOD.trunk, { p: [-0.2, 0.1, 0] }),
    part(softBox(0.05, 0.12, 1.12, 0.02, 1), WOOD.trunk, { p: [0.2, 0.1, 0] }),
    part(softBox(0.5, 0.04, 0.06, 0.015, 1), WOOD.plank, { p: [0, 0.235, 0.3] }),
    part(softBox(0.5, 0.04, 0.06, 0.015, 1), WOOD.plank, { p: [0, 0.235, -0.3] }),
  ]);
  parts.push(at(sled, { p: [-1.6, 0, 1.85], r: [0, 0.85, 0] }));

  return merge(parts);
}

const SCARVES = [RAINBOW[0], RAINBOW[4], RAINBOW[6]] as const;
const HEAD_TOP = 1.925;

/** Three snowballs, a carrot nose and stick arms. Each one wears its own scarf and hat. */
export function buildSnowman(variant: number): THREE.BufferGeometry {
  const scarf = SCARVES[variant % SCARVES.length];
  const snowball = (radius: number, y: number) =>
    paintGradient(at(ball(radius, 2), { p: [0, y, 0], s: [1, 0.92, 1] }), SNOWMAN.snowShade, SNOWMAN.snow);
  const coal = (p: Vec3, radius = 0.04) => part(ball(radius, 1), SNOWMAN.coal, { p });
  const twig = (from: Vec3, to: Vec3, radius: number) => paint(rod(from, to, radius, 5), SNOWMAN.twig);

  const parts: THREE.BufferGeometry[] = [
    snowball(0.56, 0.44),
    snowball(0.42, 1.1),
    snowball(0.31, 1.64),
    part(cone(0.06, 0.3, 7), SNOWMAN.carrot, { p: [0, 1.64, 0.42], r: [Math.PI / 2, 0, 0] }),
    // Eyes, a smile and two buttons, all made of coal.
    coal([-0.11, 1.73, 0.27]),
    coal([0.11, 1.73, 0.27]),
    coal([-0.13, 1.55, 0.262], 0.025),
    coal([-0.05, 1.51, 0.273], 0.025),
    coal([0.05, 1.51, 0.273], 0.025),
    coal([0.13, 1.55, 0.262], 0.025),
    coal([0, 1.2, 0.405], 0.035),
    coal([0, 1.02, 0.41], 0.035),
    twig([-0.36, 1.18, 0], [-0.92, 1.5, 0.08], 0.03),
    twig([-0.74, 1.4, 0.05], [-0.86, 1.62, 0.02], 0.02),
    twig([0.36, 1.18, 0], [0.92, 1.42, 0.1], 0.03),
    twig([0.74, 1.34, 0.07], [0.9, 1.22, 0.14], 0.02),
    part(torus(0.27, 0.075, 14, 6), scarf, { p: [0, 1.4, 0], r: [Math.PI / 2, 0, 0] }),
    part(softBox(0.13, 0.34, 0.05, 0.02, 1), scarf, { p: [0.16, 1.22, 0.3], r: [0.2, 0, -0.18] }),
  ];

  if (variant % 3 === 0) {
    // An upside-down bucket.
    parts.push(
      part(cylinder(0.19, 0.26, 0.3, 10), "#ff8f8f", { p: [0.02, HEAD_TOP + 0.1, 0], r: [0, 0, -0.1] }),
      part(torus(0.26, 0.025, 10, 4), "#ffb3b3", { p: [0.035, HEAD_TOP - 0.04, 0], r: [Math.PI / 2, -0.1, 0] }),
    );
  } else if (variant % 3 === 1) {
    // A tall hat with a ribbon.
    parts.push(
      part(cylinder(0.35, 0.35, 0.045, 12), "#56608a", { p: [0, HEAD_TOP - 0.04, 0] }),
      part(cylinder(0.21, 0.22, 0.34, 12), "#56608a", { p: [0, HEAD_TOP + 0.14, 0] }),
      part(cylinder(0.225, 0.225, 0.08, 12), scarf, { p: [0, HEAD_TOP + 0.03, 0] }),
    );
  } else {
    // A woolly hat with a bobble.
    parts.push(
      part(dome(0.3, 12, 4), "#7fd9b5", { p: [0, HEAD_TOP - 0.2, 0], s: [1, 1.05, 1] }),
      part(torus(0.29, 0.055, 12, 5), "#ffffff", { p: [0, HEAD_TOP - 0.2, 0], r: [Math.PI / 2, 0, 0] }),
      part(ball(0.09, 1), "#ffffff", { p: [0, HEAD_TOP + 0.15, 0] }),
    );
  }
  return merge(parts);
}
