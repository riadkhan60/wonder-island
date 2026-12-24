"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { merge } from "../../lib/geometry";
import { COATS_ORDER, coatsMaterial } from "../../lib/materials";
import { buildPaving } from "./paving";
import { buildBeds } from "./worldGarden";

/** Everything that is painted flat on the ground, in one piece. */
function buildPaint(): THREE.BufferGeometry {
  const paving = buildPaving();
  paving.setAttribute("traits", new THREE.BufferAttribute(new Float32Array(paving.attributes.position.count * 2), 2));
  return merge([paving, buildBeds()]).deleteAttribute("traits");
}

/** The runway, the apron, the mown lawns, the paths and the beds in the lawns of the World Garden. */
export function GroundPaint() {
  const geometry = useMemo(() => buildPaint(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={coatsMaterial} renderOrder={COATS_ORDER} receiveShadow />;
}
