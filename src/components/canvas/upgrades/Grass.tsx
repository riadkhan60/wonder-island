"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import type * as THREE from "three";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { workFor } from "../lib/background";
import { useSceneWorld, useWorldLook } from "../lib/sceneWorld";
import { wholeAfterLoss } from "../lib/sendPart";
import { useUpgrades } from "../lib/useUpgrades";
import { afterArrival } from "./afterArrival";
import { bareGround, standingHere, type Bare } from "./bare";
import { LIES_LOW, TRIANGLES, bladeUniforms, newGrass } from "./blades";
import { BUNCH, Meadow, REACH } from "./meadow";
import { onceMade } from "./programs";
import { roomFor } from "./room";
import { groundIn, turfOf } from "./turf";

/** Milliseconds of work at a time while the island is looked over. */
const TURN = 4;
/** Milliseconds for sowing in each picture, and one square at the least: so many for every second since the last one, for it to come up as soon where pictures are slow. */
const SOWING = { each: 90, least: 1.5, most: 5 } as const;
/** The most triangles there are of it on Medium and on High, whatever an island has room for. */
const MOST = { 1: 6_000, 2: 21_500 } as const;
/** So many seconds it takes to lie down when a game begins, and to stand up again. */
const LIES_DOWN = 0.9;
/** Every so many seconds it is seen to whether anything was built. */
const LOOKS = 1;

/** The grass of the island that is shown (see `meadow.ts`), sown once it is known where none may grow. */
function Grown({ strength, most }: { strength: 1 | 2; most: number }) {
  const world = useSceneWorld();
  const { soil } = useWorldLook();
  const invalidate = useThree((state) => state.invalidate);
  const holder = useRef<THREE.Group>(null);
  const grown = useRef<{ meadow: Meadow; mesh: ReturnType<typeof newGrass>; shown: boolean; forget: () => void } | null>(null);
  const work = useRef<{ stands: number; stop: () => void } | null>(null);
  const looksIn = useRef(0);

  useEffect(
    () => () => {
      work.current?.stop();
      work.current = null;
      grown.current?.forget();
      grown.current?.mesh.removeFromParent();
      grown.current?.mesh.geometry.dispose();
      grown.current?.meadow.dispose();
      grown.current = null;
      bladeUniforms.uMeadow.value = null;
    },
    [strength, most],
  );

  useFrame(({ gl, camera, scene }, delta) => {
    const { minigame, activity } = useGameStore.getState();
    const plays = minigame !== null || activity !== null;
    looksIn.current -= delta;
    if (looksIn.current <= 0 && !(work.current && plays)) {
      looksIn.current = LOOKS;
      const stands = standingHere(scene);
      if (work.current?.stands !== stands) {
        work.current?.stop();
        const ground = groundIn(scene);
        let bare: Bare | null = null;
        const steps = (function* () {
          if (ground) bare = yield* bareGround(world, scene);
        })();
        const stop = afterArrival(
          () => workFor(steps, TURN),
          () => {
            if (!ground || !bare) return;
            const turf = turfOf(world, ground, soil, bare);
            if (grown.current) grown.current.meadow.sowAnew(turf);
            else {
              const meadow = new Meadow(turf, REACH[strength], Math.floor(most / TRIANGLES));
              const mesh = newGrass(meadow);
              const own = { meadow, mesh, shown: false, forget: () => {} };
              grown.current = own;
              const whole = wholeAfterLoss(gl, meadow.picture);
              const wait = onceMade(gl, mesh, camera, scene, () => {
                own.shown = true;
                invalidate();
              });
              own.forget = () => {
                whole();
                wait();
              };
              bladeUniforms.uMeadow.value = meadow.picture;
              holder.current?.add(mesh);
            }
            invalidate();
          },
          { upkeep: grown.current !== null },
        );
        work.current = { stands, stop };
      }
    }

    const { uStands, uEye, uGrassReach } = bladeUniforms;
    const [way, step] = [(plays ? LIES_LOW : 1) - uStands.value, ((1 - LIES_LOW) * delta) / LIES_DOWN];
    uStands.value += Math.min(step, Math.max(-step, way));
    if (!grown.current) return;
    const { meadow, mesh, shown } = grown.current;
    const { view } = runtime;
    const until = performance.now() + Math.min(SOWING.most, Math.max(SOWING.least, SOWING.each * delta));
    let more = meadow.sow(view.x, view.z, 1);
    while (more && performance.now() < until) more = meadow.sow(view.x, view.z, 1);
    if (more) invalidate();
    meadow.look(camera, view, delta);
    uEye.value.setFromMatrixPosition(camera.matrixWorld);
    uGrassReach.value.set(meadow.reach.full, meadow.reach.last, meadow.thin);
    mesh.geometry.instanceCount = meadow.count * BUNCH;
    mesh.visible = shown && meadow.count > 0;
  });

  return <group name="meadow" ref={holder} />;
}

/** "Grass": short soft grass round Milo. Belongs behind whatever moves the camera, whose place in this very picture it has to know. */
export function Grass() {
  const { instancing: strength } = useUpgrades();
  const { id } = useSceneWorld();
  if (!strength) return null;
  return <Grown key={`${id} ${strength}`} strength={strength} most={Math.min(MOST[strength], roomFor(id, "grass"))} />;
}
