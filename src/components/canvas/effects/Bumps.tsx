"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { answerTo, newBumping } from "@/game/logic/bumping";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { carried, runtime } from "@/game/state/runtime";
import { toys } from "@/game/world/toys";
import { lessMotion } from "../camera/CameraRig";
import { FRAME } from "../lib/frameOrder";
import { NOWHERE, sharedUniforms, TOUCHED } from "../lib/materials";
import { useSceneWorld } from "../lib/sceneWorld";
import { comesOff, Swelling } from "./bumped";
import { spawnBurst } from "./particleBus";

/** Lets things answer when Milo bumps into them: one soft sound, a little swelling, and what comes off them (see `logic/bumping.ts`). */
export function Bumps() {
  const world = useSceneWorld();
  const things = useMemo(() => toys(world.id), [world]);
  // Begun anew with each island: what he stands beside there does not answer until he has stepped away.
  const bumping = useMemo(() => ({ of: things, ...newBumping() }), [things]);
  const swelling = useMemo(() => new Swelling(TOUCHED), []);

  useEffect(
    () => () => {
      sharedUniforms.uSwells.value.fill(0);
      for (const place of sharedUniforms.uTouched.value) place.set(0, NOWHERE, 0, 0);
    },
    [],
  );

  useFrame(() => {
    const { view, time } = runtime;
    for (let i = 0; i < TOUCHED; i++) sharedUniforms.uSwells.value[i] = swelling.by(i, time);
    const { phase, activity } = useGameStore.getState();
    if (phase !== "playing" || activity || carried()) return;
    const answers = answerTo(bumping, things, view.x, view.y, view.z, time);
    if (answers < 0) return;
    const thing = things[answers];
    gameEvents.emit("bump", { kind: thing.kind, note: thing.note });
    if (lessMotion?.matches) return;
    sharedUniforms.uTouched.value[swelling.begin(thing, time)].set(thing.x, thing.y, thing.z, thing.reach);
    spawnBurst(comesOff(thing, world.id, view));
  }, FRAME.crowd);

  return null;
}
