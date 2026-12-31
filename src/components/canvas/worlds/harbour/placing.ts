/**
 * Where each tree, bush, stone, tuft and piece of cargo stands, how big it
 * is and in which colour: the rules the scene draws by whatever it draws many
 * times over. Nothing here knows about React.
 */
import * as THREE from "three";
import { getScenery, type BushInstance, type CargoInstance, type RockInstance, type ScatterInstance, type TreeInstance, type TuftInstance } from "@/game/world/harbour/scenery";
import { terrainHeight } from "@/game/world/harbour/terrain";
import { settle } from "../../lib/settle";
import { BUSHES, LEAVES, ROCKS, TUFTS } from "./palette";

const leaves = LEAVES.map((hex) => new THREE.Color(hex));
const greens = BUSHES.greens.map((hex) => new THREE.Color(hex));
const grasses = TUFTS.map((hex) => new THREE.Color(hex));
const rockLight = new THREE.Color(ROCKS.light);
const rockDark = new THREE.Color(ROCKS.dark);

export function groupScenery() {
  const { trees, bushes, rocks, cargo } = getScenery();
  return {
    pines: trees.filter((t) => t.kind === "pine"),
    round: trees.filter((t) => t.kind === "round"),
    bushes: bushes.filter((b) => !b.flowers),
    thrift: bushes.filter((b) => b.flowers),
    boulders: rocks.filter((r) => r.solid),
    pebbles: rocks.filter((r) => !r.solid),
    barrels: cargo.filter((c) => c.kind === "barrel"),
    crates: cargo.filter((c) => c.kind === "crate"),
    ropes: cargo.filter((c) => c.kind === "rope"),
  };
}

function stand(item: ScatterInstance, object: THREE.Object3D): void {
  object.position.set(item.x, item.y, item.z);
  object.rotation.set(0, item.yaw, 0);
  object.scale.setScalar(item.scale);
}

export function placeTree(tree: TreeInstance, object: THREE.Object3D, color: THREE.Color): void {
  stand(tree, object);
  // Every pine leans the same way, more or less: the wind comes in from the sea.
  if (tree.kind === "pine") object.rotation.y = (tree.yaw - Math.PI) * 0.12;
  color.copy(leaves[tree.tint % leaves.length]);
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

export const placeCargo = (cargo: CargoInstance, object: THREE.Object3D): void => stand(cargo, object);
