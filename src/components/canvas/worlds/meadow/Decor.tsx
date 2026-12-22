"use client";

import { useCallback, useEffect, useMemo } from "react";
import * as THREE from "three";
import { WORLD } from "@/game/world/meadow/config";
import { GIANT_PUMPKINS, type GiantPumpkinSpec } from "@/game/world/meadow/layout";
import {
  getScenery,
  type BaleInstance,
  type FloatingLeafInstance,
  type LeafInstance,
  type MeadowRockInstance,
  type SmallPumpkinInstance,
  type TuftInstance,
} from "@/game/world/meadow/scenery";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useSceneWorld } from "../../lib/sceneWorld";
import { useQuality } from "../../lib/useQuality";
import {
  buildBale,
  buildFallenLeaf,
  buildFloatingLeaf,
  buildGiantPumpkin,
  buildRock,
  buildSmallPumpkin,
  buildTuft,
} from "./models";
import { LEAVES, PUMPKINS, ROCK, TUFTS } from "./palette";

/** A fallen leaf is about as long as Milo's foot. The ones on the pond are bigger, to be seen from the bank. */
const LEAF_SIZE = 0.36;
const FLOATING_LEAF_SIZE = 0.52;

const leafTints = LEAVES.map((hex) => new THREE.Color(hex));
const pumpkinTints = PUMPKINS.map((hex) => new THREE.Color(hex));
const tuftTints = TUFTS.map((hex) => new THREE.Color(hex));
const rockLight = new THREE.Color(ROCK.light);
const rockDark = new THREE.Color(ROCK.dark);

const straightUp = new THREE.Vector3(0, 1, 0);
const slope = new THREE.Vector3();
const spin = new THREE.Quaternion();

function placeFloater(leaf: FloatingLeafInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(leaf.x, WORLD.seaLevel + 0.02, leaf.z);
  object.rotation.y = leaf.yaw;
  object.scale.setScalar(leaf.scale * FLOATING_LEAF_SIZE);
  color.copy(leafTints[leaf.tint % leafTints.length]);
}

function placeRock(rock: MeadowRockInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(rock.x, rock.y - 0.05 * rock.scale, rock.z);
  object.rotation.y = rock.yaw;
  object.scale.set(rock.scale, rock.scale * rock.squash, rock.scale);
  color.copy(rockLight).lerp(rockDark, ((index * 53) % 11) / 11);
}

function placeTuft(tuft: TuftInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(tuft.x, tuft.y - 0.03, tuft.z);
  object.rotation.y = tuft.yaw;
  object.scale.setScalar(tuft.scale);
  color.copy(tuftTints[index % tuftTints.length]);
}

function placeSmallPumpkin(pumpkin: SmallPumpkinInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(pumpkin.x, pumpkin.y - 0.01, pumpkin.z);
  object.rotation.y = pumpkin.yaw;
  object.scale.setScalar(pumpkin.scale);
  color.copy(pumpkinTints[pumpkin.tint % pumpkinTints.length]);
}

function placeGiantPumpkin(pumpkin: GiantPumpkinSpec, object: THREE.Object3D, color: THREE.Color) {
  // Sunk a little, so it sits in the grass instead of on it.
  object.position.set(pumpkin.x, pumpkin.y - 0.07 * pumpkin.radius, pumpkin.z);
  object.rotation.y = pumpkin.yaw;
  object.scale.setScalar(pumpkin.radius);
  color.copy(pumpkinTints[pumpkin.tint % pumpkinTints.length]);
}

function placeBale(bale: BaleInstance, object: THREE.Object3D) {
  object.position.set(bale.x, bale.y, bale.z);
  object.rotation.y = bale.yaw;
  object.scale.setScalar(bale.scale);
}

/**
 * Fallen leaves, pumpkins, hay bales, rocks and dry grass: the small things
 * that make the meadow feel like autumn.
 */
export function Decor() {
  const { decorDensity } = useQuality();
  const world = useSceneWorld();
  const scenery = getScenery();
  const geometries = useMemo(
    () => ({
      leaf: buildFallenLeaf(),
      floater: buildFloatingLeaf(),
      rock: buildRock(),
      tuft: buildTuft(),
      pumpkin: buildSmallPumpkin(),
      giant: buildGiantPumpkin(),
      bale: buildBale(),
    }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);

  // A leaf lies flat on the ground that is really drawn under it, tipped the way the ground slopes.
  const placeLeaf = useCallback(
    (leaf: LeafInstance, object: THREE.Object3D, color: THREE.Color) => {
      const reach = 0.3;
      const east = world.groundHeight(leaf.x + reach, leaf.z) - world.groundHeight(leaf.x - reach, leaf.z);
      const south = world.groundHeight(leaf.x, leaf.z + reach) - world.groundHeight(leaf.x, leaf.z - reach);
      slope.set(-east / (2 * reach), 1, -south / (2 * reach)).normalize();
      object.position.set(leaf.x, world.groundHeight(leaf.x, leaf.z) + 0.03, leaf.z);
      object.quaternion.setFromUnitVectors(straightUp, slope).multiply(spin.setFromAxisAngle(straightUp, leaf.yaw));
      object.scale.setScalar(leaf.scale * LEAF_SIZE);
      color.copy(leafTints[leaf.tint % leafTints.length]);
    },
    [world],
  );

  // Boulders are obstacles, so they are always drawn; pebbles thin out with quality.
  const { boulders, pebbles } = useMemo(
    () => ({
      boulders: scenery.rocks.filter((rock) => rock.solid),
      pebbles: scenery.rocks.filter((rock) => !rock.solid),
    }),
    [scenery],
  );

  return (
    <>
      <Instanced geometry={geometries.leaf} material={sceneryMaterial} items={scenery.leaves} place={placeLeaf} density={decorDensity} />
      <Instanced geometry={geometries.floater} material={sceneryMaterial} items={scenery.floaters} place={placeFloater} />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={boulders} place={placeRock} castShadow receiveShadow />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={pebbles} place={placeRock} density={decorDensity} />
      <Instanced geometry={geometries.tuft} material={sceneryMaterial} items={scenery.tufts} place={placeTuft} density={decorDensity} />
      <Instanced
        geometry={geometries.pumpkin}
        material={sceneryMaterial}
        items={scenery.pumpkins}
        place={placeSmallPumpkin}
        density={decorDensity}
        castShadow
      />
      {/* The giant pumpkins and the bales are obstacles too. */}
      <Instanced geometry={geometries.giant} material={sceneryMaterial} items={GIANT_PUMPKINS} place={placeGiantPumpkin} castShadow receiveShadow />
      <Instanced geometry={geometries.bale} material={sceneryMaterial} items={scenery.bales} place={placeBale} castShadow receiveShadow />
    </>
  );
}
