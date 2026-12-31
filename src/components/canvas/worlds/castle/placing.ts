/**
 * Where each tree, bush, stone, tuft and flower of the castle's park stands,
 * how big it is and in which colour: the rules the scene draws by whatever it
 * draws many times over. Nothing here knows about React.
 */
import * as THREE from "three";
import { MEADOW_THINGS } from "@/game/world/castle/layout";
import { TREE_SIZE, getScenery, type BushInstance, type RockInstance, type ScatterInstance, type TreeInstance, type TuftInstance } from "@/game/world/castle/scenery";
import { terrainHeight } from "@/game/world/castle/terrain";
import { settle } from "../../lib/settle";
import { BUSHES, FLOWERS, ROCKS, TREES, TUFTS } from "./palette";

const shades = (list: readonly string[]) => list.map((hex) => new THREE.Color(hex));
const crowns = { oak: shades(TREES.oak), poplar: shades(TREES.poplar), apple: shades(TREES.apple) };
const greens = shades(BUSHES.greens);
const grasses = shades(TUFTS);
const petals = shades(FLOWERS);
const rockLight = new THREE.Color(ROCKS.light);
const rockDark = new THREE.Color(ROCKS.dark);

/** The two trees of the riding meadow: an order can name them, so they stand where the layout has them. */
const meadowTrees = (): TreeInstance[] =>
  [MEADOW_THINGS.treeWest, MEADOW_THINGS.treeEast].map(({ x, y, z, radius }, i) => ({ x, y, z, yaw: i * 2, scale: radius / TREE_SIZE.oak.trunk, kind: "oak", tint: 2 - i }));

export function groupScenery() {
  const { trees, bushes, rocks } = getScenery();
  return {
    oaks: [...trees.filter((t) => t.kind === "oak"), ...meadowTrees()],
    poplars: trees.filter((t) => t.kind === "poplar"),
    apples: trees.filter((t) => t.kind === "apple"),
    bushes: bushes.filter((b) => !b.roses),
    roses: bushes.filter((b) => b.roses),
    boulders: rocks.filter((r) => r.solid),
    pebbles: rocks.filter((r) => !r.solid),
  };
}

function stand(item: ScatterInstance, object: THREE.Object3D): void {
  object.position.set(item.x, item.y, item.z);
  object.rotation.set(0, item.yaw, 0);
  object.scale.setScalar(item.scale);
}

export function placeTree(tree: TreeInstance, object: THREE.Object3D, color: THREE.Color): void {
  stand(tree, object);
  color.copy(crowns[tree.kind][tree.tint % 3]);
}

export function placeBush(bush: BushInstance, object: THREE.Object3D, color: THREE.Color): void {
  stand(bush, object);
  color.copy(greens[bush.tint % greens.length]);
  settle(object, terrainHeight, 0.85 * bush.scale);
}

export function placeRock(rock: RockInstance, object: THREE.Object3D, color: THREE.Color, index: number): void {
  stand(rock, object);
  object.scale.y = rock.scale * rock.squash;
  color.copy(rockLight).lerp(rockDark, ((index * 53) % 11) / 10);
}

export function placeTuft(tuft: TuftInstance, object: THREE.Object3D, color: THREE.Color): void {
  stand(tuft, object);
  // Sunk a little, so that none of its blades begins in the air on a slope.
  object.position.y -= 0.05 * tuft.scale;
  color.copy(grasses[tuft.tint % grasses.length]);
}

export function placeFlower(flower: TuftInstance, object: THREE.Object3D, color: THREE.Color): void {
  stand(flower, object);
  object.position.y -= 0.03 * flower.scale;
  color.copy(petals[flower.tint % petals.length]);
}
