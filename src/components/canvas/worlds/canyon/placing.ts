/**
 * Where each cactus, flower, stone, tuft, palm and crag of Turbo Canyon
 * stands in the world, how big it is, which way it is turned and in which
 * colour, and the same for the mesas and the stacks of tyres: the rules the
 * scene draws by whatever it draws many times over. Nothing here knows about
 * React.
 */
import * as THREE from "three";
import { GIANT_CACTUS, type LandmarkSpec, type MesaSpec } from "@/game/world/canyon/layout";
import {
  CACTUS_SIZE,
  getScenery,
  type CactusInstance,
  type CactusKind,
  type CragInstance,
  type DesertRockInstance,
  type PalmInstance,
  type TuftInstance,
} from "@/game/world/canyon/scenery";
import { CACTUS_TOP, MOST_ARMS } from "./models";
import { CACTUS, ROCKS, TRACK, TUFTS } from "./palette";

const UP = new THREE.Vector3(0, 1, 0);

const greens = CACTUS.greens.map((hex) => new THREE.Color(hex));
const flowerPaints = CACTUS.flowers.map((hex) => new THREE.Color(hex));
const rockLight = new THREE.Color(ROCKS.light);
const rockDark = new THREE.Color(ROCKS.dark);
const straws = TUFTS.map((hex) => new THREE.Color(hex));
const tyrePaints = TRACK.tyrePaints.map((hex) => new THREE.Color(hex));

/** How big the flower of each kind of cactus is, for a cactus of scale one: smaller on the thin pads of a prickly pear. */
export const FLOWER_SIZE: Record<CactusKind, number> = { saguaro: 1, barrel: 1, prickly: 0.7 };

/** How far a tuft of grass is sunk into the sand, for a tuft of scale one: far enough that none of its blades begins in the air on a slope. */
const TUFT_SINK = 0.06;

/** The canyon's cacti and stones, sorted into the piles that are each drawn in one go. */
export interface SceneryGroups {
  /** The tall cacti by how many arms they have: those with none first. */
  saguaros: CactusInstance[][];
  barrels: CactusInstance[];
  pears: CactusInstance[];
  /** The cacti of every kind that wear a flower. */
  flowering: CactusInstance[];
  /** The stones big enough to stop a kart. */
  boulders: DesertRockInstance[];
  pebbles: DesertRockInstance[];
}

/**
 * The giant cactus inside the S-bend: a tall cactus with every arm and a
 * flower, grown until its trunk is as thick as the round that stops a kart.
 * It is drawn with the other tall cacti.
 */
const GIANT: CactusInstance = {
  x: GIANT_CACTUS.x,
  y: GIANT_CACTUS.y,
  z: GIANT_CACTUS.z,
  yaw: GIANT_CACTUS.yaw,
  scale: GIANT_CACTUS.radius / CACTUS_SIZE.saguaro.trunk,
  kind: "saguaro",
  tint: 0,
  arms: MOST_ARMS,
  flower: true,
};

export function groupScenery(): SceneryGroups {
  const rocks = getScenery().rocks;
  const cacti = [...getScenery().cacti, GIANT];
  return {
    saguaros: Array.from({ length: MOST_ARMS + 1 }, (_, arms) => cacti.filter((cactus) => cactus.kind === "saguaro" && cactus.arms === arms)),
    barrels: cacti.filter((cactus) => cactus.kind === "barrel"),
    pears: cacti.filter((cactus) => cactus.kind === "prickly"),
    flowering: cacti.filter((cactus) => cactus.flower),
    boulders: rocks.filter((rock) => rock.solid),
    pebbles: rocks.filter((rock) => !rock.solid),
  };
}

/** A cactus stands just where the scenery says, the same size every way: its model is made to the measures a kart bumps into. */
export function placeCactus(cactus: CactusInstance, object: THREE.Object3D, color: THREE.Color): void {
  object.position.set(cactus.x, cactus.y, cactus.z);
  object.rotation.y = cactus.yaw;
  object.scale.setScalar(cactus.scale);
  color.copy(greens[cactus.tint % greens.length]);
}

const top = new THREE.Vector3();

/** The flower of a cactus sits on the top of it, wherever that is once the cactus has been turned and brought to size. The flowers are pink, yellow and cream by turns. */
export function placeCactusFlower(cactus: CactusInstance, object: THREE.Object3D, color: THREE.Color, index: number): void {
  top.set(...CACTUS_TOP[cactus.kind]).multiplyScalar(cactus.scale).applyAxisAngle(UP, cactus.yaw);
  object.position.set(cactus.x + top.x, cactus.y + top.y, cactus.z + top.z);
  object.scale.setScalar(cactus.scale * FLOWER_SIZE[cactus.kind]);
  color.copy(flowerPaints[index % flowerPaints.length]);
}

/** A boulder or a pebble: its model is widest through its middle, and lies there on the sand, as the round that stops a kart expects. Each is a red of its own. */
export function placeRock(rock: DesertRockInstance, object: THREE.Object3D, color: THREE.Color, index: number): void {
  object.position.set(rock.x, rock.y, rock.z);
  object.rotation.y = rock.yaw;
  object.scale.set(rock.scale, rock.scale * rock.squash, rock.scale);
  color.copy(rockLight).lerp(rockDark, ((index * 53) % 11) / 10);
}

export function placeTuft(tuft: TuftInstance, object: THREE.Object3D, color: THREE.Color): void {
  object.position.set(tuft.x, tuft.y - TUFT_SINK * tuft.scale, tuft.z);
  object.rotation.y = tuft.yaw;
  object.scale.setScalar(tuft.scale);
  color.copy(straws[tuft.tint % straws.length]);
}

/** A palm keeps its own colours. */
export function placePalm(palm: PalmInstance, object: THREE.Object3D): void {
  object.position.set(palm.x, palm.y, palm.z);
  object.rotation.y = palm.yaw;
  object.scale.setScalar(palm.scale);
}

/** A crag is as wide at its foot as the round that stops a kart, and taller or squatter as the scenery says. It keeps its own colours. */
export function placeCrag(crag: CragInstance, object: THREE.Object3D): void {
  object.position.set(crag.x, crag.y, crag.z);
  object.rotation.y = crag.yaw;
  object.scale.set(crag.scale, crag.scale * crag.squash, crag.scale);
}

/** A mesa is as wide as the round that stops a kart and as tall as the island has it. It keeps its own colours. */
export function placeMesa(mesa: MesaSpec, object: THREE.Object3D): void {
  object.position.set(mesa.x, mesa.y, mesa.z);
  object.rotation.y = mesa.yaw;
  object.scale.set(mesa.radius, mesa.height, mesa.radius);
}

/** A stack of tyres stands on its spot of a wall, turned along the road. The stacks of a wall are red and white by turns. */
export function placeTyreStack(stack: LandmarkSpec, object: THREE.Object3D, color: THREE.Color, index: number): void {
  object.position.set(stack.x, stack.y, stack.z);
  object.rotation.y = stack.yaw;
  color.copy(tyrePaints[index % tyrePaints.length]);
}
