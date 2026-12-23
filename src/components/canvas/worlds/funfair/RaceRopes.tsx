"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGameStore } from "@/game/state/gameStore";
import { propMaterial } from "../../lib/materials";
import { glowMaterial } from "./glow";
import { buildForkSign, FORK_SIGN, RopesDrawn } from "./ropes";

/** Which round of the race is on, or null while none is. */
const useRaceRound = () =>
  useGameStore((state) => {
    const game = state.activity?.game;
    return game?.id === "marbling" ? game.state.round : null;
  });

function Hung({ shut }: { shut: boolean }) {
  const holder = useRef<THREE.Group>(null);
  useEffect(() => {
    const ropes = new RopesDrawn(shut);
    holder.current?.add(ropes.group);
    return () => ropes.dispose();
  }, [shut]);
  return <group ref={holder} />;
}

/** The ropes along the run while a race lasts, and the sign at its fork, which is taken down while the short way is shut. */
export function RaceRopes() {
  const round = useRaceRound();
  const sign = useMemo(() => buildForkSign(), []);
  useEffect(
    () => () => {
      sign.solid.dispose();
      sign.glow.dispose();
    },
    [sign],
  );
  return (
    <>
      {round !== null && <Hung shut={round === 1} />}
      {round !== 1 && (
        <group position={[FORK_SIGN.x, FORK_SIGN.y, FORK_SIGN.z]} rotation={[0, FORK_SIGN.yaw, 0]}>
          <mesh name="the sign at the fork" geometry={sign.solid} material={propMaterial} castShadow />
          <mesh name="its lantern" geometry={sign.glow} material={glowMaterial} />
        </group>
      )}
    </>
  );
}
