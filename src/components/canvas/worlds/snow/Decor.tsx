"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { WORLD } from "@/game/world/snow/config";
import {
  getScenery,
  type CrystalInstance,
  type FloeInstance,
  type MoundInstance,
  type SnowRockInstance,
} from "@/game/world/snow/scenery";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { buildCrystals, buildFloe, buildMound, buildRock } from "./models";
import { CRYSTAL, ROCK } from "./palette";

const crystalTints = CRYSTAL.map((hex) => new THREE.Color(hex));
const rockLight = new THREE.Color(ROCK.light);
const rockDark = new THREE.Color(ROCK.dark);

function placeCrystal(crystal: CrystalInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(crystal.x, crystal.y - 0.02, crystal.z);
  object.rotation.y = crystal.yaw;
  object.scale.setScalar(crystal.scale);
  color.copy(crystalTints[crystal.tint % crystalTints.length]);
}

function placeRock(rock: SnowRockInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(rock.x, rock.y - 0.05 * rock.scale, rock.z);
  object.rotation.y = rock.yaw;
  object.scale.set(rock.scale, rock.scale * rock.squash, rock.scale);
  color.copy(rockLight).lerp(rockDark, ((index * 53) % 11) / 11);
}

/** Drifts are low enough for a bunny to plough straight through. */
const MOUND_HEIGHT = 0.5;

function placeMound(mound: MoundInstance, object: THREE.Object3D) {
  object.position.set(mound.x, mound.y - 0.04, mound.z);
  object.rotation.y = mound.yaw;
  object.scale.set(mound.scale, mound.scale * mound.squash * MOUND_HEIGHT, mound.scale * 0.8);
}

function placeFloe(floe: FloeInstance, object: THREE.Object3D) {
  object.position.set(floe.x, WORLD.seaLevel + 0.02, floe.z);
  object.rotation.y = floe.yaw;
  object.scale.set(floe.scale, 1, floe.scale * 0.78);
}

/** Ice crystals, snowy rocks, drifts and ice floes: the small things that make the snowfields sparkle. */
export function Decor() {
  const { decorDensity } = useQuality();
  const scenery = getScenery();
  const geometries = useMemo(
    () => ({ crystals: buildCrystals(), rock: buildRock(), mound: buildMound(), floe: buildFloe() }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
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
      <Instanced
        geometry={geometries.crystals}
        material={sceneryMaterial}
        items={scenery.crystals}
        place={placeCrystal}
        density={decorDensity}
      />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={boulders} place={placeRock} castShadow receiveShadow />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={pebbles} place={placeRock} density={decorDensity} />
      <Instanced geometry={geometries.mound} material={sceneryMaterial} items={scenery.mounds} place={placeMound} receiveShadow />
      <Instanced geometry={geometries.floe} material={sceneryMaterial} items={scenery.floes} place={placeFloe} />
    </>
  );
}
