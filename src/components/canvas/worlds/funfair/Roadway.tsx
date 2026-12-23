"use client";

import { useEffect, useMemo } from "react";
import { roadMaterial } from "../../lib/materials";
import { buildLining } from "./lining";

/** The lining of the marble run and the paths: flat paint on the grass, in one piece. */
export function Roadway() {
  const geometry = useMemo(() => buildLining(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={roadMaterial} receiveShadow />;
}
