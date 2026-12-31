"use client";

import { RigidBody } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import { COILS, FOOTBRIDGE, REELS, ROOF_BRIDGES, TOWER_BALCONY } from "@/game/world/city/layout";
import { propMaterial } from "../../lib/materials";
import { CHEAP_SHADOW } from "../../lib/shadows";
import { standsHere } from "../../lib/standing";
import { ArchedBridge } from "../../world/ArchedBridge";
import { Bouncer, Step, StepCollider } from "../../world/Climbables";
import { SolidBodies } from "../../world/Colliders";
import { buildDistrict, DISTRICTS, type District } from "./districts";
import { buildSolids } from "./solids";
import { buildCityBridge, buildCoil, buildReel } from "./street";

/** Everything that stands in one part of the city, in one piece. */
function Part({ district }: { district: District }) {
  const geometry = useMemo<THREE.BufferGeometry>(() => buildDistrict(district), [district]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh ref={standsHere} geometry={geometry} material={propMaterial} castShadow receiveShadow {...CHEAP_SHADOW} />;
}

/**
 * Everything that stands once in Cogwheel City, part by part, with what stops
 * Milo at each; the little bridges over the canal and from roof to roof; the
 * reels of wire to hop up, the tower's balcony, and the coil to bounce on.
 */
export function CityProps() {
  return (
    <>
      {DISTRICTS.map((district) => (
        <Part key={district} district={district} />
      ))}
      <SolidBodies build={buildSolids} />
      {[FOOTBRIDGE, ...ROOF_BRIDGES].map((bridge) => (
        <ArchedBridge key={bridge.id} bridge={bridge} build={buildCityBridge} />
      ))}
      {REELS.map((step) => (
        <Step key={step.id} step={step} build={buildReel} />
      ))}
      {/* The wide drum of the tower, with the balcony on top of it. The tower itself is drawn with its part of the city. */}
      <RigidBody type="fixed" colliders={false} position={[TOWER_BALCONY.x, TOWER_BALCONY.y, TOWER_BALCONY.z]}>
        <StepCollider step={TOWER_BALCONY} />
      </RigidBody>
      {COILS.map((spec) => (
        <Bouncer key={spec.id} spec={spec} build={buildCoil} />
      ))}
    </>
  );
}
