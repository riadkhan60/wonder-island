/**
 * Where each tree, bush, stone, tuft of grass and builder's thing of
 * Builder's Town stands in the world, how big it is, which way it is turned
 * and in which colour: the rules the scene draws by whatever it draws many
 * times over. Nothing here knows about React.
 */
import * as THREE from "three";
import {
  getScenery,
  type BushInstance,
  type ClutterInstance,
  type PipeStackInstance,
  type RockInstance,
  type TreeInstance,
  type TuftInstance,
} from "@/game/world/town/scenery";
import { terrainHeight } from "@/game/world/town/terrain";
import { settle } from "../../lib/settle";
import { PALLET_HEIGHT } from "./models";
import { BUSHES, LEAVES, PIPES, ROCKS, TUFTS } from "./palette";

const leaves = LEAVES.map((hex) => new THREE.Color(hex));
const bushGreens = BUSHES.greens.map((hex) => new THREE.Color(hex));
const grasses = TUFTS.map((hex) => new THREE.Color(hex));
const pipePaints = PIPES.colours.map((hex) => new THREE.Color(hex));
const rockLight = new THREE.Color(ROCKS.light);
const rockDark = new THREE.Color(ROCKS.dark);

/** How far a tuft of grass is sunk into the ground, for a tuft of scale one: far enough that none of its blades begins in the air on a slope. */
export const TUFT_SINK = 0.05;

/** How far each pallet above the first in a stack is turned from the one at the bottom, by turns one way and the other: stacked by hand, a little askew. */
const ASKEW = [0, 0.07, -0.05, 0.04] as const;

/** The town's trees, bushes, stones and pallets, sorted into the piles that are each drawn in one go. */
export interface SceneryGroups {
  round: TreeInstance[];
  tall: TreeInstance[];
  /** The bushes without flowers, and those in flower. */
  bushes: BushInstance[];
  flowering: BushInstance[];
  /** The stones big enough to stop the digger, and the small ones that only lie about. */
  boulders: RockInstance[];
  pebbles: RockInstance[];
  /** Every pallet of every stack, the bottom one of a stack first. */
  pallets: ClutterInstance[];
}

export function groupScenery(): SceneryGroups {
  const scenery = getScenery();
  return {
    round: scenery.trees.filter((tree) => tree.kind === "round"),
    tall: scenery.trees.filter((tree) => tree.kind === "tall"),
    bushes: scenery.bushes.filter((bush) => !bush.flowers),
    flowering: scenery.bushes.filter((bush) => bush.flowers),
    boulders: scenery.rocks.filter((rock) => rock.solid),
    pebbles: scenery.rocks.filter((rock) => !rock.solid),
    pallets: scenery.pallets.flatMap((stack) =>
      Array.from({ length: stack.layers }, (_, layer) => ({
        x: stack.x,
        y: stack.y + layer * PALLET_HEIGHT * stack.scale,
        z: stack.z,
        yaw: stack.yaw + ASKEW[layer % ASKEW.length],
        scale: stack.scale,
      })),
    ),
  };
}

/** Anything that stands just where the scenery says, turned its way and the same size every way. */
function stand(item: ClutterInstance, object: THREE.Object3D): void {
  object.position.set(item.x, item.y, item.z);
  object.rotation.y = item.yaw;
  object.scale.setScalar(item.scale);
}

export function placeTree(tree: TreeInstance, object: THREE.Object3D, color: THREE.Color): void {
  stand(tree, object);
  color.copy(leaves[tree.tint % leaves.length]);
}

export function placeBush(bush: BushInstance, object: THREE.Object3D, color: THREE.Color): void {
  stand(bush, object);
  color.copy(bushGreens[bush.tint % bushGreens.length]);
  settle(object, terrainHeight, 0.85 * bush.scale);
}

/** A boulder or a pebble: its model is widest through its middle, and lies there on the ground, as the round that stops the digger expects. Each is a grey of its own. */
export function placeRock(rock: RockInstance, object: THREE.Object3D, color: THREE.Color, index: number): void {
  object.position.set(rock.x, rock.y, rock.z);
  object.rotation.y = rock.yaw;
  object.scale.set(rock.scale, rock.scale * rock.squash, rock.scale);
  color.copy(rockLight).lerp(rockDark, ((index * 53) % 11) / 10);
}

export function placeTuft(tuft: TuftInstance, object: THREE.Object3D, color: THREE.Color): void {
  object.position.set(tuft.x, tuft.y - TUFT_SINK * tuft.scale, tuft.z);
  object.rotation.y = tuft.yaw;
  object.scale.setScalar(tuft.scale);
  color.copy(grasses[tuft.tint % grasses.length]);
}

/** A cone, a pallet and a stack of bricks keep their own colours. */
export const placeCone = stand;
export const placePallet = stand;
export const placeBricks = stand;

export function placePipes(pipes: PipeStackInstance, object: THREE.Object3D, color: THREE.Color): void {
  stand(pipes, object);
  color.copy(pipePaints[pipes.tint % pipePaints.length]);
}
