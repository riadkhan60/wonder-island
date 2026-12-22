"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { getScenery, type PalmInstance, type PalmKind } from "@/game/world/beach/scenery";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { buildBentPalm, buildFanPalm, buildTallPalm } from "./models";
import { FRONDS } from "./palette";

const frondTints = FRONDS.map((hex) => new THREE.Color(hex));

function placePalm(palm: PalmInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(palm.x, palm.y - 0.1, palm.z);
  object.rotation.y = palm.yaw;
  // A little variety in how tall each palm has grown.
  const stretch = 0.94 + (((index * 37) % 17) / 17) * 0.16;
  object.scale.set(palm.scale, palm.scale * stretch, palm.scale);
  color.copy(frondTints[palm.tint % frondTints.length]);
}

const KINDS: readonly PalmKind[] = ["tall", "bent", "fan"];

/** The palms of the bay: three kinds, each drawn in a single call. */
export function Trees() {
  const geometries = useMemo<Record<PalmKind, THREE.BufferGeometry>>(
    () => ({ tall: buildTallPalm(), bent: buildBentPalm(), fan: buildFanPalm() }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  const byKind = useMemo(() => {
    const { palms } = getScenery();
    return {
      tall: palms.filter((palm) => palm.kind === "tall"),
      bent: palms.filter((palm) => palm.kind === "bent"),
      fan: palms.filter((palm) => palm.kind === "fan"),
    } satisfies Record<PalmKind, PalmInstance[]>;
  }, []);

  return (
    <>
      {KINDS.map((kind) => (
        <Instanced
          key={kind}
          geometry={geometries[kind]}
          material={sceneryMaterial}
          items={byKind[kind]}
          place={placePalm}
          castShadow
          receiveShadow
        />
      ))}
    </>
  );
}
