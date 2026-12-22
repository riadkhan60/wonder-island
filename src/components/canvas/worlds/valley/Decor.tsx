"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { WORLD } from "@/game/world/valley/config";
import { BOULDERS, GIANT_EGGS, GIANT_FERNS, type FernSpec, type RoundThingSpec } from "@/game/world/valley/layout";
import {
  getScenery,
  type LilyPadInstance,
  type ReedInstance,
  type SmallFernInstance,
  type ValleyFlowerInstance,
  type ValleyRockInstance,
  type ValleyTuftInstance,
} from "@/game/world/valley/scenery";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import {
  buildBoulder,
  buildFlower,
  buildGiantEgg,
  buildGiantFern,
  buildLilyFlower,
  buildLilyPad,
  buildReeds,
  buildRock,
  buildSmallFern,
  buildTuft,
} from "./models";
import { BOULDER, FLOWERS, GIANT_EGG, ROCK, TUFTS } from "./palette";

const flowerTints = FLOWERS.map((hex) => new THREE.Color(hex));
const tuftTints = TUFTS.map((hex) => new THREE.Color(hex));
const eggTints = GIANT_EGG.spots.map((hex) => new THREE.Color(hex));
const boulderTints = BOULDER.tints.map((hex) => new THREE.Color(hex));
const rockLight = new THREE.Color(ROCK.light);
const rockDark = new THREE.Color(ROCK.dark);

function placeFern(fern: SmallFernInstance, object: THREE.Object3D) {
  object.position.set(fern.x, fern.y - 0.02, fern.z);
  object.rotation.y = fern.yaw;
  object.scale.setScalar(fern.scale);
}

function placeFlower(flower: ValleyFlowerInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(flower.x, flower.y - 0.02, flower.z);
  object.rotation.y = flower.yaw;
  object.scale.setScalar(flower.scale);
  color.copy(flowerTints[flower.tint % flowerTints.length]);
}

function placeTuft(tuft: ValleyTuftInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(tuft.x, tuft.y - 0.03, tuft.z);
  object.rotation.y = tuft.yaw;
  object.scale.setScalar(tuft.scale);
  color.copy(tuftTints[index % tuftTints.length]);
}

function placeReeds(reeds: ReedInstance, object: THREE.Object3D) {
  object.position.set(reeds.x, reeds.y - 0.05, reeds.z);
  object.rotation.y = reeds.yaw;
  object.scale.setScalar(reeds.scale);
}

function placeRock(rock: ValleyRockInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(rock.x, rock.y - 0.05 * rock.scale, rock.z);
  object.rotation.y = rock.yaw;
  object.scale.set(rock.scale, rock.scale * rock.squash, rock.scale);
  color.copy(rockLight).lerp(rockDark, ((index * 53) % 11) / 11);
}

function placePad(pad: LilyPadInstance, object: THREE.Object3D) {
  object.position.set(pad.x, WORLD.seaLevel + 0.025, pad.z);
  object.rotation.y = pad.yaw;
  object.scale.setScalar(pad.scale);
}

function placeLily(pad: LilyPadInstance, object: THREE.Object3D) {
  object.position.set(pad.x, WORLD.seaLevel + 0.03, pad.z);
  object.rotation.y = pad.yaw * 1.7;
  object.scale.setScalar(pad.scale);
}

function placeEgg(egg: RoundThingSpec, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(egg.x, egg.y, egg.z);
  object.rotation.y = egg.yaw;
  object.scale.setScalar(egg.radius);
  color.copy(eggTints[egg.tint % eggTints.length]);
}

function placeBoulder(boulder: RoundThingSpec, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(boulder.x, boulder.y, boulder.z);
  object.rotation.y = boulder.yaw;
  object.scale.setScalar(boulder.radius);
  color.copy(boulderTints[boulder.tint % boulderTints.length]);
}

function placeGiantFern(fern: FernSpec, object: THREE.Object3D) {
  object.position.set(fern.x, fern.y - 0.04, fern.z);
  object.rotation.y = fern.yaw;
  object.scale.setScalar(fern.scale);
}

/**
 * Ferns, flowers, reeds, lily pads, rocks and long grass: the small things
 * that make the valley feel green and old. The giant eggs, the big round
 * rocks and the ferns taller than Milo are drawn here too.
 */
export function Decor() {
  const { decorDensity } = useQuality();
  const scenery = getScenery();
  const geometries = useMemo(
    () => ({
      fern: buildSmallFern(),
      flower: buildFlower(),
      tuft: buildTuft(),
      reeds: buildReeds(),
      rock: buildRock(),
      pad: buildLilyPad(),
      lily: buildLilyFlower(),
      egg: buildGiantEgg(),
      boulder: buildBoulder(),
      giantFern: buildGiantFern(),
    }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);

  // Boulders are obstacles, so they are always drawn; pebbles thin out with quality.
  const { boulders, pebbles, lilies } = useMemo(
    () => ({
      boulders: scenery.rocks.filter((rock) => rock.solid),
      pebbles: scenery.rocks.filter((rock) => !rock.solid),
      lilies: scenery.lilyPads.filter((pad) => pad.flower),
    }),
    [scenery],
  );

  return (
    <>
      <Instanced geometry={geometries.fern} material={sceneryMaterial} items={scenery.ferns} place={placeFern} density={decorDensity} />
      <Instanced geometry={geometries.flower} material={sceneryMaterial} items={scenery.flowers} place={placeFlower} density={decorDensity} />
      <Instanced geometry={geometries.tuft} material={sceneryMaterial} items={scenery.tufts} place={placeTuft} density={decorDensity} />
      <Instanced geometry={geometries.reeds} material={sceneryMaterial} items={scenery.reeds} place={placeReeds} density={decorDensity} />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={boulders} place={placeRock} castShadow receiveShadow />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={pebbles} place={placeRock} density={decorDensity} />
      <Instanced geometry={geometries.pad} material={sceneryMaterial} items={scenery.lilyPads} place={placePad} />
      <Instanced geometry={geometries.lily} material={sceneryMaterial} items={lilies} place={placeLily} />
      {/* These three are landmarks, and the eggs and round rocks are obstacles too. */}
      <Instanced geometry={geometries.egg} material={sceneryMaterial} items={GIANT_EGGS} place={placeEgg} castShadow receiveShadow />
      <Instanced geometry={geometries.boulder} material={sceneryMaterial} items={BOULDERS} place={placeBoulder} castShadow receiveShadow />
      <Instanced geometry={geometries.giantFern} material={sceneryMaterial} items={GIANT_FERNS} place={placeGiantFern} castShadow />
    </>
  );
}
