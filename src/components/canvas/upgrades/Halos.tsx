"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import type { WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { inBackground, workFor } from "../lib/background";
import { LampHalos } from "./lampHalos";

/** How long each step of looking for lamps may take, in milliseconds, and how long after one look round the next one begins: things come and go. */
const TURN = 2;
const AGAIN = 1000;

/** A soft halo round every lamp of whatever is to be seen, `strength` times as bright as by day, on an island or, without a place, in the last chapter. */
export function Halos({ strength, place }: { strength: number; place: WorldId | null }) {
  const scene = useThree((state) => state.scene);
  const halos = useMemo(() => new LampHalos(strength, place ? (x, z) => getWorld(place).groundHeight(x, z) : undefined), [strength, place]);
  useEffect(() => {
    let stop = () => {};
    const look = () => {
      const work = halos.search(scene);
      stop = inBackground(
        () => workFor(work, TURN),
        () => {
          const later = setTimeout(look, AGAIN);
          stop = () => clearTimeout(later);
        },
        { upkeep: true },
      );
    };
    look();
    return () => {
      stop();
      halos.dispose();
    };
  }, [halos, scene]);
  useFrame((_, delta) => halos.follow(scene, delta));
  return <primitive object={halos.mesh} />;
}
