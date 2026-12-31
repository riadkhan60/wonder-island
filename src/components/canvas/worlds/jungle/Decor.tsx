"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { WORLD } from "@/game/world/jungle/config";
import { GIANT_LEAVES, type LeafClumpSpec } from "@/game/world/jungle/layout";
import {
  getScenery,
  type BushInstance,
  type JungleFlowerInstance,
  type JungleRockInstance,
  type SmallPlantInstance,
  type WaterLilyInstance,
} from "@/game/world/jungle/scenery";
import { terrainHeight } from "@/game/world/jungle/terrain";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { settle } from "../../lib/settle";
import { buildBush, buildFern, buildFlower, buildLeafClump, buildLilyFlower, buildLilyPad, buildReeds, buildRock } from "./models";
import { BUSHES, FERNS, FLOWERS, ROCK } from "./palette";

const bushTints = BUSHES.map((hex) => new THREE.Color(hex));
const fernTints = FERNS.map((hex) => new THREE.Color(hex));
const flowerTints = FLOWERS.map((hex) => new THREE.Color(hex));
const rockLight = new THREE.Color(ROCK.light);
const rockDark = new THREE.Color(ROCK.dark);

function placeBush(bush: BushInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(bush.x, bush.y, bush.z);
  object.rotation.y = bush.yaw;
  object.scale.setScalar(bush.scale);
  color.copy(bushTints[bush.tint % bushTints.length]);
  settle(object, terrainHeight, 0.85 * bush.scale);
}

function placeFern(fern: SmallPlantInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(fern.x, fern.y - 0.03, fern.z);
  object.rotation.y = fern.yaw;
  object.scale.setScalar(fern.scale);
  color.copy(fernTints[index % fernTints.length]);
}

function placeFlower(flower: JungleFlowerInstance, object: THREE.Object3D, color: THREE.Color) {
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

function placeRock(rock: JungleRockInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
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

function placeLeaves(clump: LeafClumpSpec, object: THREE.Object3D) {
  object.position.set(clump.x, clump.y - 0.04, clump.z);
  object.rotation.y = clump.yaw;
  object.scale.setScalar(clump.scale);
}

/**
 * Leafy bushes, ferns, flowers, cattails, water lilies and mossy rocks: the
 * small things that make the jungle feel thick and green. The giant leaves a
 * star and a pup hide under are drawn here too.
 */
export function Decor() {
  const { decorDensity } = useQuality();
  const scenery = getScenery();
  const geometries = useMemo(
    () => ({
      bush: buildBush(),
      fern: buildFern(),
      flower: buildFlower(),
      reeds: buildReeds(),
      rock: buildRock(),
      pad: buildLilyPad(),
      lily: buildLilyFlower(),
      leaves: buildLeafClump(),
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
      <Instanced geometry={geometries.fern} material={sceneryMaterial} items={scenery.ferns} place={placeFern} density={decorDensity} />
      <Instanced geometry={geometries.flower} material={sceneryMaterial} items={scenery.flowers} place={placeFlower} density={decorDensity} />
      <Instanced geometry={geometries.reeds} material={sceneryMaterial} items={scenery.reeds} place={placeReeds} density={decorDensity} />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={boulders} place={placeRock} castShadow receiveShadow />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={pebbles} place={placeRock} density={decorDensity} />
      <Instanced geometry={geometries.pad} material={sceneryMaterial} items={scenery.lilies} place={placePad} />
      <Instanced geometry={geometries.lily} material={sceneryMaterial} items={flowering} place={placeLily} />
      {/* A landmark: a star and a pup hide under them. */}
      <Instanced geometry={geometries.leaves} material={sceneryMaterial} items={GIANT_LEAVES} place={placeLeaves} castShadow />
    </>
  );
}
