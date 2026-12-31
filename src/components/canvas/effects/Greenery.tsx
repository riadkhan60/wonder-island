"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { clamp, expDamp } from "@/game/core/math";
import { newRustling, rustles } from "@/game/logic/rustling";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { greenery } from "@/game/world/greenery";
import { lessMotion } from "../camera/CameraRig";
import { FRAME } from "../lib/frameOrder";
import { NOWHERE, sharedUniforms } from "../lib/materials";
import { useSceneWorld } from "../lib/sceneWorld";

/** He is no higher than this over the ground if he is in among the plants, in metres. */
const AMONG = 1.6;

/** Tells every plant where Milo is, so that it can part for him (see `sceneryMaterial`), and lets those he runs into rustle. */
export function Greenery() {
  const world = useSceneWorld();
  const plants = useMemo(() => greenery(world.id), [world]);
  const state = useMemo(() => newRustling(), []);

  useEffect(
    () => () => {
      sharedUniforms.uMilo.value.set(0, NOWHERE, 0, 0);
    },
    [],
  );

  useFrame((_, delta) => {
    const milo = sharedUniforms.uMilo.value;
    const { view, player } = runtime;
    const moves = lessMotion?.matches ? 0 : clamp(player.speed / 3, 0, 1);
    milo.set(view.x, view.y, view.z, expDamp(milo.w, moves, 6, delta));
    const { phase, activity } = useGameStore.getState();
    if (phase !== "playing" || activity || view.y - world.groundHeight(view.x, view.z) > AMONG) return;
    if (rustles(state, plants, view.x, view.z, player.speed, runtime.time)) gameEvents.emit("rustle", {});
  }, FRAME.crowd);

  return null;
}
