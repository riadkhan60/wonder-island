"use client";

import { useEffect, useMemo } from "react";
import { roadMaterial } from "../../lib/materials";
import { buildRoads } from "./roads";

/** The streets with their kerbs and white lines, the paved square, the yellow edges of the games' grounds and the digger's bay: flat paint on the grass, in one piece. */
export function Roadway() {
  const geometry = useMemo(() => buildRoads(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={roadMaterial} receiveShadow />;
}
