"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { WORLD } from "@/game/world/savanna/config";
import { TALL_GRASS, type GrassClumpSpec } from "@/game/world/savanna/layout";
import {
  getScenery,
  type BushInstance,
  type SavannaFlowerInstance,
  type SavannaRockInstance,
  type SmallPlantInstance,
  type WaterLilyInstance,
} from "@/game/world/savanna/scenery";
import { terrainHeight } from "@/game/world/savanna/terrain";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { settle } from "../../lib/settle";
import { buildBush, buildFlower, buildLilyFlower, buildLilyPad, buildReeds, buildRock, buildTallGrass, buildTuft } from "./models";
import { BUSHES, FLOWERS, ROCK, TUFTS } from "./palette";

const bushTints = BUSHES.map((hex) => new THREE.Color(hex));
const flowerTints = FLOWERS.map((hex) => new THREE.Color(hex));
const tuftTints = TUFTS.map((hex) => new THREE.Color(hex));
const rockLight = new THREE.Color(ROCK.light);
const rockDark = new THREE.Color(ROCK.dark);

function placeBush(bush: BushInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(bush.x, bush.y, bush.z);
  object.rotation.y = bush.yaw;
  object.scale.setScalar(bush.scale);
  color.copy(bushTints[bush.tint % bushTints.length]);
  settle(object, terrainHeight, 0.85 * bush.scale);
}

function placeTuft(tuft: SmallPlantInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(tuft.x, tuft.y - 0.03, tuft.z);
  object.rotation.y = tuft.yaw;
  object.scale.setScalar(tuft.scale);
  color.copy(tuftTints[index % tuftTints.length]);
}

function placeFlower(flower: SavannaFlowerInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(flower.x, flower.y - 0.02, flower.z);
  object.rotation.y = flower.yaw;
  object.scale.setScalar(flower.scale);
  color.copy(flowerTints[flower.tint % flowerTints.length]);
}

function placeReeds(reeds: SmallPlantInstance, object: THREE.Object3D) {
  object.position.set(reeds.x, reeds.y - 0.05, reeds.z);
  object.rotation.y = reeds.yaw;
  object.scale.setScalar(reeds.scale);
}

function placeRock(rock: SavannaRockInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(rock.x, rock.y - 0.05 * rock.scale, rock.z);
  object.rotation.y = rock.yaw;
  object.scale.set(rock.scale, rock.scale * rock.squash, rock.scale);
  color.copy(rockLight).lerp(rockDark, ((index * 53) % 11) / 11);
}

function placePad(lily: WaterLilyInstance, object: THREE.Object3D) {
  object.position.set(lily.x, WORLD.seaLevel + 0.025, lily.z);
  object.rotation.y = lily.yaw;
  object.scale.setScalar(lily.scale);
}

function placeLily(lily: WaterLilyInstance, object: THREE.Object3D) {
  object.position.set(lily.x, WORLD.seaLevel + 0.03, lily.z);
  object.rotation.y = lily.yaw * 1.7;
  object.scale.setScalar(lily.scale);
}

function placeTallGrass(clump: GrassClumpSpec, object: THREE.Object3D) {
  object.position.set(clump.x, clump.y - 0.04, clump.z);
  object.rotation.y = clump.yaw;
  object.scale.setScalar(clump.scale);
}

/**
 * Thorn bushes, golden grass, flowers, papyrus, water lilies and rocks: the
 * small things that make the savanna feel wide and warm. The clumps of grass
 * taller than Milo are drawn here too.
 */
export function Decor() {
  const { decorDensity } = useQuality();
  const scenery = getScenery();
  const geometries = useMemo(
    () => ({
      bush: buildBush(),
      tuft: buildTuft(),
      flower: buildFlower(),
      reeds: buildReeds(),
      rock: buildRock(),
      pad: buildLilyPad(),
      lily: buildLilyFlower(),
      tallGrass: buildTallGrass(),
    }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);

  // Boulders are obstacles, so they are always drawn; pebbles thin out with quality.
  const { boulders, pebbles, flowering } = useMemo(
    () => ({
      boulders: scenery.rocks.filter((rock) => rock.solid),
      pebbles: scenery.rocks.filter((rock) => !rock.solid),
      flowering: scenery.lilies.filter((lily) => lily.flower),
    }),
    [scenery],
  );

  return (
    <>
      <Instanced geometry={geometries.bush} material={sceneryMaterial} items={scenery.bushes} place={placeBush} castShadow receiveShadow />
      <Instanced geometry={geometries.tuft} material={sceneryMaterial} items={scenery.tufts} place={placeTuft} density={decorDensity} />
      <Instanced geometry={geometries.flower} material={sceneryMaterial} items={scenery.flowers} place={placeFlower} density={decorDensity} />
      <Instanced geometry={geometries.reeds} material={sceneryMaterial} items={scenery.reeds} place={placeReeds} density={decorDensity} />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={boulders} place={placeRock} castShadow receiveShadow />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={pebbles} place={placeRock} density={decorDensity} />
      <Instanced geometry={geometries.pad} material={sceneryMaterial} items={scenery.lilies} place={placePad} />
      <Instanced geometry={geometries.lily} material={sceneryMaterial} items={flowering} place={placeLily} />
      {/* A landmark: a star and a calf hide in it. */}
      <Instanced geometry={geometries.tallGrass} material={sceneryMaterial} items={TALL_GRASS} place={placeTallGrass} castShadow />
    </>
  );
}
