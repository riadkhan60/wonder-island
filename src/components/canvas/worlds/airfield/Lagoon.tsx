"use client";

import { useFrame } from "@react-three/fiber";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import { useEffect, useMemo, useRef } from "react";
import type * as THREE from "three";
import { inBackground, workFor } from "../../lib/background";
import { DETAIL_TOLERANCE, sightScale } from "../../lib/detail";
import { Instanced } from "../../lib/Instanced";
import { propMaterial, sceneryMaterial, solidMaterial } from "../../lib/materials";
import { simplifierReady } from "../../lib/simplify";
import { useQuality } from "../../lib/useQuality";
import { SolidBodies } from "../../world/Colliders";
import { airfieldView } from "./airfieldView";
import { AnimalBatch } from "./gardenMap";
import { hedgeSolids } from "./hedges";
import { border, buildClump, buildLands, landsSolid, placeClump } from "./worldGarden";

/** How long a turn at making their simpler shapes goes on for, in milliseconds. */
const TURN = 5;

/** The animals clipped out of hedges, each of which lies down on its plate while World Post asks for it, and is drawn simpler from further off. */
function Animals() {
  const { tier } = useQuality();
  const holder = useRef<THREE.Group>(null);
  const batch = useRef<AnimalBatch | null>(null);
  // A batch that has been put away cannot be used again, so each time this is shown it is made anew.
  useEffect(() => {
    const made = new AnimalBatch(propMaterial);
    batch.current = made;
    holder.current?.add(made.mesh);
    let left = false;
    let stop = () => {};
    // Where the browser cannot make shapes simpler they stay as they are.
    void simplifierReady().then((simpler) => {
      if (left || !simpler) return;
      const work = made.farSteps();
      stop = inBackground(() => workFor(work, TURN));
    });
    return () => {
      left = true;
      stop();
      batch.current = null;
      made.mesh.removeFromParent();
      made.dispose();
    };
  }, []);
  useFrame(({ camera, gl }) => {
    batch.current?.lay(airfieldView.lying);
    batch.current?.see(camera.position, { scale: sightScale(gl.domElement.height, (camera as THREE.PerspectiveCamera).fov), tolerance: DETAIL_TOLERANCE[tier] });
  });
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
      <Instanced geometry={clump} material={sceneryMaterial} items={border()} place={placeClump} />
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
