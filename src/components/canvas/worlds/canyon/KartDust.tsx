"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { CANYON_ROADS } from "@/game/logic/canyonDriving";
import { kartNow, useGameStore } from "@/game/state/gameStore";
import { Puffs } from "../../effects/puffs";
import { drivingView } from "./drivingView";
import { DUST, dustRate, throwDust } from "./sandDust";

/** The dust Milo's own kart leaves on open sand (see `sandDust.ts`). */
export function KartDust() {
  const puffs = useMemo(() => new Puffs(DUST.most, DUST.kind, "kart dust"), []);
  useEffect(() => () => puffs.dispose(), [puffs]);
  const held = useRef({ owed: 0, side: 1 as 1 | -1 });

  useFrame((_, rawDelta) => {
    const h = held.current;
    const game = useGameStore.getState();
    const dt = game.phase === "playing" ? Math.min(rawDelta, 0.1) : 0;
    const kart = kartNow(game);
    const drawn = drivingView.karts[0];
    if (kart && drawn?.driver === "milo") {
      const rate = dustRate(drawn.place, kart.speed, CANYON_ROADS);
      h.owed = rate > 0 ? h.owed + rate * dt : 0;
      for (; h.owed >= 1; h.owed -= 1) {
        throwDust(puffs, drawn.place, kart.speed, h.side, Math.random);
        h.side = h.side === 1 ? -1 : 1;
      }
    }
    puffs.step(dt);
  });

  return <primitive object={puffs.mesh} dispose={null} />;
}
