"use client";

import { useEffect, useMemo } from "react";
import { roadMaterial } from "../../lib/materials";
import { buildRoads } from "./roads";

/** The setts of the road round the bay and the lanes off it: flat paint on the ground, in one piece. */
export function Roadway() {
  const geometry = useMemo(() => buildRoads(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={roadMaterial} receiveShadow />;
}
