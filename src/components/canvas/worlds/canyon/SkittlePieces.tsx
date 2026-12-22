"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { CANYON_SKITTLES } from "@/game/logic/canyonDriving";
import { SKITTLES, skittleLook } from "@/game/logic/kartSkittles";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import { spawnBurst } from "../../effects/particleBus";
import { propMaterial } from "../../lib/materials";
import { gameOn } from "./inPlay";
import { GAME_PIECES } from "./palette";
import { SKITTLE, buildSkittle } from "./pieces";
import { popScale, skittleMatrix, skittlePose } from "./playKit";

/** The most skittles stood up at once: two sets of rows of one, two, three and four. */
const MOST = 2 * ((SKITTLES.rows * (SKITTLES.rows + 1)) / 2);

/** How long a set of skittles takes to pop up when it is stood. */
const SET_POP = 0.4;

/** A puff of white from a skittle as it is knocked. */
const KNOCK = [GAME_PIECES.skittle, "#ffffff", GAME_PIECES.skittleBand] as const;

const pose = { tip: 0, lift: 0, slide: 0, scale: 1 };
const matrix = new THREE.Matrix4();

/**
 * Kart Skittles' skittles while the game is on: standing where they were
 * set, popping up as a set is stood; toppling the way the kart knocked
 * them, with a puff as they go, and lying there; and shrinking away when
 * they are cleared.
 */
export function SkittlePieces() {
  const skittle = useMemo(() => buildSkittle(), []);
  useEffect(() => () => skittle.dispose(), [skittle]);

  const pins = useRef<THREE.InstancedMesh>(null);
  const held = useRef({
    on: false,
    /** When the set standing now was stood up, and when each of its skittles fell and was cleared away (null: not yet). */
    setAt: -Infinity,
    fellAt: Array.from({ length: MOST }, () => null as number | null),
    goneAt: Array.from({ length: MOST }, () => null as number | null),
    /** Skittles just knocked, to puff on the next frame. */
    knocked: [] as number[],
    /** Whether a set has just been stood up. */
    set: false,
  });

  useEffect(
    () =>
      gameEvents.on("activity-event", (activity) => {
        if (activity.game !== "skittles") return;
        const { event } = activity;
        if (event.type === "set") held.current.set = true;
        if (event.type === "fall") held.current.knocked.push(event.pin);
      }),
    [],
  );

  useFrame(() => {
    const h = held.current;
    const game = gameOn("skittles");
    const mesh = pins.current;
    if (!mesh) return;
    mesh.visible = game !== null;
    if (!game) {
      if (h.on) {
        h.on = false;
        h.setAt = -Infinity;
        h.fellAt.fill(null);
        h.goneAt.fill(null);
        h.knocked.length = 0;
        h.set = false;
      }
      return;
    }
    h.on = true;
    const now = runtime.time;
    if (h.set) {
      h.set = false;
      h.setAt = now;
      h.fellAt.fill(null);
      h.goneAt.fill(null);
    }
    const { world } = CANYON_SKITTLES;
    for (const pin of h.knocked) {
      const knocked = game.pins[pin];
      if (!knocked) continue;
      h.fellAt[pin] = now;
      spawnBurst({ x: knocked.x, y: world.support(knocked.x, knocked.z) + SKITTLE.headAt, z: knocked.z, count: 6, colors: KNOCK, speed: 1.4, lift: 0.8, gravity: 3, life: 0.6, size: 0.14 });
    }
    h.knocked.length = 0;

    const count = Math.min(game.pins.length, MOST);
    const pop = popScale(now - h.setAt, SET_POP);
    for (let i = 0; i < count; i++) {
      const pin = game.pins[i];
      const look = skittleLook(game, i);
      // One seen down without seeing it fall (as when the game was on before these pieces were) lies there already.
      if (pin.fell === 0) h.fellAt[i] = null;
      else if (h.fellAt[i] === null) h.fellAt[i] = -Infinity;
      if (look !== "gone") h.goneAt[i] = null;
      else if (h.goneAt[i] === null) h.goneAt[i] = now;
      skittlePose(look, now - (h.fellAt[i] ?? now), now - (h.goneAt[i] ?? now), pose);
      pose.scale *= pop;
      mesh.setMatrixAt(i, skittleMatrix(pin.x, world.support(pin.x, pin.z), pin.z, pin.yaw, pose, matrix));
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={pins} name="skittles" args={[skittle, propMaterial, MOST]} frustumCulled={false} visible={false} castShadow />;
}
