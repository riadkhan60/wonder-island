"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import { BEAM_COURT, GEAR_BOARD, ROBOT_YARD, SORT_BELT, SPARK_BOARD, SWITCH_SITE } from "@/game/world/city/sites";
import type { Point3 } from "@/game/world/types";
import { lessMotion } from "../../camera/CameraRig";
import { spawnBurst } from "../../effects/particleBus";
import { getGlowTexture, propMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { mirrorPress, pegPress, sortPress, sparkPress } from "../boards";
import { CONFETTI, frameStep, gameOn, GOLD, HALO, haloPulse } from "../canyon/inPlay";
import { beamsGlow, drawBeams, newBeamsView } from "./beamsView";
import { BENCH_PIECES, type BenchPiece } from "./benchKit";
import { OFF } from "./gearPieces";
import { LIGHT_PIECES, newLightMaterial, type LightPiece } from "./lights";
import { newPieceKit, type PieceKit } from "./pieceKit";
import { boardSpot, courtSpot, LOOKS, SORTER, sorterSpot, sparkSpot, SWITCH, tileSpot, type BenchGame } from "./play";
import { drawSorting, newSortView, sortGlow } from "./sortView";
import { drawSparks, newSparksView, sparksGlow } from "./sparksView";
import { drawTrain, newTrainView, trainGlow } from "./trainView";
import { drawYard, newYardView } from "./yardView";

/** The ground under the gate of Pascal's belt. */
const UNDER_GATE = { x: SORT_BELT.gate, z: SORT_BELT.z } as const;
/** What a game is played with is drawn from this near to Milo, in metres, and always while the game is on. */
const NEAR = 50;
const near = (at: { x: number; z: number }) => Math.hypot(runtime.player.x - at.x, runtime.player.z - at.z) < NEAR;

/** Where the sparkles of each game come from. */
const MIDDLES: Readonly<Record<BenchGame, Point3>> = {
  coding: { ...tileSpot(3, 2.5), y: tileSpot(3, 2.5).y + 1.2 },
  gearing: boardSpot(0, GEAR_BOARD.height / 2, 0.5),
  wiring: sparkSpot(0, SPARK_BOARD.height / 2, 0.5),
  beaming: courtSpot(0, 0, 1.4),
  sifting: sorterSpot(0, 1.5, 0.4),
};
const isPlayedHere = (id: string): id is BenchGame => id in MIDDLES;

/** Greta's board is pressed from its left edge to the far edge of the leaf with the big switch: how wide that is, and where its middle is. */
const [SPARKS_WEST, SPARKS_EAST] = [-SPARK_BOARD.width / 2, SWITCH.x + SWITCH_SITE.width / 2 + 0.16];
const TAP_WIRES = { wide: SPARKS_EAST - SPARKS_WEST, x: (SPARKS_WEST + SPARKS_EAST) / 2 } as const;
/** The upright sheet of air before Pascal's boxes that is pressed: as wide as both of them, and as high as the sign. */
const TAP_BELT = { wide: (SORTER.box.out + SORTER.box.half + 0.3) * 2, high: 3.2 } as const;
/** From how far off Pascal's machine looks at Milo. */
const NOTICED = 14;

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
  const held = useRef({ kit: null as PieceKit<BenchPiece> | null, light: null as PieceKit<LightPiece> | null, yard: newYardView(), train: newTrainView(), sparks: newSparksView(), court: newBeamsView(), belt: newSortView() });
  const { glow, square, taps } = useMemo(
    () => ({
      // It lies flat on what it is on, a board or the ground: one that faced the camera would lean into the board with its upper edge, and be cut off there.
      glow: new THREE.MeshBasicMaterial({ map: getGlowTexture(), color: HALO.colour, transparent: true, depthWrite: false, fog: false }),
      square: new THREE.PlaneGeometry(1, 1),
      taps: {
        gears: new THREE.PlaneGeometry(GEAR_BOARD.width, GEAR_BOARD.height),
        // As far as the leaf with the big switch goes, on the right.
        wires: new THREE.PlaneGeometry(TAP_WIRES.wide, SPARK_BOARD.height),
        court: new THREE.PlaneGeometry(BEAM_COURT.halfX * 2, BEAM_COURT.halfZ * 2).rotateX(-Math.PI / 2),
        belt: new THREE.PlaneGeometry(TAP_BELT.wide, TAP_BELT.high),
      },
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
        // Every flower wakes with sparkles of its own, so there are none for the whole court on top of the last one's.
        if (game === "beaming" && event.type !== "finish") {
          const flower = event.type === "wake" ? gameOn(game)?.board.flowers[event.flower] : undefined;
          if (flower) spawnBurst({ ...courtSpot(flower.x, flower.z, 1.3), count: 14, colors: GOLD, speed: 2.6, lift: 2, gravity: 3, life: 1, size: 0.22 });
          return;
        }
        // What shows why a card is not the rule hops for all to see; and after the wrong box, what was told of swells on the sign.
        if (game === "sifting" && event.type === "other") {
          const { belt } = held.current;
          const things = gameOn(game)?.board.things ?? [];
          if (event.why === "card") belt.shown = { thing: things.indexOf(event.thing), since: 0 };
          else belt.told = { parts: (event.yes ? (gameOn(game)?.board.rule ?? []) : event.misses).map((part) => part.is), since: 0 };
        }
        if (event.type === "finish") spawnBurst({ ...at, y: at.y + 0.8, count: 30, colors: CONFETTI, speed: 4.2, lift: 3, gravity: 5, life: 1.5, size: 0.26 });
        else if (event.type === "right") spawnBurst({ ...at, count: 18, colors: GOLD, speed: 3.2, lift: 2, gravity: 3, life: 1, size: 0.22 });
      }),
    [],
  );

  useFrame((_, rawDelta) => {
    const { kit, light, yard, train, sparks, court, belt } = held.current;
    if (!kit || !light) return;
    const dt = frameStep(rawDelta);
    const { time } = runtime;
    const calm = lessMotion?.matches ?? false;
    kit.begin();
    light.begin();
    const [orders, gears, wires, beams, sorts] = [gameOn("coding"), gameOn("gearing"), gameOn("wiring"), gameOn("beaming"), gameOn("sifting")];
    if (orders || near(ROBOT_YARD)) drawYard(kit.put, orders, yard, dt, time, calm);
    if (gears || near(GEAR_BOARD)) drawTrain(kit.put, gears, train, dt, time, !animatedNature);
    if (wires || near(SPARK_BOARD)) drawSparks(kit.put, light.put, wires, sparks, dt, time, wires ? calm : calm || !animatedNature);
    if (beams || near(BEAM_COURT)) drawBeams(kit.put, light.put, beams, court, dt, time, beams ? calm : calm || !animatedNature);
    if (sorts || near(UNDER_GATE)) {
      const { x, y, z } = runtime.player;
      const comes = !sorts && Math.hypot(x - UNDER_GATE.x, z - UNDER_GATE.z) < NOTICED;
      drawSorting(kit.put, light.put, sorts, belt, dt, time, sorts ? calm : calm || !animatedNature, comes ? { x, y: y + 1, z } : null);
    }
    kit.end();
    light.end();

    // The light round the next step.
    const ring = halo.current!;
    const [onGears, onWires, onFloor, onSorter] = [gears && trainGlow(gears), wires && sparksGlow(wires), beams && beamsGlow(beams), sorts && sortGlow(sorts)];
    if (onGears) boardSpot(onGears.x, onGears.y, OFF.ring, ring.position);
    if (onWires) sparkSpot(onWires.x, onWires.y, OFF.ring, ring.position);
    if (onFloor) courtSpot(onFloor.x, onFloor.z, 0.05, ring.position);
    if (onSorter) sorterSpot(onSorter.out, onSorter.up, onSorter.back, ring.position);
    const lit = onGears ?? onWires ?? onFloor ?? onSorter;
    ring.visible = lit !== null;
    if (!lit) return;
    const { bright, size } = haloPulse(calm ? 0 : time);
    ring.material.opacity = bright;
    ring.rotation.x = onFloor ? -Math.PI / 2 : onSorter ? -LOOKS.sifting.pitch : 0;
    ring.scale.setScalar(lit.size * size);
  });

  const [board, wired, court, boxes] = [boardSpot(0, GEAR_BOARD.height / 2, OFF.big), sparkSpot(TAP_WIRES.x, SPARK_BOARD.height / 2, OFF.big), courtSpot(0, 0, 0.5), sorterSpot(0, TAP_BELT.high / 2, SORTER.tap)];
  return (
    <>
      <group ref={place} />
      <mesh ref={halo} geometry={square} material={glow} visible={false} />
      <mesh name="where Gordon's board is tapped" geometry={taps.gears} position={[board.x, board.y, board.z]} visible={false} {...pegPress} />
      <mesh name="where Greta's board is tapped" geometry={taps.wires} position={[wired.x, wired.y, wired.z]} visible={false} {...sparkPress} />
      <mesh name="where Iris's court is tapped" geometry={taps.court} position={[court.x, court.y, court.z]} visible={false} {...mirrorPress} />
      <mesh name="where Pascal's machine is tapped" geometry={taps.belt} position={[boxes.x, boxes.y, boxes.z]} visible={false} {...sortPress} />
    </>
  );
}
