"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  CORAL_KINDS,
  CORAL_SIZE,
  getScenery,
  type CoralInstance,
  type KelpInstance,
  type ReefRockInstance,
  type SeaGrassInstance,
  type ShellInstance,
} from "@/game/world/reef/scenery";
import { terrainHeight } from "@/game/world/reef/terrain";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { settle } from "../../lib/settle";
import { buildCoral, buildKelp, buildPebble, buildRock, buildSeaGrass, buildShell, buildStarfish } from "./models";
import { CORALS, ROCK, SHELLS } from "./palette";

const coralTints = CORALS.map((hex) => new THREE.Color(hex));
const shellTints = SHELLS.map((hex) => new THREE.Color(hex));
const rockLight = new THREE.Color(ROCK.light);
const rockDark = new THREE.Color(ROCK.dark);

function placeCoral(coral: CoralInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(coral.x, coral.y, coral.z);
  object.rotation.y = coral.yaw;
  object.scale.setScalar(coral.scale);
  color.copy(coralTints[coral.tint % coralTints.length]);
  settle(object, terrainHeight, CORAL_SIZE[coral.kind].base * coral.scale);
}

function placeKelp(kelp: KelpInstance, object: THREE.Object3D) {
  object.position.set(kelp.x, kelp.y, kelp.z);
  object.rotation.y = kelp.yaw;
  object.scale.setScalar(kelp.scale);
}

/** Every rock is a grey of its own, between the palest and the darkest reef rock. */
function placeRock(rock: ReefRockInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(rock.x, rock.y - 0.05 * rock.scale, rock.z);
  object.rotation.y = rock.yaw;
  object.scale.set(rock.scale, rock.scale * rock.squash, rock.scale);
  color.copy(rockLight).lerp(rockDark, ((index * 53) % 11) / 11);
}

function placeShell(shell: ShellInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(shell.x, shell.y, shell.z);
  object.rotation.y = shell.yaw;
  object.scale.setScalar(shell.scale);
  color.copy(shellTints[shell.tint % shellTints.length]);
}

function placeGrass(grass: SeaGrassInstance, object: THREE.Object3D) {
  object.position.set(grass.x, grass.y, grass.z);
  object.rotation.y = grass.yaw;
  object.scale.setScalar(grass.scale);
}

/**
 * What lies scattered over the reef: corals of four kinds in five colours,
 * the kelp of the forest, boulders and pebbles, seashells and starfish, and
 * tufts of sea grass. The jellyfish drifting high overhead are sea life.
 */
export function Decor() {
  const { decorDensity } = useQuality();
  const scenery = getScenery();
  const geometries = useMemo(
    () => ({
      branch: buildCoral("branch"),
      fan: buildCoral("fan"),
      tube: buildCoral("tube"),
      dome: buildCoral("dome"),
      kelp: buildKelp(),
      rock: buildRock(),
      pebble: buildPebble(),
      shell: buildShell(),
      starfish: buildStarfish(),
      grass: buildSeaGrass(),
    }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);

  // Corals, kelp and boulders are where the map says they are, so they are always drawn; what merely lies about thins out with quality.
  const sorted = useMemo(
    () => ({
      corals: CORAL_KINDS.map((kind) => ({ kind, items: scenery.corals.filter((coral) => coral.kind === kind) })),
      sisters: CORAL_KINDS.map((kind) => ({ kind, items: scenery.sisters.filter((coral) => coral.kind === kind) })),
      boulders: scenery.rocks.filter((rock) => rock.solid),
      pebbles: scenery.rocks.filter((rock) => !rock.solid),
      shells: scenery.shells.filter((shell) => shell.kind === "shell"),
      starfish: scenery.shells.filter((shell) => shell.kind === "starfish"),
    }),
    [scenery],
  );

  return (
    <>
      {sorted.corals.map(({ kind, items }) => (
        <Instanced key={kind} geometry={geometries[kind]} material={sceneryMaterial} items={items} place={placeCoral} castShadow receiveShadow />
      ))}
      {/* The small ones throw no shadow: they are many, and the coloured sand under them holds them to the ground. */}
      {sorted.sisters.map(({ kind, items }) => (
        <Instanced key={kind} geometry={geometries[kind]} material={sceneryMaterial} items={items} place={placeCoral} receiveShadow />
      ))}
      <Instanced geometry={geometries.kelp} material={sceneryMaterial} items={scenery.kelp} place={placeKelp} castShadow />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={sorted.boulders} place={placeRock} castShadow receiveShadow />
      <Instanced geometry={geometries.pebble} material={sceneryMaterial} items={sorted.pebbles} place={placeRock} density={decorDensity} />
      <Instanced geometry={geometries.shell} material={sceneryMaterial} items={sorted.shells} place={placeShell} density={decorDensity} />
      <Instanced geometry={geometries.starfish} material={sceneryMaterial} items={sorted.starfish} place={placeShell} density={decorDensity} />
      <Instanced geometry={geometries.grass} material={sceneryMaterial} items={scenery.grass} place={placeGrass} density={decorDensity} />
    </>
  );
}
