/**
 * Where each tree, bush, stone, tuft and flower stands, how big it is and in
 * which colour, and where the little lamps along the paths are put: the rules
 * the scene draws by whatever it draws many times over. Nothing here knows
 * about React.
 */
import * as THREE from "three";
import { SLIDE_LANDING } from "@/game/logic/fairRides";
import { NPCS, SIGNPOST, STANDING, STARS } from "@/game/world/funfair/layout";
import { SLIDE_CUSHION } from "@/game/world/funfair/rides";
import { nearestOnRun, runHalf } from "@/game/world/funfair/run";
import { getScenery, TREE_KINDS, type Growing, type RockInstance, type TreeInstance, type TreeKind, type TuftInstance } from "@/game/world/funfair/scenery";
import { PATH_HALF, PATHS } from "@/game/world/funfair/sites";
import { pathDistance, terrainHeight } from "@/game/world/funfair/terrain";
import type { Point3 } from "@/game/world/types";
import { settle } from "../../lib/settle";
import { footLamp, moved, together, type Built } from "./kit";
import { BUSHES, FLOWERS, LEAVES, ROCKS, TUFTS, type LampTone } from "./palette";

const [rockLight, rockDark] = [new THREE.Color(ROCKS.light), new THREE.Color(ROCKS.dark)];

export function groupScenery() {
  const { trees, rocks } = getScenery();
  return {
    trees: Object.fromEntries(TREE_KINDS.map((kind) => [kind, trees.filter((tree) => tree.kind === kind)])) as Record<TreeKind, TreeInstance[]>,
    boulders: rocks.filter((rock) => rock.solid),
    pebbles: rocks.filter((rock) => !rock.solid),
  };
}

function stand(item: Growing, object: THREE.Object3D): void {
  object.position.set(item.x, item.y, item.z);
  object.rotation.set(0, item.yaw, 0);
  object.scale.setScalar(item.scale);
}

export function placeTree(tree: TreeInstance, object: THREE.Object3D, color: THREE.Color): void {
  stand(tree, object);
  color.set(LEAVES[tree.kind][tree.tint % LEAVES[tree.kind].length]);
}

export function placeBush(bush: Growing, object: THREE.Object3D, color: THREE.Color, index: number): void {
  stand(bush, object);
  color.set(BUSHES[index % BUSHES.length]);
  settle(object, terrainHeight, 0.85 * bush.scale);
}

export function placeRock(rock: RockInstance, object: THREE.Object3D, color: THREE.Color, index: number): void {
  stand(rock, object);
  object.scale.y = rock.scale * rock.squash;
  color.copy(rockLight).lerp(rockDark, ((index * 53) % 11) / 10);
}

/** Sunk a little, so that none of its blades begins in the air on a slope. */
function sunk(item: TuftInstance, object: THREE.Object3D): void {
  stand(item, object);
  object.position.y -= 0.05 * item.scale;
}

export function placeTuft(tuft: TuftInstance, object: THREE.Object3D, color: THREE.Color): void {
  sunk(tuft, object);
  color.set(TUFTS[tuft.tint % TUFTS.length]);
}

export function placeFlower(flower: TuftInstance, object: THREE.Object3D, color: THREE.Color): void {
  sunk(flower, object);
  color.set(FLOWERS[flower.tint % FLOWERS.length]);
}

// ---------------------------------------------------------------------------
// The little lamps along the paths
// ---------------------------------------------------------------------------

/** How far beside a path its lamps stand, and how far it is from one to the next on the same side. */
const LAMPS = { beside: PATH_HALF + 0.6, apart: 6.2 } as const;

export interface PathLamp extends Point3 {
  tone: LampTone;
}

/** What is left free at the foot of the big slide: the cushion Milo hops over, and where he comes down. */
const OFF_THE_SLIDE = [SLIDE_CUSHION, SLIDE_LANDING] as const;

/** Where the little lamps along the paths stand: on both sides in turn, on the grass, clear of the marble run and of everything else that stands there. */
export const PATH_LAMPS: readonly PathLamp[] = findPathLamps();

function findPathLamps(): PathLamp[] {
  const lamps: PathLamp[] = [];
  const tones: readonly LampTone[] = ["gold", "peach", "gold", "rose"];
  const free = (x: number, z: number): boolean => {
    const beside = pathDistance(x, z);
    if (beside < LAMPS.beside - 0.12 || terrainHeight(x, z) < 0.7) return false;
    const run = nearestOnRun(x, z);
    if (run && run.distance < runHalf(run.way, run.along) + 1.2) return false;
    return (
      STANDING.every((thing) => Math.hypot(x - thing.x, z - thing.z) > thing.radius + 1.3) &&
      NPCS.every((npc) => Math.hypot(x - npc.x, z - npc.z) > 2) &&
      STARS.every((star) => Math.hypot(x - star.x, z - star.z) > 1.2) &&
      Math.hypot(x - SIGNPOST.x, z - SIGNPOST.z) > 1.2 &&
      OFF_THE_SLIDE.every((spot) => Math.hypot(x - spot.x, z - spot.z) > 1.3) &&
      lamps.every((lamp) => Math.hypot(x - lamp.x, z - lamp.z) > 2.6)
    );
  };
  for (const path of PATHS) {
    let gone = LAMPS.apart * 0.4;
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [path[i - 1], path[i]];
      const long = Math.hypot(b.x - a.x, b.z - a.z);
      const [ux, uz] = [(b.x - a.x) / long, (b.z - a.z) / long];
      for (; gone < long; gone += LAMPS.apart / 2) {
        const side = lamps.length % 2 ? 1 : -1;
        const [x, z] = [a.x + ux * gone - uz * side * LAMPS.beside, a.z + uz * gone + ux * side * LAMPS.beside];
        if (free(x, z)) lamps.push({ x, y: terrainHeight(x, z), z, tone: tones[lamps.length % tones.length] });
      }
      gone -= long;
    }
  }
  return lamps;
}

/** All the lamps along the paths, each where it stands. */
export const buildPathLamps = (): Built => together(...PATH_LAMPS.map((lamp) => moved(footLamp(lamp.tone), { p: [lamp.x, lamp.y, lamp.z] })));
