"use client";

import { useFrame } from "@react-three/fiber";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import { useEffect, useMemo, useRef } from "react";
import type * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import { BRIDGES, CUSHIONS, HAT_BOXES, STRIPED_TENTS, WINDMILL } from "@/game/world/airfield/layout";
import { HANGARS } from "@/game/world/airfield/sites";
import { propMaterial } from "../../lib/materials";
import { standsHere } from "../../lib/standing";
import type { Solid } from "../../lib/solids";
import { ArchedBridge } from "../../world/ArchedBridge";
import { Bouncer, StepCollider } from "../../world/Climbables";
import { SolidBodies } from "../../world/Colliders";
import { buildSails, SAILS } from "./buildings";
import { buildFootbridge, buildPier, KEEPS_IN_HERE } from "./decks";
import { hangarShell } from "./hangar";
import { hangarPlace, PLACES } from "./places";
import { buildFloors, buildSolids } from "./solids";
import { tentShell } from "./tents";
import { buildCushion } from "./wind";

/** The buildings, each a piece of its own, so that whatever is out of the picture is not drawn. */
function Places() {
  const places = useMemo(() => Object.entries(PLACES).map(([name, build]) => ({ name, geometry: build() })), []);
  useEffect(
    () => () => {
      for (const { geometry } of places) geometry.dispose();
    },
    [places],
  );
  return places.map(({ name, geometry }) => <mesh key={name} ref={standsHere} geometry={geometry} material={propMaterial} castShadow receiveShadow />);
}

/** How fast the windmill's sails go round, in radians a second: once in nineteen seconds. */
const TURNING = 0.33;

/** The sails of the old windmill, which never stop. */
function Sails() {
  const geometry = useMemo(() => buildSails(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const sails = useRef<THREE.Group>(null);
  useFrame(() => {
    if (sails.current) sails.current.rotation.z = -runtime.time * TURNING;
  });
  return (
    <group position={[WINDMILL.x, WINDMILL.y, WINDMILL.z]} rotation={[0, WINDMILL.yaw, 0]}>
      <group ref={sails} position={[0, SAILS.up, SAILS.out]}>
        <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      </group>
    </group>
  );
}

/** The roofs of the hangars, to walk under and to come down on. */
function HangarRoofs() {
  const { vertices, indices } = useMemo(() => hangarShell(), []);
  return HANGARS.map((hangar) => {
    const { x, y, z } = hangarPlace(hangar);
    return (
      <RigidBody key={hangar.id} type="fixed" colliders={false} position={[x, y, z]}>
        <TrimeshCollider args={[vertices, indices]} />
      </RigidBody>
    );
  });
}

/** The roofs of the three tents, to come down on. */
function TentRoofs() {
  const shells = useMemo(() => STRIPED_TENTS.map((tent) => ({ tent, ...tentShell(tent.id) })), []);
  return shells.map(({ tent, vertices, indices }) => (
    <RigidBody key={tent.id} type="fixed" colliders={false} position={[tent.x, tent.y, tent.z]} rotation={[0, tent.yaw, 0]}>
      <TrimeshCollider args={[vertices, indices]} />
    </RigidBody>
  ));
}

/**
 * The buildings of Skylark Airfield and what stops Milo at each: the two
 * hangars, the control tower, the terminal with its terrace and the hat boxes
 * to hop up, the windmill, the lighthouse, the tallest pine, Milo's own home,
 * the pier, the footbridge to the lighthouse, the three striped tents, the
 * spiral hedge, the Big Fan and the cushion to land on. On the evening of the
 * party other things stop him there than on every other day (`solids`).
 */
export function AirfieldProps({ solids = buildSolids }: { solids?: () => readonly Solid[] }) {
  return (
    <>
      <Places />
      <Sails />
      <HangarRoofs />
      <TentRoofs />
      <SolidBodies build={solids} />
      <SolidBodies build={buildFloors} />
      <Bouncer spec={CUSHIONS[0]} build={buildCushion} />
      {/* The hat boxes are drawn with the terminal beside them. */}
      {HAT_BOXES.map((step) => (
        <RigidBody key={step.id} type="fixed" colliders={false} position={[step.x, step.y, step.z]}>
          <StepCollider step={step} />
        </RigidBody>
      ))}
      {BRIDGES.map((bridge) => (
        <ArchedBridge key={bridge.id} bridge={bridge} build={bridge.id === "airfield-pier" ? buildPier : buildFootbridge} rail={KEEPS_IN_HERE} />
      ))}
    </>
  );
}
