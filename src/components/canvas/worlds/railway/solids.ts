/**
 * What stops Milo at Whistle Junction: plain drums and blocks, one or a few
 * for each thing that stands on the map, each inside the round of ground the
 * map keeps clear for it. They are worked out here, away from the drawing, so
 * that tests can walk round every one of them. The rails, the platform, the
 * turntable and the crossing's boards lie flat enough to walk straight over,
 * and the engine never bumps into anybody: it stops short by its own rules.
 * The trunks, the mailbags and the viaduct bring their own (see Props), and
 * the boulders are domes of their own (see the world's index).
 */
import { CLOCK_TOWER, ENGINE_SHED, GATE_POSTS, HALTS, HOME, SIGNAL_BOX, STATION, TUNNEL_WALLS, WATER_TOWER } from "@/game/world/railway/layout";
import { CLUTTER_SIZE, getScenery, TREE_SIZE } from "@/game/world/railway/scenery";
import { TUNNEL } from "@/game/world/railway/sites";
import { BASE_HEIGHT, terrainHeight } from "@/game/world/railway/terrain";
import { bedded, block, drum, rooted, type Solid } from "../../lib/solids";
import { BOX_SIZE, CARRIAGE_SIZE, HALT_SIGN, SHED_SIZE, STATION_SIZE, TANK_SIZE, TOWER_SIZE } from "./landmarks";
import { CLUTTER_HEIGHT } from "./models";

/** The buildings, up to their eaves or higher; and the posts of the station's awning. */
function buildings(): Solid[] {
  const { half, deep, wall, awning } = STATION_SIZE;
  const { shaft, top } = TOWER_SIZE;
  const c = CARRIAGE_SIZE;
  return [
    block("station", STATION, 0, 0, half, deep, wall),
    ...[-2.7, -0.95, 0.95, 2.7].map((x) => block("station", STATION, x, awning - 0.12, 0.08, 0.08, 2.3)),
    block("clock-tower", CLOCK_TOWER, 0, 0, shaft + 0.15, shaft + 0.15, top),
    block("engine-shed", ENGINE_SHED, 0, 0, SHED_SIZE.half, SHED_SIZE.deep, SHED_SIZE.wall),
    block("signal-box", SIGNAL_BOX, 0, 0, BOX_SIZE.half, BOX_SIZE.deep, BOX_SIZE.roof),
    // Its steps are for looking at: the cabin is Angus's.
    block("signal-box", SIGNAL_BOX, BOX_SIZE.half + 0.24, 0.02, 0.22, 0.95, BOX_SIZE.floor),
    // One round under the tank, legs and all, so that nobody gets caught between them.
    drum("water-tower", WATER_TOWER, TANK_SIZE.radius, TANK_SIZE.top),
    block("home", HOME, 0, 0, c.half, c.deep, c.eaves),
    block("home", HOME, 0, c.deep + c.step.out, c.step.half, c.step.out, c.step.height),
  ];
}

/** The hill on either side of the tunnel: the rounds the map has there, up to its top. */
const hill = (): Solid[] => TUNNEL_WALLS.map((wall) => drum("tunnel", { x: wall.x, y: BASE_HEIGHT, z: wall.z }, wall.radius, TUNNEL.height));

/** The crossing's barriers and the posts of the halts. */
const posts = (): Solid[] => [
  ...GATE_POSTS.map((post, i) => drum(`gate-${i}`, post, post.radius, 1.2)),
  ...HALTS.map((halt) => drum(`halt-${halt.number}`, halt, 0.4, HALT_SIGN.y + HALT_SIGN.radius)),
];

/** Everything that stops Milo among the railway's landmarks. */
export function buildSolids(): Solid[] {
  return [...buildings(), ...hill(), ...posts()];
}

/** A post in every tree, as thick as its trunk, and one or a block for every churn, crate and stack of sleepers. The bushes are soft, to brush through. */
export function buildScenerySolids(): Solid[] {
  const { trees, clutter } = getScenery();
  return [
    ...trees.map((tree, i) => rooted(`tree-${i}`, tree, TREE_SIZE[tree.kind].trunk * tree.scale, TREE_SIZE[tree.kind].height * tree.scale, terrainHeight)),
    ...clutter.map((thing, i) => {
      const height = CLUTTER_HEIGHT[thing.kind] * thing.scale;
      if (thing.kind === "churn") return rooted(`churn-${i}`, thing, CLUTTER_SIZE.churn * 0.86 * thing.scale, height, terrainHeight);
      const half = (thing.kind === "crate" ? 0.48 : 0.74) * thing.scale;
      return bedded(`${thing.kind}-${i}`, thing, half, half, height, terrainHeight);
    }),
  ];
}
