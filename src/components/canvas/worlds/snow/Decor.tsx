"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { createRng } from "@/game/core/rng";
import { WORLD } from "@/game/world/snow/config";
import {
  getScenery,
  type CrystalInstance,
  type FloeInstance,
  type MoundInstance,
  type SnowRockInstance,
} from "@/game/world/snow/scenery";
import { at, ball, cone, cylinder, dome, faceted, merge, paintGradient } from "../../lib/geometry";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { CRYSTAL, ICE, PINE, ROCK } from "./palette";

/** A cluster of pointed ice crystals. Painted in greys; the instance tint gives the colour. */
function buildCrystals(): THREE.BufferGeometry {
  const shard = (radius: number, height: number, x: number, z: number, leanX: number, leanZ: number) => {
    const geometry = cone(radius, height, 5);
    at(geometry, { p: [0, height / 2 - 0.04, 0] });
    at(geometry, { p: [x, 0, z], r: [leanX, 0, leanZ] });
    return paintGradient(faceted(geometry), "#a8a8a8", "#ffffff", 1);
  };
  return merge([
    shard(0.11, 0.62, 0, 0, 0, 0),
    shard(0.085, 0.42, 0.14, 0.04, 0.12, -0.42),
    shard(0.075, 0.36, -0.12, 0.07, 0.2, 0.46),
    shard(0.06, 0.26, 0.02, -0.13, -0.5, 0.05),
  ]);
}

/** A bumpy rock with a pillow of snow on top. The stone takes the instance tint; the snow stays white. */
function buildRock(): THREE.BufferGeometry {
  const stone = ball(1, 1);
  const rng = createRng(WORLD.seed + 808);
  const positions = stone.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const bump = 0.84 + rng() * 0.3;
    positions.setXYZ(i, positions.getX(i) * bump, positions.getY(i) * bump, positions.getZ(i) * bump);
  }
  return merge([
    paintGradient(faceted(stone), "#a9a9a9", "#ffffff", 1),
    paintGradient(at(ball(0.78, 1), { p: [0, 0.74, 0], s: [1, 0.55, 1] }), PINE.snowShade, PINE.snow),
  ]);
}

/** A soft drift of snow. */
function buildMound(): THREE.BufferGeometry {
  return merge([paintGradient(dome(1, 12, 4), "#d3e2f6", "#ffffff")]);
}

/** A slab of ice adrift on the sea. It rocks a little with the waves. */
function buildFloe(): THREE.BufferGeometry {
  return merge([paintGradient(at(cylinder(0.94, 1, 0.26, 7), { p: [0, 0, 0] }), ICE.floeEdge, ICE.floe, 0, 0.05)]);
}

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
