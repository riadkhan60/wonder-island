/**
 * Where each tree, bush, stone, tuft and flower stands, how big it is and in
 * which colour: the rules the scene draws by whatever it draws many times
 * over. Nothing here knows about React.
 */
import * as THREE from "three";
import { getScenery, TREE_KINDS, type Growing, type RockInstance, type TreeInstance, type TreeKind, type TuftInstance } from "@/game/world/airfield/scenery";
import { terrainHeight } from "@/game/world/airfield/terrain";
import { settle } from "../../lib/settle";
import { BUSHES, FLOWERS, LEAVES, ROCKS, TUFTS } from "./palette";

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
  color.set(LEAVES[tree.kind][tree.tint]);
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
  color.set(TUFTS[tuft.tint]);
}

export function placeFlower(flower: TuftInstance, object: THREE.Object3D, color: THREE.Color): void {
  sunk(flower, object);
  color.set(FLOWERS[flower.tint]);
}
