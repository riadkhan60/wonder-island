"use client";

import { useFrame } from "@react-three/fiber";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import { useEffect, useMemo, useRef } from "react";
import type * as THREE from "three";
import { Instanced } from "../../lib/Instanced";
import { propMaterial, sceneryMaterial, solidMaterial } from "../../lib/materials";
import { SolidBodies } from "../../world/Colliders";
import { airfieldView } from "./airfieldView";
import { AnimalBatch } from "./gardenMap";
import { hedgeSolids } from "./hedges";
import { BORDER, buildClump, buildLands, landsSolid, placeClump } from "./worldGarden";

/** The animals clipped out of hedges, each of which lies down on its plate while World Post asks for it. */
function Animals() {
  const holder = useRef<THREE.Group>(null);
  const batch = useRef<AnimalBatch | null>(null);
  // A batch that has been put away cannot be used again, so each time this is shown it is made anew.
  useEffect(() => {
    const made = new AnimalBatch(propMaterial);
    batch.current = made;
    holder.current?.add(made.mesh);
    return () => {
      batch.current = null;
      made.mesh.removeFromParent();
      made.dispose();
    };
  }, []);
  useFrame(() => batch.current?.lay(airfieldView.lying));
  return <group name="the animals of the garden" ref={holder} />;
}

/** The World Garden to look at: the lawns of the seven continents in the lagoon, the flowers along their coasts, and an animal clipped out of a hedge on each. */
export function WorldGarden() {
  const [lands, clump] = useMemo(() => [buildLands(), buildClump()], []);
  useEffect(
    () => () => {
      for (const geometry of [lands, clump]) geometry.dispose();
    },
    [lands, clump],
  );
  return (
    <>
      <mesh geometry={lands} material={solidMaterial} receiveShadow />
      <Instanced geometry={clump} material={sceneryMaterial} items={BORDER} place={placeClump} />
      <Animals />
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
