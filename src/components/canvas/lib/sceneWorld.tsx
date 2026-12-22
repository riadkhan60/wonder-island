"use client";

import { createContext, useContext } from "react";
import type { World } from "@/game/world/types";
import type { WorldLook } from "../worlds/types";

interface SceneWorld {
  world: World;
  look: WorldLook;
}

const SceneWorldContext = createContext<SceneWorld | null>(null);

/**
 * Hands the world being drawn, and its colours, to everything inside the 3D
 * scene. The scene is built afresh for each world, so a component keeps the
 * same world for as long as it lives.
 */
export const SceneWorldProvider = SceneWorldContext.Provider;

function useScene(): SceneWorld {
  const scene = useContext(SceneWorldContext);
  if (!scene) throw new Error("This component must be used inside the 3D scene.");
  return scene;
}

/** The world this part of the scene belongs to. */
export function useSceneWorld(): World {
  return useScene().world;
}

/** The sky, light, water and ground colours of the world being drawn. */
export function useWorldLook(): WorldLook {
  return useScene().look;
}
