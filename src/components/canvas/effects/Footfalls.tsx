"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { lessMotion } from "../camera/CameraRig";
import { poolAt } from "@/game/world/pools";
import { HOVERS } from "../lib/hovers";
import { useSceneWorld, useWorldLook } from "../lib/sceneWorld";
import { useQuality } from "../lib/useQuality";
import { MUD } from "../worlds/savanna/palette";
import { FEET, footfall, footingAt, landing, newFooting, plunge, thrownUp, wade } from "./footing";
import { Puffs } from "./puffs";

/** What Milo's feet leave behind on every island (see `footing.ts`). */
export function Footfalls() {
  const world = useSceneWorld();
  const look = useWorldLook();
  const { tier } = useQuality();
  const marks = useMemo(() => new Puffs(FEET.most, FEET.dust, "footfalls", FEET.marks), []);
  useEffect(() => () => marks.dispose(), [marks]);

  useEffect(() => {
    const footing = newFooting();
    const drops = new THREE.Color(look.water.shallow).lerp(new THREE.Color(look.water.foam), 0.75);
    const mud = new THREE.Color(MUD.shine);
    const { player } = runtime;
    const few = tier === "low";
    let side: 1 | -1 = 1;
    let steps = 0;
    const offs = [
      gameEvents.on("step", ({ surface, running }) => {
        if (lessMotion?.matches) return;
        side = side === 1 ? -1 : 1;
        steps++;
        if (surface === "water" || surface === "mud") {
          const pool = poolAt(world.id, player.x, player.z);
          if (!few || steps % 2 === 0) wade(marks, player.x, pool ? pool.y + pool.top : world.config.seaLevel, player.z, running, surface === "mud" ? mud : drops, Math.random);
          return;
        }
        footfall(marks, footingAt(footing, world, look, player.x, player.y, player.z), player.x, player.y, player.z, player.yaw, side, running && (!few || steps % 2 === 0), Math.random);
      }),
      gameEvents.on("land", ({ speed, wet }) => {
        const pool = wet && poolAt(world.id, player.x, player.z);
        // A pool is there to be jumped into: it splashes at every hop.
        const all = pool ? Math.max(thrownUp(speed), FEET.thrown[0]) : thrownUp(speed);
        const calm = lessMotion?.matches ?? false;
        const count = calm ? Math.min(all, 2) : few ? Math.ceil(all / 2) : all;
        if (count === 0) return;
        if (pool && !calm) {
          plunge(marks, player.x, pool.y + pool.top, player.z, count, pool.kind === "mud" ? mud : drops, Math.random);
          return;
        }
        // He is told of as landing while his feet are still a little way above what he lands on.
        const under = world.supportHeight(player.x, player.z);
        const y = Math.abs(under - player.y) < 0.6 ? under : player.y;
        if (y < world.config.seaLevel - 0.08 && !calm) plunge(marks, player.x, world.config.seaLevel, player.z, count, drops, Math.random);
        else landing(marks, player.x, y, player.z, count, footingAt(footing, world, look, player.x, y, player.z).dust, Math.random);
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [marks, world, look, tier]);

  useFrame((_, rawDelta) => marks.step(useGameStore.getState().phase === "playing" ? Math.min(rawDelta, 0.1) : 0));

  return <primitive object={marks.mesh} userData={HOVERS} dispose={null} />;
}
