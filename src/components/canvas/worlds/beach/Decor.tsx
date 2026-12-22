"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { WORLD } from "@/game/world/beach/config";
import {
  getScenery,
  SHELL_KINDS,
  type BeachRockInstance,
  type BoatInstance,
  type ShellInstance,
  type ShellKind,
  type TuftInstance,
} from "@/game/world/beach/scenery";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { sandShellGeometry } from "../../lib/shells";
import { useQuality } from "../../lib/useQuality";
import { buildRock, buildSailboat, buildTuft } from "./models";
import { ROCK, SAILS, TUFTS } from "./palette";

/** A shell on the sand is about as big as Milo's paw. */
const SHELL_SIZE = 0.42;

const rockLight = new THREE.Color(ROCK.light);
const rockDark = new THREE.Color(ROCK.dark);
const tuftTints = TUFTS.map((hex) => new THREE.Color(hex));
const sailTints = SAILS.map((hex) => new THREE.Color(hex));

function placeShell(shell: ShellInstance, object: THREE.Object3D) {
  object.position.set(shell.x, shell.y - 0.015, shell.z);
  object.rotation.y = shell.yaw;
  object.scale.setScalar(shell.scale * SHELL_SIZE);
}

function placeRock(rock: BeachRockInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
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

function placeBoat(boat: BoatInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(boat.x, WORLD.seaLevel - 0.02, boat.z);
  object.rotation.y = boat.yaw;
  object.scale.setScalar(boat.scale);
  color.copy(sailTints[boat.tint % sailTints.length]);
}

/** Shells, rocks, dune grass and the sailing boats out at sea: the small things that make the bay feel alive. */
export function Decor() {
  const { decorDensity } = useQuality();
  const scenery = getScenery();
  const geometries = useMemo(() => ({ rock: buildRock(), tuft: buildTuft(), boat: buildSailboat() }), []);
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);

  const shells = useMemo(() => {
    const byKind = {} as Record<ShellKind, ShellInstance[]>;
    for (const kind of SHELL_KINDS) byKind[kind] = scenery.shells.filter((shell) => shell.kind === kind);
    return byKind;
  }, [scenery]);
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
      {SHELL_KINDS.map((kind) => (
        // The shell models are shared, so they are not ours to throw away.
        <Instanced
          key={kind}
          geometry={sandShellGeometry(kind)}
          material={sceneryMaterial}
          items={shells[kind]}
          place={placeShell}
          density={decorDensity}
        />
      ))}
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={boulders} place={placeRock} castShadow receiveShadow />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={pebbles} place={placeRock} density={decorDensity} />
      <Instanced geometry={geometries.tuft} material={sceneryMaterial} items={scenery.tufts} place={placeTuft} density={decorDensity} />
      <Instanced geometry={geometries.boat} material={sceneryMaterial} items={scenery.boats} place={placeBoat} />
    </>
  );
}
