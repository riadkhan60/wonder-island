"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  getScenery,
  type BushInstance,
  type FlowerInstance,
  type GrassInstance,
  type LilyPadInstance,
  type MushroomInstance,
  type ReedInstance,
  type RockInstance,
} from "@/game/world/forest/scenery";
import { terrainHeight } from "@/game/world/forest/terrain";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { settle } from "../../lib/settle";
import { buildBush, buildFlower, buildGrass, buildLilyPad, buildLotus, buildReeds, buildRock, buildToadstool } from "./models";
import { BUSH, FLOWER, ROCK, TOADSTOOL } from "./palette";

const flowerTints = FLOWER.map((hex) => new THREE.Color(hex));
const bushTints = BUSH.map((hex) => new THREE.Color(hex));
const toadstoolTints = TOADSTOOL.map((hex) => new THREE.Color(hex));
const grassTints = ["#86d877", "#78d070", "#a9e283", "#93dc7e"].map((hex) => new THREE.Color(hex));
const rockLight = new THREE.Color(ROCK.light);
const rockDark = new THREE.Color(ROCK.dark);

function placeFlower(flower: FlowerInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(flower.x, flower.y - 0.02, flower.z);
  object.rotation.y = flower.yaw;
  object.scale.setScalar(flower.scale * 1.15);
  color.copy(flowerTints[flower.tint % flowerTints.length]);
}

function placeGrass(tuft: GrassInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(tuft.x, tuft.y - 0.02, tuft.z);
  object.rotation.y = tuft.yaw;
  object.scale.setScalar(tuft.scale);
  color.copy(grassTints[index % grassTints.length]);
}

function placeRock(rock: RockInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(rock.x, rock.y - 0.05 * rock.scale, rock.z);
  object.rotation.y = rock.yaw;
  object.scale.set(rock.scale, rock.scale * rock.squash, rock.scale);
  color.copy(rockLight).lerp(rockDark, ((index * 53) % 11) / 11);
}

function placeBush(bush: BushInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(bush.x, bush.y - 0.08, bush.z);
  object.rotation.y = bush.yaw;
  object.scale.setScalar(bush.scale * 1.15);
  color.copy(bushTints[bush.tint % bushTints.length]);
  settle(object, terrainHeight, 0.85 * bush.scale);
}

function placeToadstool(mushroom: MushroomInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(mushroom.x, mushroom.y - 0.02, mushroom.z);
  object.rotation.y = mushroom.yaw;
  object.scale.setScalar(mushroom.scale * 1.5);
  color.copy(toadstoolTints[mushroom.tint % toadstoolTints.length]);
}

function placeLilyPad(pad: LilyPadInstance, object: THREE.Object3D) {
  object.position.set(pad.x, pad.y + 0.03, pad.z);
  object.rotation.y = pad.yaw;
  object.scale.setScalar(pad.scale);
}

function placeReeds(reed: ReedInstance, object: THREE.Object3D) {
  object.position.set(reed.x, Math.min(reed.y, 0) - 0.05, reed.z);
  object.rotation.y = reed.yaw;
  object.scale.setScalar(reed.scale);
}

/** Flowers, grass, rocks and everything else that makes the island feel alive. */
export function Decor() {
  const { decorDensity } = useQuality();
  const scenery = getScenery();
  const geometries = useMemo(
    () => ({
      flower: buildFlower(),
      grass: buildGrass(),
      rock: buildRock(),
      bush: buildBush(),
      toadstool: buildToadstool(),
      lilyPad: buildLilyPad(),
      lotus: buildLotus(),
      reeds: buildReeds(),
    }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  // Boulders are obstacles, so they are always drawn; pebbles thin out with quality.
  const { boulders, pebbles, lotusPads } = useMemo(
    () => ({
      boulders: scenery.rocks.filter((rock) => rock.solid),
      pebbles: scenery.rocks.filter((rock) => !rock.solid),
      lotusPads: scenery.lilyPads.filter((pad) => pad.flower),
    }),
    [scenery],
  );

  return (
    <>
      <Instanced
        geometry={geometries.flower}
        material={sceneryMaterial}
        items={scenery.flowers}
        place={placeFlower}
        density={decorDensity}
      />
      <Instanced
        geometry={geometries.grass}
        material={sceneryMaterial}
        items={scenery.grass}
        place={placeGrass}
        density={decorDensity}
      />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={boulders} place={placeRock} castShadow receiveShadow />
      <Instanced
        geometry={geometries.rock}
        material={sceneryMaterial}
        items={pebbles}
        place={placeRock}
        density={decorDensity}
      />
      <Instanced geometry={geometries.bush} material={sceneryMaterial} items={scenery.bushes} place={placeBush} castShadow />
      <Instanced
        geometry={geometries.toadstool}
        material={sceneryMaterial}
        items={scenery.mushrooms}
        place={placeToadstool}
        density={decorDensity}
      />
      <Instanced geometry={geometries.lilyPad} material={sceneryMaterial} items={scenery.lilyPads} place={placeLilyPad} />
      <Instanced geometry={geometries.lotus} material={sceneryMaterial} items={lotusPads} place={placeLilyPad} />
      <Instanced geometry={geometries.reeds} material={sceneryMaterial} items={scenery.reeds} place={placeReeds} />
    </>
  );
}
