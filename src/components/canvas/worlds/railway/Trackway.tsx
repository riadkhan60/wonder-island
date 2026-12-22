"use client";

import { useEffect, useMemo } from "react";
import { roadMaterial } from "../../lib/materials";
import { buildRailway } from "./rails";

/** Every track with its ballast, sleepers and rails, the sidings of the goods yard, the boards of the level crossing, the turntable's pit and the buffers, in one piece. */
export function Trackway() {
  const geometry = useMemo(() => buildRailway(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={roadMaterial} receiveShadow />;
}
