"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { RUN_FLAGS, type RunFlagSpec } from "@/game/world/peaks/layout";
import {
  getScenery,
  type BambooInstance,
  type DriftInstance,
  type FlowerInstance,
  type PeakRockInstance,
} from "@/game/world/peaks/scenery";
import { snowCover } from "@/game/world/peaks/terrain";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { buildBamboo, buildDrift, buildFlower, buildRock, buildRunFlag } from "./models";
import { FLAGS, FLOWERS, ROCK } from "./palette";

/** The fewest and the most canes a clump of bamboo has; each number of canes is its own model. */
const CANES = [4, 5, 6, 7] as const;

/** Drifts are low enough for a bunny to plough straight through. */
const DRIFT_HEIGHT = 0.5;

const rockLight = new THREE.Color(ROCK.light);
const rockDark = new THREE.Color(ROCK.dark);
const flowerTints = FLOWERS.map((hex) => new THREE.Color(hex));
const flagTints = { red: new THREE.Color(FLAGS.red), blue: new THREE.Color(FLAGS.blue) };

function placeRock(rock: PeakRockInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  // The middle of the model is its widest; it sits there on the ground, as the boulder's collider expects.
  object.position.set(rock.x, rock.y, rock.z);
  object.rotation.y = rock.yaw;
  object.scale.set(rock.scale, rock.scale * rock.squash, rock.scale);
  color.copy(rockLight).lerp(rockDark, ((index * 53) % 11) / 11);
}

function placeDrift(drift: DriftInstance, object: THREE.Object3D) {
  object.position.set(drift.x, drift.y - 0.04, drift.z);
  object.rotation.y = drift.yaw;
  object.scale.set(drift.scale, drift.scale * drift.squash * DRIFT_HEIGHT, drift.scale * 0.85);
}

function placeFlower(flower: FlowerInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(flower.x, flower.y - 0.02, flower.z);
  object.rotation.y = flower.yaw;
  object.scale.setScalar(flower.scale);
  color.copy(flowerTints[flower.tint % flowerTints.length]);
}

function placeBamboo(clump: BambooInstance, object: THREE.Object3D) {
  object.position.set(clump.x, clump.y, clump.z);
  object.rotation.y = clump.yaw;
  object.scale.setScalar(clump.scale);
}

function placeFlag(flag: RunFlagSpec, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(flag.x, flag.y, flag.z);
  object.rotation.y = flag.yaw;
  color.copy(flagTints[flag.colour]);
}

/** True for a rock high enough up to have snow on it; lower down rocks are mossy. */
function snowyRock(rock: PeakRockInstance): boolean {
  return snowCover(rock.x, rock.z, rock.y) > 0.5;
}

/**
 * The small things that make the mountain look lived in: snowy and mossy
 * rocks, soft drifts of snow up high, wildflowers on the meadows, clumps of
 * bamboo in Ruby's grove, and the little flags down both sides of the sled
 * run. Boulders and flags are always drawn; pebbles and flowers thin out on
 * lower graphics settings.
 */
export function Decor() {
  const { decorDensity } = useQuality();
  const geometries = useMemo(
    () => ({
      snowyRock: buildRock(true),
      mossyRock: buildRock(false),
      drift: buildDrift(),
      flower: buildFlower(),
      flag: buildRunFlag(),
      bamboo: CANES.map((canes) => buildBamboo(canes)),
    }),
    [],
  );
  useEffect(
    () => () => {
      const { bamboo, ...rest } = geometries;
      Object.values(rest).forEach((geometry) => geometry.dispose());
      bamboo.forEach((geometry) => geometry.dispose());
    },
    [geometries],
  );
  const groups = useMemo(() => {
    const { rocks, bamboo } = getScenery();
    return {
      snowyBoulders: rocks.filter((rock) => rock.solid && snowyRock(rock)),
      mossyBoulders: rocks.filter((rock) => rock.solid && !snowyRock(rock)),
      snowyPebbles: rocks.filter((rock) => !rock.solid && snowyRock(rock)),
      mossyPebbles: rocks.filter((rock) => !rock.solid && !snowyRock(rock)),
      bamboo: CANES.map((canes) => bamboo.filter((clump) => clump.canes === canes)),
    };
  }, []);
  const { drifts, flowers } = getScenery();

  return (
    <>
      <Instanced geometry={geometries.snowyRock} material={sceneryMaterial} items={groups.snowyBoulders} place={placeRock} castShadow receiveShadow />
      <Instanced geometry={geometries.mossyRock} material={sceneryMaterial} items={groups.mossyBoulders} place={placeRock} castShadow receiveShadow />
      <Instanced geometry={geometries.snowyRock} material={sceneryMaterial} items={groups.snowyPebbles} place={placeRock} density={decorDensity} />
      <Instanced geometry={geometries.mossyRock} material={sceneryMaterial} items={groups.mossyPebbles} place={placeRock} density={decorDensity} />
      <Instanced geometry={geometries.drift} material={sceneryMaterial} items={drifts} place={placeDrift} receiveShadow />
      <Instanced geometry={geometries.flower} material={sceneryMaterial} items={flowers} place={placeFlower} density={decorDensity} />
      {CANES.map((canes, i) => (
        <Instanced
          key={canes}
          geometry={geometries.bamboo[i]}
          material={sceneryMaterial}
          items={groups.bamboo[i]}
          place={placeBamboo}
          castShadow
          receiveShadow
        />
      ))}
      <Instanced geometry={geometries.flag} material={sceneryMaterial} items={RUN_FLAGS} place={placeFlag} castShadow />
    </>
  );
}
