"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { WORLD } from "@/game/world/moon/config";
import {
  getScenery,
  SPIRE_SIZE,
  type CraterletInstance,
  type MoonRockInstance,
  type PoolStarInstance,
  type SpireInstance,
  type SproutInstance,
} from "@/game/world/moon/scenery";
import { terrainHeight } from "@/game/world/moon/terrain";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { layOn, settle } from "../../lib/settle";
import { buildCraterlet, buildPoolStar, buildRock, buildSpire, buildSprout } from "./models";
import { CRYSTALS, ROCK, SPROUTS } from "./palette";

const crystalTints = CRYSTALS.map((hex) => new THREE.Color(hex));
const sproutTints = SPROUTS.map((hex) => new THREE.Color(hex));
const rockLight = new THREE.Color(ROCK.light);
const rockDark = new THREE.Color(ROCK.dark);

/** Every rock is a grey of its own, between the palest and the darkest moon rock. */
function stoneGrey(color: THREE.Color, index: number) {
  color.copy(rockLight).lerp(rockDark, ((index * 53) % 11) / 11);
}

function placeRockSpire(spire: SpireInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(spire.x, spire.y, spire.z);
  object.rotation.y = spire.yaw;
  object.scale.setScalar(spire.scale);
  stoneGrey(color, index);
  settle(object, terrainHeight, SPIRE_SIZE.rock.base * spire.scale);
}

function placeCrystal(spire: SpireInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(spire.x, spire.y, spire.z);
  object.rotation.y = spire.yaw;
  object.scale.setScalar(spire.scale);
  color.copy(crystalTints[spire.tint % crystalTints.length]);
  settle(object, terrainHeight, SPIRE_SIZE.crystal.base * spire.scale);
}

function placeRock(rock: MoonRockInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(rock.x, rock.y - 0.05 * rock.scale, rock.z);
  object.rotation.y = rock.yaw;
  object.scale.set(rock.scale, rock.scale * rock.squash, rock.scale);
  stoneGrey(color, index);
}

function placeCraterlet(craterlet: CraterletInstance, object: THREE.Object3D) {
  object.position.set(craterlet.x, craterlet.y, craterlet.z);
  object.scale.setScalar(craterlet.scale);
  layOn(object, terrainHeight, craterlet.scale, craterlet.yaw);
}

function placeSprout(sprout: SproutInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(sprout.x, sprout.y, sprout.z);
  object.rotation.y = sprout.yaw;
  object.scale.setScalar(sprout.scale);
  color.copy(sproutTints[sprout.tint % sproutTints.length]);
}

function placePoolStar(star: PoolStarInstance, object: THREE.Object3D) {
  object.position.set(star.x, WORLD.seaLevel + 0.02, star.z);
  object.rotation.y = star.yaw;
  object.scale.setScalar(star.scale);
}

/**
 * What lies scattered over the moon: spires of rock and clusters of glowing
 * crystals, boulders and pebbles, little craters pressed into the dust, star
 * sprouts, and the little stars that float on the Star Pool.
 */
export function Decor() {
  const { decorDensity } = useQuality();
  const scenery = getScenery();
  const geometries = useMemo(
    () => ({
      rockSpire: buildSpire("rock"),
      crystal: buildSpire("crystal"),
      rock: buildRock(),
      craterlet: buildCraterlet(),
      sprout: buildSprout(),
      poolStar: buildPoolStar(),
    }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);

  // Spires and boulders are obstacles, so they are always drawn; pebbles, little craters and sprouts thin out with quality.
  const { rockSpires, crystals, boulders, pebbles } = useMemo(
    () => ({
      rockSpires: scenery.spires.filter((spire) => spire.kind === "rock"),
      crystals: scenery.spires.filter((spire) => spire.kind === "crystal"),
      boulders: scenery.rocks.filter((rock) => rock.solid),
      pebbles: scenery.rocks.filter((rock) => !rock.solid),
    }),
    [scenery],
  );

  return (
    <>
      <Instanced geometry={geometries.rockSpire} material={sceneryMaterial} items={rockSpires} place={placeRockSpire} castShadow receiveShadow />
      <Instanced geometry={geometries.crystal} material={sceneryMaterial} items={crystals} place={placeCrystal} castShadow receiveShadow />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={boulders} place={placeRock} castShadow receiveShadow />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={pebbles} place={placeRock} density={decorDensity} />
      <Instanced geometry={geometries.craterlet} material={sceneryMaterial} items={scenery.craterlets} place={placeCraterlet} density={decorDensity} receiveShadow />
      <Instanced geometry={geometries.sprout} material={sceneryMaterial} items={scenery.sprouts} place={placeSprout} density={decorDensity} />
      <Instanced geometry={geometries.poolStar} material={sceneryMaterial} items={scenery.poolStars} place={placePoolStar} />
    </>
  );
}
