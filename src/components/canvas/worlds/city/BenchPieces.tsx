"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import { GEAR_BOARD, ROBOT_YARD } from "@/game/world/city/sites";
import type { Point3 } from "@/game/world/types";
import { lessMotion } from "../../camera/CameraRig";
import { spawnBurst } from "../../effects/particleBus";
import { getGlowTexture, propMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { pegPress } from "../boards";
import { CONFETTI, frameStep, gameOn, GOLD, HALO, haloPulse } from "../canyon/inPlay";
import { BENCH_PIECES, type BenchPiece } from "./benchKit";
import { OFF } from "./gearPieces";
import { newPieceKit, type PieceKit } from "./pieceKit";
import { boardSpot, tileSpot, type BenchGame } from "./play";
import { drawTrain, newTrainView, trainGlow } from "./trainView";
import { drawYard, newYardView } from "./yardView";

/** What a game is played with is drawn from this near to Milo, in metres, and always while the game is on. */
const NEAR = 50;
const near = (at: { x: number; z: number }) => Math.hypot(runtime.player.x - at.x, runtime.player.z - at.z) < NEAR;

/** Where the sparkles of each game come from. */
const MIDDLES: Readonly<Record<BenchGame, Point3>> = {
  coding: { ...tileSpot(3, 2.5), y: tileSpot(3, 2.5).y + 1.2 },
  gearing: boardSpot(0, GEAR_BOARD.height / 2, 0.5),
};

/**
 * What the games at the city's benches are played with, each thing in its
 * place: all of it in one batch (see `pieceKit.ts`), drawn afresh each frame
 * from the state of the rules; the soft light round the next step, once it is
 * lit; and sparkles for something done well.
 */
export function BenchPieces() {
  const { animatedNature } = useQuality();
  const place = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>(null);
  const held = useRef({ kit: null as PieceKit<BenchPiece> | null, yard: newYardView(), train: newTrainView() });
  const { glow, square, tap } = useMemo(
    () => ({
      // It lies flat on what it is on: one that faced the camera would lean into the board with its upper edge, and be cut off there.
      glow: new THREE.MeshBasicMaterial({ map: getGlowTexture(), color: HALO.colour, transparent: true, depthWrite: false, fog: false }),
      square: new THREE.PlaneGeometry(1, 1),
      tap: new THREE.PlaneGeometry(GEAR_BOARD.width, GEAR_BOARD.height),
    }),
    [],
  );

  // A batch that has been put away cannot be used again, so each time this is shown it is made anew.
  useEffect(() => {
    const group = place.current;
    const h = held.current;
    const kit = newPieceKit<BenchPiece>(BENCH_PIECES, propMaterial);
    h.kit = kit;
    group?.add(kit.mesh);
    return () => {
      group?.remove(kit.mesh);
      h.kit = null;
      kit.dispose();
    };
  }, []);

  useEffect(
    () =>
      gameEvents.on("activity-event", ({ game, event }) => {
        if (game !== "coding" && game !== "gearing") return;
        const at = MIDDLES[game];
        if (event.type === "finish") spawnBurst({ ...at, y: at.y + 0.8, count: 30, colors: CONFETTI, speed: 4.2, lift: 3, gravity: 5, life: 1.5, size: 0.26 });
        else if (event.type === "right") spawnBurst({ ...at, count: 18, colors: GOLD, speed: 3.2, lift: 2, gravity: 3, life: 1, size: 0.22 });
      }),
    [],
  );

  useFrame((_, rawDelta) => {
    const { kit, yard, train } = held.current;
    if (!kit) return;
    const dt = frameStep(rawDelta);
    const { time } = runtime;
    const calm = lessMotion?.matches ?? false;
    kit.begin();
    const [orders, gears] = [gameOn("coding"), gameOn("gearing")];
    if (orders || near(ROBOT_YARD)) drawYard(kit.put, orders, yard, dt, time, calm);
    if (gears || near(GEAR_BOARD)) drawTrain(kit.put, gears, train, dt, time, !animatedNature);
    kit.end();

    // The light round the next step.
    const light = halo.current!;
    const lit = gears ? trainGlow(gears) : null;
    light.visible = lit !== null;
    if (!lit) return;
    const { bright, size } = haloPulse(calm ? 0 : time);
    light.material.opacity = bright;
    boardSpot(lit.x, lit.y, OFF.ring, light.position);
    light.scale.setScalar(lit.size * size);
  });

  const board = boardSpot(0, GEAR_BOARD.height / 2, OFF.big);
  return (
    <>
      <group ref={place} />
      <mesh ref={halo} geometry={square} material={glow} visible={false} />
      <mesh name="where Gordon's board is tapped" geometry={tap} position={[board.x, board.y, board.z]} visible={false} {...pegPress} />
    </>
  );
}
