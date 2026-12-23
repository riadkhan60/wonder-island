/**
 * What holds the turning things of Cogwheel City up and joins one to the
 * next, and keeps still itself: the stands of the water wheel, the belt from
 * the last gear down to the copper drum, the frames the moving pavements run
 * in, and the little round house under the sails that turn the gear in the
 * park. All but the last are built where they stand on the map.
 */
import { MOVERS, PARK_GEAR, WIND_ENGINE } from "@/game/world/city/layout";
import { CANAL, PAVEMENT, WHEEL_SITE } from "@/game/world/city/sites";
import { ball, box, cylinder, merge, paint, paintFaces, part, rod, torus, turned, twoSided, type Triangle, type Vec3 } from "../../lib/geometry";
import { type Geo, moved, porthole } from "./kit";
import { BRASS, COPPER, ENAMEL, PANE } from "./palette";
import { BAND, beltAt, DRIVE } from "./turning";

const TO_SOUTH: Vec3 = [Math.PI / 2, 0, 0];

/** How far the stands of the water wheel are from its middle, north and south. */
export const WHEEL_STAND = WHEEL_SITE.halfWidth + 0.32;

/** The stands of the water wheel: two legs at either side of it, down into the canal, and a brass bearing on top. */
export function buildWheelStands(): Geo {
  const { x, y, z } = WHEEL_SITE;
  return merge(
    [-1, 1].flatMap((side) => {
      const at = z + side * WHEEL_STAND;
      return [
        ...[-1, 1].map((leg) => paint(rod([x + leg * 1.7, CANAL.bed - 0.15, at], [x + leg * 0.12, y, at], 0.13, 6), COPPER.dark)),
        paint(rod([x - 1.05, y - 2.3, at], [x + 1.05, y - 2.3, at], 0.08, 5), COPPER.mid),
        part(cylinder(0.34, 0.34, 0.3, 12), BRASS.mid, { p: [x, y, at], r: TO_SOUTH }),
      ];
    }),
  );
}

/** The belt, from the pulley on the last of the gears down to the drum. */
export function buildDriveBelt(): Geo {
  const steps = 64;
  const [wide, thick] = [0.15, 0.05];
  const ring = Array.from({ length: steps + 1 }, (_, i) => beltAt((DRIVE.length * i) / steps));
  const at = (i: number, up: number, across: number): Vec3 => [ring[i].x + Math.cos(ring[i].out) * up, ring[i].y + Math.sin(ring[i].out) * up, DRIVE.z + across];
  const outside: Triangle[] = [];
  for (let i = 0; i < steps; i++) {
    // Its outer face, its inner face, and the two edges.
    for (const [upA, acrossA, upB, acrossB] of [[thick, -wide, thick, wide], [0, wide, 0, -wide], [thick, wide, 0, wide], [0, -wide, thick, -wide]] as const) {
      const [a, b, c, d] = [at(i, upA, acrossA), at(i, upB, acrossB), at(i + 1, upB, acrossB), at(i + 1, upA, acrossA)];
      outside.push([a, b, c], [a, c, d]);
    }
  }
  return paint(twoSided(outside, "each"), "#8c4b33");
}

/** The frames of the two moving pavements, with a dark band in each that the arrows slide along on, and a brass plate over either end that they go in under. */
export function buildPavements(): Geo {
  return merge(
    MOVERS.flatMap((mover) => {
      if (mover.kind !== "belt") return [];
      const { x, y, z, halfLength } = mover;
      const inner = PAVEMENT.halfWidth - 0.22;
      return [
        part(box(inner * 2, 0.2, halfLength * 2), "#2b5a63", { p: [x, y + BAND - 0.1, z] }),
        ...[-1, 1].map((side) => part(box(PAVEMENT.halfWidth + 0.1 - inner, 0.28, halfLength * 2 + 0.6), COPPER.mid, { p: [x + (side * (PAVEMENT.halfWidth + 0.1 + inner)) / 2, y - 0.055, z] })),
        ...[-1, 1].flatMap((end) => [
          part(box(PAVEMENT.halfWidth * 2, 0.3, 0.62), BRASS.mid, { p: [x, y - 0.05, z + end * halfLength] }),
          ...[-0.18, 0, 0.18].map((across) => part(box(inner * 2, 0.02, 0.05), BRASS.dark, { p: [x, y + 0.103, z + end * halfLength + across] })),
        ]),
      ];
    }),
  );
}

/** The little round house under the wind's sails, its door towards the gear, and the flat plate from there over the gear's teeth, which hides the small gear that turns it. */
export function buildWindEngine(): Geo {
  const reach = Math.hypot(WIND_ENGINE.x - PARK_GEAR.x, WIND_ENGINE.z - PARK_GEAR.z);
  // How far it is from the middle of the house to where the plate ends, over the teeth.
  const end = reach - PARK_GEAR.radius + 0.3;
  return merge([
    paintFaces(turned([[1.32, -0.3], [1.32, 0.25], [1.2, 0.34], [1.16, 1.05], [1.3, 1.12], [1.3, 1.24], [1.02, 1.5], [0.42, 1.74], [0.26, 1.8], [0.24, 2.05], [0, 2.05]], 18), (p) => (p.y < 0.34 ? COPPER.dark : p.y < 1.05 ? ENAMEL.cream : p.y < 1.24 ? COPPER.dark : ENAMEL.teal)),
    part(torus(0.27, 0.07, 12, 5), BRASS.mid, { p: [0, 1.95, 0], r: TO_SOUTH }),
    part(box(1.5, 0.05, end - 0.9), COPPER.light, { p: [0, PARK_GEAR.height + 0.045, (end + 0.9) / 2] }),
    ...[-1, 1].flatMap((side) => [
      part(box(0.1, PARK_GEAR.height + 0.09, end - 1.55), COPPER.dark, { p: [side * 0.7, (PARK_GEAR.height + 0.09) / 2, (end - 0.35) / 2 + 0.35] }),
      ...[1.45, end - 0.2].map((z) => part(ball(0.07, 0), BRASS.light, { p: [side * 0.6, PARK_GEAR.height + 0.07, z] })),
    ]),
    ...[Math.PI * 0.62, -Math.PI * 0.62].flatMap((a) => moved(porthole(0.26, PANE.warm), Math.sin(a) * 1.17, 0.7, Math.cos(a) * 1.17, a)),
  ]);
}
