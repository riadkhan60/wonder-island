"use client";

import { useEffect, useMemo } from "react";
import { COATS_ORDER, coatsMaterial } from "../../lib/materials";
import { buildFootprints } from "./dinoPrints";

/** The footprints on the trails, all in one piece. */
export function TrailFootprints() {
  const geometry = useMemo(() => buildFootprints(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={coatsMaterial} renderOrder={COATS_ORDER} receiveShadow />;
}
