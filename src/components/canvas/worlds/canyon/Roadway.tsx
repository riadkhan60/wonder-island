"use client";

import { useEffect, useMemo } from "react";
import { roadMaterial } from "../../lib/materials";
import { buildRoads } from "./roads";

/** The circuit, the pit lane and the paved grounds of the games: flat paint on the desert floor, in one piece. */
export function Roadway() {
  const geometry = useMemo(() => buildRoads(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={roadMaterial} receiveShadow />;
}
