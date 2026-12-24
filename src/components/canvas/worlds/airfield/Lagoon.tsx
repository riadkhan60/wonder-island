"use client";

import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import { Instanced } from "../../lib/Instanced";
import { propMaterial, sceneryMaterial, solidMaterial } from "../../lib/materials";
import { SolidBodies } from "../../world/Colliders";
import { buildHedges, hedgeSolids } from "./hedges";
import { BORDER, buildClump, buildLands, landsSolid, type FlowerSpot } from "./worldGarden";

function placeClump(spot: FlowerSpot, object: THREE.Object3D, colour: THREE.Color) {
  object.position.set(spot.x, spot.y, spot.z);
  object.rotation.y = spot.yaw;
  object.scale.setScalar(spot.scale);
  colour.set(spot.colour);
}

/** The World Garden to look at: the lawns of the seven continents in the lagoon, the flowers along their coasts, and an animal clipped out of a hedge on each. */
export function WorldGarden() {
  const [lands, clump, hedges] = useMemo(() => [buildLands(), buildClump(), buildHedges()], []);
  useEffect(
    () => () => {
      for (const geometry of [lands, clump, hedges]) geometry.dispose();
    },
    [lands, clump, hedges],
  );
  return (
    <>
      <mesh geometry={lands} material={solidMaterial} receiveShadow />
      <Instanced geometry={clump} material={sceneryMaterial} items={BORDER} place={placeClump} />
      <mesh geometry={hedges} material={propMaterial} castShadow receiveShadow />
    </>
  );
}

/** The World Garden to walk on: level lawns a small step up from the bed of the lagoon, and hedges to walk round. */
export function WorldGardenGround() {
  const { vertices, indices } = useMemo(() => landsSolid(), []);
  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        <TrimeshCollider args={[vertices, indices]} friction={1} />
      </RigidBody>
      <SolidBodies build={hedgeSolids} />
    </>
  );
}
