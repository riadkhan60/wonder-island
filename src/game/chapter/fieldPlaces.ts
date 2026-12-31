/**
 * Friendship Field: where everybody goes after the big photograph, to run
 * after Milo. A plain with nothing on it but the balloon that brought them
 * and its signpost; the trees stand round the rim, where nobody runs.
 */
import { TAU } from "@/game/core/math";
import { createRng, randRange } from "@/game/core/rng";
import { AIRFIELD } from "@/game/world/airfield";
import { createWorld } from "@/game/world/createWorld";
import type { Point2, Point3, World } from "@/game/world/types";
import { GROUND, fieldCoast, fieldHeight } from "./fieldGround";

/** How far from the middle everybody may run, and how far out flowers grow. */
export const FIELD = { roam: 81, flowers: 80 } as const;

/** Milo stands in a ring of light on the grass, so that he is found in the crowd: so far it reaches from him, and as long as he stands everybody else keeps out of it. */
export const MILOS_LIGHT = 1.3;

const onTheGround = <P extends Point2>(at: P): P & { y: number } => ({ ...at, y: fieldHeight(at.x, at.z) });

/** The balloon sets him down here, in the middle of the plain. */
export const FIELD_START: Point3 & { yaw: number } = { ...onTheGround({ x: 0, z: 0 }), yaw: Math.PI };

const BALLOON = onTheGround({ x: -6.6, z: -18.4 });
const SIGNPOST = onTheGround({ x: -1.8, z: -17.8 });

/** What everybody walks round: how much room each needs, with some to spare for whoever wants to get to it. */
export const OBSTACLES: readonly (Point2 & { radius: number })[] = [
  { x: BALLOON.x, z: BALLOON.z, radius: 2.1 },
  { x: SIGNPOST.x, z: SIGNPOST.z, radius: 0.8 },
];

export interface FieldTree extends Point3 {
  kind: "oak" | "birch" | "pine";
  size: number;
  turn: number;
  /** How thick the trunk is, for whoever bumps into it. */
  radius: number;
}

/** The trees stand in little groups on the edge of the plain, with the sea to be seen between one group and the next. */
const GROUPS = { many: 11, wide: 0.17, edge: 3.2 } as const;

export const FIELD_TREES: readonly FieldTree[] = (() => {
  const rng = createRng(71);
  const trees: FieldTree[] = [];
  for (let group = 0; group < GROUPS.many; group++) {
    const way = ((group + 0.3 * (rng() - 0.5)) / GROUPS.many) * TAU;
    const many = 3 + (group % 2);
    for (let i = 0; i < many; i++) {
      const kind = (["oak", "birch", "pine"] as const)[(group + (i > 1 ? 1 : 0)) % 3];
      const at = way + ((i + 0.5) / many - 0.5) * GROUPS.wide + 0.01 * (rng() - 0.5);
      const far = FIELD.roam + 0.9 + GROUPS.edge * rng();
      const spot = onTheGround({ x: far * Math.cos(at), z: far * Math.sin(at) });
      trees.push({ ...spot, kind, size: randRange(rng, 1, 1.5), turn: rng() * TAU, radius: 0.45 });
    }
  }
  return trees;
})();

/** How far down the camera looks, and from how far away: more than on the islands, for everybody is to be in the picture. */
const LOOKS_DOWN = 0.64;
const LOOKS_FROM = { start: 18, least: 9, most: 26, clear: 0.95 } as const;

/**
 * As a world: a plain to walk on and nothing to be found, won or mended. It
 * keeps the airfield's name in the save, as the rest of the chapter does.
 */
export const FIELD_WORLD: World = createWorld({
  ...AIRFIELD,
  name: "Friendship Field",
  config: GROUND,
  spawn: { x: FIELD_START.x, z: FIELD_START.z, yaw: FIELD_START.yaw },
  terrainHeight: fieldHeight,
  coastRadius: fieldCoast,
  pathDistance: () => Infinity,
  cameraPitch: LOOKS_DOWN,
  cameraRange: LOOKS_FROM,
  stars: [],
  npcs: [],
  mission: { ...AIRFIELD.mission, littleOnes: [], beds: undefined },
  hunt: undefined,
  job: { ...AIRFIELD.job, spots: [] },
  chimes: [],
  bridges: [],
  steps: [],
  bouncers: [],
  chute: undefined,
  clouds: undefined,
  fans: undefined,
  laidGround: undefined,
  signpost: SIGNPOST,
  balloon: { ...BALLOON, radius: 3.4 },
});
