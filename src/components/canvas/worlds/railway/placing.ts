/**
 * Where each tree, bush, stone, tuft and churn of Whistle Junction stands in
 * the world, how big it is, which way it is turned and in which colour: the
 * rules the scene draws by whatever it draws many times over. Nothing here
 * knows about React.
 */
import * as THREE from "three";
import { getScenery, type BushInstance, type ClutterInstance, type RockInstance, type TreeInstance, type TuftInstance } from "@/game/world/railway/scenery";
import { terrainHeight } from "@/game/world/railway/terrain";
import { settle } from "../../lib/settle";
import { BUSHES, LEAVES, ROCKS, TUFTS } from "./palette";

const leaves = LEAVES.map((hex) => new THREE.Color(hex));
const bushGreens = BUSHES.greens.map((hex) => new THREE.Color(hex));
const grasses = TUFTS.map((hex) => new THREE.Color(hex));
const rockLight = new THREE.Color(ROCKS.light);
const rockDark = new THREE.Color(ROCKS.dark);

/** How far a tuft is sunk into the ground, for a tuft of scale one, so that none of its blades begins in the air on a slope. */
export const TUFT_SINK = 0.05;

/** Everything scattered about, sorted into the piles that are each drawn in one go. */
export function groupScenery() {
  const { trees, bushes, rocks, clutter, tufts } = getScenery();
  return {
    oaks: trees.filter((tree) => tree.kind === "oak"),
    poplars: trees.filter((tree) => tree.kind === "poplar"),
    bushes: bushes.filter((bush) => !bush.flowers),
    flowering: bushes.filter((bush) => bush.flowers),
    boulders: rocks.filter((rock) => rock.solid),
    pebbles: rocks.filter((rock) => !rock.solid),
    churns: clutter.filter((thing) => thing.kind === "churn"),
    crates: clutter.filter((thing) => thing.kind === "crate"),
    stacks: clutter.filter((thing) => thing.kind === "stack"),
    tufts,
  };
}

/** Anything that stands just where the scenery says, turned its way and the same size every way, in its own colours. */
export function placeThing(item: Pick<ClutterInstance, "x" | "y" | "z" | "yaw" | "scale">, object: THREE.Object3D): void {
  object.position.set(item.x, item.y, item.z);
  object.rotation.y = item.yaw;
  object.scale.setScalar(item.scale);
}

export function placeTree(tree: TreeInstance, object: THREE.Object3D, color: THREE.Color): void {
  placeThing(tree, object);
  color.copy(leaves[tree.tint % leaves.length]);
}

export function placeBush(bush: BushInstance, object: THREE.Object3D, color: THREE.Color): void {
  placeThing(bush, object);
  color.copy(bushGreens[bush.tint % bushGreens.length]);
  settle(object, terrainHeight, 0.85 * bush.scale);
}

/** A boulder or a pebble: its model is widest through its middle, and lies there on the ground. Each is a grey of its own. */
export function placeRock(rock: RockInstance, object: THREE.Object3D, color: THREE.Color, index: number): void {
  object.position.set(rock.x, rock.y, rock.z);
  object.rotation.y = rock.yaw;
  object.scale.set(rock.scale, rock.scale * rock.squash, rock.scale);
  color.copy(rockLight).lerp(rockDark, ((index * 53) % 11) / 10);
}

export function placeTuft(tuft: TuftInstance, object: THREE.Object3D, color: THREE.Color): void {
  placeThing(tuft, object);
  object.position.y -= TUFT_SINK * tuft.scale;
  color.copy(grasses[tuft.tint % grasses.length]);
}
