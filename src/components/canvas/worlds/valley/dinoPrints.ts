/** The big three-toed footprints along the trails of Dino Valley: whoever follows them comes to a friend. */
import * as THREE from "three";
import { PATHS } from "@/game/world/valley/sites";
import { BRIDGES, NPCS } from "@/game/world/valley/layout";
import { pathDistance, terrainHeight } from "@/game/world/valley/terrain";
import { bridgeLocal } from "@/game/world/props";
import type { Point2 } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { Drape, type Corner } from "../../lib/drape";
import { GROUND } from "./palette";

/** How long a stride is, how far each foot is set from the middle of the trail, and how high the paint lies. */
const STRIDE = 1.7;
const ASIDE = 0.42;
const LIFT = 0.012;
/** No print is nearer to a friend's mat than this. */
const FROM_MAT = 5.4;

export interface Footprint extends Point2 {
  /** Which way the toes point: towards sin, cos. */
  yaw: number;
}

/** One print after the other along every trail, left and right in turn. Each trail is listed from the house outwards, so the toes point to the friends. */
export function footprints(): Footprint[] {
  const prints: Footprint[] = [];
  for (const path of PATHS) {
    let left = STRIDE * 1.5;
    for (let i = 0; i + 1 < path.length; i++) {
      const [from, to] = [path[i], path[i + 1]];
      const long = Math.hypot(to.x - from.x, to.z - from.z);
      const [dx, dz] = [(to.x - from.x) / long, (to.z - from.z) / long];
      for (; left < long; left += STRIDE) {
        const side = prints.length % 2 === 0 ? ASIDE : -ASIDE;
        const print = { x: from.x + dx * left + dz * side, z: from.z + dz * left - dx * side, yaw: Math.atan2(dx, dz) };
        const dry = terrainHeight(print.x, print.z) > 0.7;
        const off = BRIDGES.every((bridge) => {
          const { s, w } = bridgeLocal(bridge, print.x, print.z);
          return Math.abs(s) > bridge.length / 2 + 0.7 || Math.abs(w) > bridge.width / 2 + 0.7;
        });
        const clear = NPCS.every(({ stage }) => !stage || Math.hypot(stage.x - print.x, stage.z - print.z) > FROM_MAT);
        // Where two trails meet, one row of prints is enough.
        const alone = prints.every((other) => Math.hypot(other.x - print.x, other.z - print.z) > STRIDE * 0.6);
        if (dry && off && clear && alone && pathDistance(print.x, print.z) < 0.9) prints.push(print);
      }
      left -= long;
    }
  }
  return prints;
}

/** A print pointing along +z: the pad of the foot, and three toes that end in a point. */
const PRINT: readonly (readonly Corner[])[] = [
  [[-0.13, -0.22], [0.13, -0.22], [0.2, -0.05], [0.13, 0.1], [-0.13, 0.1], [-0.2, -0.05]],
  [[-0.08, 0.13], [0.08, 0.13], [0.09, 0.28], [0, 0.46], [-0.09, 0.28]],
  [[0.13, 0.07], [0.2, -0.04], [0.33, 0.1], [0.37, 0.29], [0.24, 0.21]],
  [[-0.13, 0.07], [-0.2, -0.04], [-0.33, 0.1], [-0.37, 0.29], [-0.24, 0.21]],
];

export function buildFootprints(): THREE.BufferGeometry {
  const drape = new Drape(getWorld("valley").heightGrid());
  const dark = new THREE.Color(GROUND.trail).lerp(new THREE.Color(GROUND.pathBorder), 0.62);
  for (const { x, z, yaw } of footprints()) {
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    for (const patch of PRINT) drape.lay(patch.map(([a, b]): Corner => [x + a * cos + b * sin, z - a * sin + b * cos]), dark, LIFT);
  }
  return drape.build();
}
