"use client";

import { useEffect, useMemo } from "react";
import { COATS_ORDER, coatsMaterial } from "../../lib/materials";
import { buildPaving } from "./paving";

/** The runway, the apron, the mown lawns and the paths: flat paint on the grass, in one piece. */
export function GroundPaint() {
  const geometry = useMemo(() => buildPaving(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={coatsMaterial} renderOrder={COATS_ORDER} receiveShadow />;
}
