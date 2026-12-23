"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import { GEAR_BOARD, ROBOT_YARD, SPARK_BOARD } from "@/game/world/city/sites";
import type { Point3 } from "@/game/world/types";
import { lessMotion } from "../../camera/CameraRig";
import { spawnBurst } from "../../effects/particleBus";
import { getGlowTexture, propMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { pegPress, sparkPress } from "../boards";
import { CONFETTI, frameStep, gameOn, GOLD, HALO, haloPulse } from "../canyon/inPlay";
import { BENCH_PIECES, type BenchPiece } from "./benchKit";
import { OFF } from "./gearPieces";
import { LIGHT_PIECES, newLightMaterial, type LightPiece } from "./lights";
import { newPieceKit, type PieceKit } from "./pieceKit";
import { boardSpot, sparkSpot, tileSpot, type BenchGame } from "./play";
import { drawSparks, newSparksView, sparksGlow } from "./sparksView";
import { drawTrain, newTrainView, trainGlow } from "./trainView";
import { drawYard, newYardView } from "./yardView";

/** What a game is played with is drawn from this near to Milo, in metres, and always while the game is on. */
const NEAR = 50;
const near = (at: { x: number; z: number }) => Math.hypot(runtime.player.x - at.x, runtime.player.z - at.z) < NEAR;

/** Where the sparkles of each game come from. */
const MIDDLES: Readonly<Record<BenchGame, Point3>> = {
  coding: { ...tileSpot(3, 2.5), y: tileSpot(3, 2.5).y + 1.2 },
  gearing: boardSpot(0, GEAR_BOARD.height / 2, 0.5),
  wiring: sparkSpot(0, SPARK_BOARD.height / 2, 0.5),
};
const isPlayedHere = (id: string): id is BenchGame => id in MIDDLES;

/**
 * What the games at the city's benches are played with, each thing in its
 * place: all of it in one batch (see `pieceKit.ts`) and all their light in
 * another, drawn afresh each frame from the state of the rules; the soft light
 * round the next step, once it is lit; and sparkles for something done well.
 */
export function BenchPieces() {
  const { animatedNature } = useQuality();
  const place = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>(null);
  const held = useRef({ kit: null as PieceKit<BenchPiece> | null, light: null as PieceKit<LightPiece> | null, yard: newYardView(), train: newTrainView(), sparks: newSparksView() });
  const { glow, square, taps } = useMemo(
    () => ({
      // It lies flat on what it is on: one that faced the camera would lean into the board with its upper edge, and be cut off there.
      glow: new THREE.MeshBasicMaterial({ map: getGlowTexture(), color: HALO.colour, transparent: true, depthWrite: false, fog: false }),
      square: new THREE.PlaneGeometry(1, 1),
      taps: { gears: new THREE.PlaneGeometry(GEAR_BOARD.width, GEAR_BOARD.height), wires: new THREE.PlaneGeometry(SPARK_BOARD.width, SPARK_BOARD.height) },
    }),
    [],
  );

  // A batch that has been put away cannot be used again, so each time this is shown it is made anew.
  useEffect(() => {
    const group = place.current;
    const h = held.current;
    const kit = newPieceKit<BenchPiece>(BENCH_PIECES, propMaterial);
    const shining = newLightMaterial();
    const light = newPieceKit<LightPiece>(LIGHT_PIECES, shining);
    light.mesh.name = "the light of the games";
    light.mesh.castShadow = light.mesh.receiveShadow = false;
    // After everything else that can be seen through.
    light.mesh.renderOrder = 2;
    h.kit = kit;
    h.light = light;
    group?.add(kit.mesh, light.mesh);
    return () => {
      group?.remove(kit.mesh, light.mesh);
      h.kit = h.light = null;
      kit.dispose();
      light.dispose();
      shining.dispose();
    };
  }, []);

  useEffect(
    () =>
      gameEvents.on("activity-event", ({ game, event }) => {
        if (!isPlayedHere(game)) return;
        const at = MIDDLES[game];
        if (event.type === "finish") spawnBurst({ ...at, y: at.y + 0.8, count: 30, colors: CONFETTI, speed: 4.2, lift: 3, gravity: 5, life: 1.5, size: 0.26 });
        else if (event.type === "right") spawnBurst({ ...at, count: 18, colors: GOLD, speed: 3.2, lift: 2, gravity: 3, life: 1, size: 0.22 });
      }),
    [],
  );

  useFrame((_, rawDelta) => {
    const { kit, light, yard, train, sparks } = held.current;
    if (!kit || !light) return;
    const dt = frameStep(rawDelta);
    const { time } = runtime;
    const calm = lessMotion?.matches ?? false;
    kit.begin();
    light.begin();
    const [orders, gears, wires] = [gameOn("coding"), gameOn("gearing"), gameOn("wiring")];
    if (orders || near(ROBOT_YARD)) drawYard(kit.put, orders, yard, dt, time, calm);
    if (gears || near(GEAR_BOARD)) drawTrain(kit.put, gears, train, dt, time, !animatedNature);
    if (wires || near(SPARK_BOARD)) drawSparks(kit.put, light.put, wires, sparks, dt, time, wires ? calm : calm || !animatedNature);
    kit.end();
    light.end();

    // The light round the next step.
    const ring = halo.current!;
    const lit = gears ? trainGlow(gears) : wires ? sparksGlow(wires) : null;
    ring.visible = lit !== null;
    if (!lit) return;
    const { bright, size } = haloPulse(calm ? 0 : time);
    ring.material.opacity = bright;
    (wires ? sparkSpot : boardSpot)(lit.x, lit.y, OFF.ring, ring.position);
    ring.scale.setScalar(lit.size * size);
  });

  const [board, wired] = [boardSpot(0, GEAR_BOARD.height / 2, OFF.big), sparkSpot(0, SPARK_BOARD.height / 2, OFF.big)];
  return (
    <>
      <group ref={place} />
      <mesh ref={halo} geometry={square} material={glow} visible={false} />
      <mesh name="where Gordon's board is tapped" geometry={taps.gears} position={[board.x, board.y, board.z]} visible={false} {...pegPress} />
      <mesh name="where Greta's board is tapped" geometry={taps.wires} position={[wired.x, wired.y, wired.z]} visible={false} {...sparkPress} />
    </>
  );
}
