"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { getScenery, type SnowTreeInstance, type SnowTreeKind } from "@/game/world/snow/scenery";
import { at, ball, cone, cylinder, merge, paintGradient } from "../../lib/geometry";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { WOOD } from "../../lib/palette";
import { FROST, PINE } from "./palette";

const SWAY = 0.03;

function trunk(height: number, top: number, bottom: number): THREE.BufferGeometry {
  return paintGradient(at(cylinder(top, bottom, height, 7, true), { p: [0, height / 2 - 0.2, 0] }), WOOD.trunkDark, WOOD.trunk);
}

/**
 * One tier of a pine: a green skirt of needles with a thick cap of snow on
 * top. `y` is the height of the tier's middle.
 */
function tier(radius: number, height: number, y: number, needle: string, needleDark: string): THREE.BufferGeometry[] {
  const capHeight = height * 0.7;
  return [
    paintGradient(at(cone(radius, height, 9), { p: [0, y, 0] }), needleDark, needle, 0, SWAY),
    // The cap shares the tier's tip and sits a finger's width outside it.
    paintGradient(
      at(cone(radius * 0.78, capHeight, 9), { p: [0, y + (height - capHeight) / 2 + 0.035, 0] }),
      PINE.snowShade,
      PINE.snow,
      0,
      SWAY,
    ),
  ];
}

/** A short, plump pine with snow on every branch. */
function buildPine(): THREE.BufferGeometry {
  return merge([
    trunk(1.0, 0.18, 0.28),
    ...tier(1.15, 1.5, 1.35, PINE.needle, PINE.needleDark),
    ...tier(0.9, 1.3, 2.2, PINE.needle, PINE.needleDark),
    ...tier(0.62, 1.1, 2.95, PINE.needle, PINE.needleDark),
  ]);
}

/** A tall, slim fir in a deeper green. */
function buildTallPine(): THREE.BufferGeometry {
  return merge([
    trunk(1.5, 0.16, 0.26),
    ...tier(0.95, 1.5, 1.9, PINE.tall, PINE.tallDark),
    ...tier(0.8, 1.35, 2.75, PINE.tall, PINE.tallDark),
    ...tier(0.62, 1.2, 3.5, PINE.tall, PINE.tallDark),
    ...tier(0.42, 1.0, 4.2, PINE.tall, PINE.tallDark),
  ]);
}

/**
 * A round tree in a coat of frost. The crown is painted in greys and takes its
 * pastel colour from the instance tint; the snow on top stays white.
 */
function buildFrostTree(): THREE.BufferGeometry {
  const frost = (geometry: THREE.BufferGeometry) => paintGradient(geometry, "#b9b9b9", "#ffffff", 1, SWAY);
  const snowCap = (geometry: THREE.BufferGeometry) => paintGradient(geometry, PINE.snowShade, PINE.snow, 0, SWAY);
  return merge([
    trunk(2.1, 0.16, 0.28),
    frost(at(ball(1.22, 2), { p: [0, 2.75, 0], s: [1, 0.94, 1] })),
    frost(at(ball(0.7, 1), { p: [0.9, 2.2, 0.3] })),
    frost(at(ball(0.62, 1), { p: [-0.78, 2.3, -0.5] })),
    snowCap(at(ball(0.95, 1), { p: [0, 3.36, 0], s: [1, 0.5, 1] })),
    snowCap(at(ball(0.42, 1), { p: [0.94, 2.72, 0.32], s: [1, 0.5, 1] })),
    snowCap(at(ball(0.38, 1), { p: [-0.8, 2.76, -0.52], s: [1, 0.5, 1] })),
  ]);
}

const frostTints = FROST.map((hex) => new THREE.Color(hex));

function placeTree(tree: SnowTreeInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(tree.x, tree.y - 0.1, tree.z);
  object.rotation.y = tree.yaw;
  // A little variety in how tall and how plump each tree is.
  const stretch = 0.92 + (((index * 37) % 17) / 17) * 0.2;
  object.scale.set(tree.scale, tree.scale * stretch, tree.scale);
  color.copy(frostTints[tree.tint % frostTints.length]);
}

const KINDS: readonly SnowTreeKind[] = ["pine", "tall", "frost"];

/** The snowy woods: three kinds of tree, each drawn in a single call. */
export function Trees() {
  const geometries = useMemo<Record<SnowTreeKind, THREE.BufferGeometry>>(
    () => ({ pine: buildPine(), tall: buildTallPine(), frost: buildFrostTree() }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  const byKind = useMemo(() => {
    const { trees } = getScenery();
    return {
      pine: trees.filter((t) => t.kind === "pine"),
      tall: trees.filter((t) => t.kind === "tall"),
      frost: trees.filter((t) => t.kind === "frost"),
    } satisfies Record<SnowTreeKind, SnowTreeInstance[]>;
  }, []);

  return (
    <>
      {KINDS.map((kind) => (
        <Instanced
          key={kind}
          geometry={geometries[kind]}
          material={sceneryMaterial}
          items={byKind[kind]}
          place={placeTree}
          castShadow
          receiveShadow
        />
      ))}
    </>
  );
}
