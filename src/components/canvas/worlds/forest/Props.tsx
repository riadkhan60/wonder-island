"use client";

import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { BOUNCE_MUSHROOMS, HOME, STUMPS } from "@/game/world/forest/layout";
import type { BouncerSpec, StepSpec } from "@/game/world/types";
import { at, ball, box, capsule, cone, cylinder, dome, merge, paintGradient, part, softBox, torus } from "../../lib/geometry";
import { propMaterial } from "../../lib/materials";
import { MILO, WOOD } from "../../lib/palette";
import { Bouncer, Step } from "../../world/Climbables";
import { HOUSE } from "./palette";

// ---------------------------------------------------------------------------
// Tree stumps: three steps up to a star
// ---------------------------------------------------------------------------

function buildStump(stump: StepSpec): THREE.BufferGeometry {
  const { radius, height } = stump;
  const ring = (inner: number, outer: number) => {
    const geometry = new THREE.RingGeometry(inner, outer, 14).deleteAttribute("uv");
    geometry.rotateX(-Math.PI / 2);
    return part(geometry, "#dcb886", { p: [0, height + 0.012, 0] });
  };
  const root = (angle: number) =>
    part(ball(0.3, 1), WOOD.trunkDark, {
      p: [Math.cos(angle) * radius * 0.95, 0.08, Math.sin(angle) * radius * 0.95],
      s: [1.2, 0.8, 1.2],
    });
  return merge([
    paintGradient(at(cylinder(radius * 0.96, radius * 1.06, height + 0.4, 14, true), { p: [0, height / 2 - 0.2, 0] }), WOOD.trunkDark, WOOD.trunk),
    part(cylinder(radius * 0.96, radius * 0.96, 0.02, 14), "#f4dcae", { p: [0, height - 0.008, 0] }),
    ring(radius * 0.25, radius * 0.33),
    ring(radius * 0.55, radius * 0.63),
    root(0.4),
    root(2.5),
    root(4.4),
  ]);
}

// ---------------------------------------------------------------------------
// Bouncy mushrooms
// ---------------------------------------------------------------------------

function buildBounceMushroom(spec: BouncerSpec): THREE.BufferGeometry {
  const { capRadius, capHeight } = spec;
  const capThickness = capRadius * 0.56;
  const base = capHeight - capThickness;
  const spot = (angle: number, ring: number, size: number) => {
    // Sit the spot on the surface of the squashed dome.
    const x = Math.cos(angle) * capRadius * ring;
    const z = Math.sin(angle) * capRadius * ring;
    const y = base + Math.sqrt(Math.max(0, 1 - ring * ring)) * capThickness;
    return part(ball(size, 1), "#ffffff", { p: [x, y - 0.02, z], s: [1, 0.35, 1] });
  };
  return merge([
    paintGradient(at(cylinder(0.3, 0.44, base + 0.3, 10, true), { p: [0, (base + 0.3) / 2 - 0.15, 0] }), "#f6e3c8", "#fff8ea"),
    part(cylinder(capRadius * 0.9, capRadius * 0.55, 0.14, 14), "#fff1dc", { p: [0, base - 0.02, 0] }),
    paintGradient(at(dome(capRadius, 16, 5), { p: [0, base, 0], s: [1, capThickness / capRadius, 1] }), "#ff6f93", "#ff9db5"),
    spot(0, 0, 0.3),
    spot(0.6, 0.55, 0.22),
    spot(2.7, 0.6, 0.24),
    spot(4.6, 0.58, 0.2),
    spot(1.7, 0.82, 0.15),
    spot(3.7, 0.84, 0.16),
    spot(5.6, 0.83, 0.15),
  ]);
}

// ---------------------------------------------------------------------------
// Milo's house
// ---------------------------------------------------------------------------

function buildHouse(): THREE.BufferGeometry {
  const facing = (angle: number, radius: number, y: number) => ({
    p: [Math.sin(angle) * radius, y, Math.cos(angle) * radius] as [number, number, number],
    r: [0, angle, 0] as [number, number, number],
  });
  const roundWindow = (angle: number) => {
    const spot = facing(angle, 2.02, 1.2);
    return [
      part(at(cylinder(0.34, 0.34, 0.1, 14), { r: [Math.PI / 2, 0, 0] }), HOUSE.window, spot),
      part(torus(0.36, 0.06, 14, 5), HOUSE.frame, { p: [spot.p[0] * 1.02, spot.p[1], spot.p[2] * 1.02], r: spot.r }),
    ];
  };
  const ear = (x: number, lean: number) => [
    part(capsule(0.2, 1.0, 8, 3), MILO.fur, { p: [x, 4.55, 0], r: [0, 0, lean] }),
    part(capsule(0.1, 0.75, 6, 2), MILO.pink, { p: [x, 4.55, 0.13], r: [0, 0, lean] }),
  ];
  const carrot = (x: number, z: number) => [
    part(cone(0.13, 0.3, 6), "#ff9a4d", { p: [x, 0.06, z], r: [Math.PI, 0, 0] }),
    part(cone(0.06, 0.34, 4), "#62bf73", { p: [x - 0.04, 0.36, z], r: [0, 0, 0.3] }),
    part(cone(0.06, 0.34, 4), "#62bf73", { p: [x + 0.05, 0.36, z + 0.02], r: [0, 0, -0.35] }),
  ];
  return merge([
    // Round wall and a floppy-eared roof.
    paintGradient(at(cylinder(2.0, 2.12, 2.4, 20, true), { p: [0, 0.9, 0] }), "#f3e2c4", HOUSE.wall),
    paintGradient(at(cone(2.75, 2.3, 20), { p: [0, 3.2, 0] }), HOUSE.roofDark, HOUSE.roof),
    part(torus(2.55, 0.16, 20, 5), HOUSE.frame, { p: [0, 2.12, 0], r: [Math.PI / 2, 0, 0] }),
    ...ear(-0.42, 0.22),
    ...ear(0.42, -0.22),
    // Door with a round top, facing the garden path.
    part(box(0.95, 1.0, 0.16), HOUSE.door, { p: [0, 0.5, 2.04] }),
    part(at(cylinder(0.475, 0.475, 0.16, 14), { r: [Math.PI / 2, 0, 0] }), HOUSE.door, { p: [0, 1.0, 2.04] }),
    part(torus(0.5, 0.07, 14, 5, Math.PI), HOUSE.frame, { p: [0, 1.0, 2.1] }),
    part(ball(0.07, 1), MILO.star, { p: [0.28, 0.62, 2.15] }),
    part(softBox(1.3, 0.14, 0.6, 0.05, 1), "#e9c9a6", { p: [0, 0.04, 2.3] }),
    ...roundWindow(0.95),
    ...roundWindow(-0.95),
    // Chimney.
    part(softBox(0.46, 1.1, 0.46, 0.06, 1), HOUSE.chimney, { p: [1.15, 3.2, -0.75] }),
    part(softBox(0.58, 0.16, 0.58, 0.05, 1), HOUSE.frame, { p: [1.15, 3.78, -0.75] }),
    // A tiny carrot patch by the door.
    part(softBox(1.5, 0.12, 0.9, 0.05, 1), "#b98863", { p: [2.6, 0.03, 1.5], r: [0, -0.5, 0] }),
    ...carrot(2.25, 1.3),
    ...carrot(2.65, 1.52),
    ...carrot(3.02, 1.75),
  ]);
}

function House() {
  const geometry = useMemo(() => buildHouse(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <RigidBody type="fixed" colliders={false} position={[HOME.x, HOME.y, HOME.z]} rotation={[0, HOME.yaw, 0]}>
      <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      <CylinderCollider args={[2.2, HOME.radius]} position={[0, 2.0, 0]} />
    </RigidBody>
  );
}

/** Everything hand-placed and solid that only Rainbow Forest has: stumps, bouncy mushrooms and Milo's house. */
export function ForestProps() {
  return (
    <>
      {STUMPS.map((stump) => (
        <Step key={stump.id} step={stump} build={buildStump} />
      ))}
      {BOUNCE_MUSHROOMS.map((spec) => (
        <Bouncer key={spec.id} spec={spec} build={buildBounceMushroom} />
      ))}
      <House />
    </>
  );
}
