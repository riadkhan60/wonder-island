"use client";

import { useEffect } from "react";
import { useSceneWorld, useWorldLook } from "../lib/sceneWorld";
import { keepIsland } from "./mirrored/keep";

/** Has the island drawn into the picture its water reads, while there is water that shows it. Draws nothing by itself. */
export function MirrorKeeper() {
  const world = useSceneWorld();
  const look = useWorldLook();
  useEffect(() => keepIsland(world, look), [world, look]);
  return null;
}
