"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type * as THREE from "three";
import { digGlow } from "@/game/logic/diggerDig";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import { SAND_PILE, TRUCK } from "@/game/world/town/layout";
import { spawnBurst } from "../../effects/particleBus";
import { propMaterial } from "../../lib/materials";
import { beside } from "../../lib/solids";
import { GOLD, gameOn, haloPulse, newHaloMaterial } from "../canyon/inPlay";
import { popScale } from "../canyon/playKit";
import { SANDS } from "./palette";
import { buildSandPile, buildTruck, buildTruckBoard, buildTruckLoad, CRATE, TRUCK_BOARD, TRUCK_SIZE, truckBoxSpot } from "./pieces";
import { backsOut, shapesOf, shownLoad, truckAway } from "./playKit";

/** How many boxes the truck that waits in the quarry between games has. */
const AT_REST = 3;

/** How long a new truck takes to pop up in the place of the one that drove away. */
const COMES = 0.45;

/** A puff of the builders' pale sand, from a box as it fills. */
const PUFF = [SANDS.light, SANDS.shade, SANDS.light] as const;

/** The halo round the pile or the truck lit up to help: how high over the ground its middle is, and its size across and up. */
const HALOS = { pile: { up: 0.8, size: [6.4, 3.4] }, truck: { up: 0.9, size: [5.4, 3.2] } } as const;

/**
 * The quarry: the sand pile and the truck beside it, which stand there
 * whether a game is on or not (what stops Milo at them is among the town's
 * solids). While Digger Dig is on the truck has the boxes the game deals it,
 * the sand in those that are full, and its number on a board; a full truck
 * drives off, never through the digger, and the next pops up in its place;
 * and the pile or the truck is haloed while the way is lit up to help.
 */
export function DigPieces() {
  const pile = useMemo(() => buildSandPile(), []);
  const trucks = useMemo(() => shapesOf(buildTruck), []);
  const loads = useMemo(() => shapesOf(buildTruckLoad), []);
  const boards = useMemo(() => shapesOf(buildTruckBoard), []);
  const halo = useMemo(() => newHaloMaterial(), []);
  useEffect(
    () => () => {
      pile.dispose();
      trucks.dispose();
      loads.dispose();
      boards.dispose();
      halo.dispose();
    },
    [pile, trucks, loads, boards, halo],
  );

  const group = useRef<THREE.Group>(null);
  const truck = useRef<THREE.Mesh>(null);
  const load = useRef<THREE.Mesh>(null);
  const board = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.Sprite>(null);
  const held = useRef({
    /** The boxes on the truck that is drawn: the last one played with stays in the quarry afterwards. */
    boxes: AT_REST,
    /** How many boxes were drawn full last frame, and on which truck: one more is a puff of sand. */
    shown: 0,
    asked: -1,
    /** When the truck that is there now came, and whether it backs out, as the digger stood when it was full. */
    came: -10,
    back: false,
  });

  useEffect(
    () =>
      gameEvents.on("activity-event", (activity) => {
        if (activity.game !== "digging") return;
        const { event } = activity;
        if (event.type === "ask" && !event.first) held.current.came = runtime.time;
        // Gold over a truck that has just been filled.
        if (event.type === "full") spawnBurst({ x: TRUCK.x, y: TRUCK.y + TRUCK_SIZE.roof + 0.4, z: TRUCK.z, count: 16, colors: GOLD, speed: 2.6, lift: 2.4, gravity: 5, life: 0.9, size: 0.2 });
      }),
    [],
  );

  useFrame(() => {
    const h = held.current;
    const game = gameOn("digging");
    const now = runtime.time;

    let full = 0;
    let along = 0;
    let scale = 1;
    if (game) {
      h.boxes = game.truck.boxes;
      full = shownLoad(game.truck, game.bucket, game.busy - game.played);
      if (game.truck.leaving === null) h.back = backsOut(game.kart, TRUCK);
      const away = truckAway(game.truck.leaving === null ? null : game.played - game.truck.leaving, h.back);
      along = away.along;
      scale = away.scale * popScale(now - h.came, COMES);
      // A puff of sand from a box as it fills.
      if (h.asked === game.asked && full > h.shown) {
        const [x, y, z] = truckBoxSpot(game.truck.boxes, full - 1);
        const spot = beside(TRUCK, x, z);
        spawnBurst({ x: spot.x, y: TRUCK.y + y + CRATE.high, z: spot.z, count: 8, colors: PUFF, speed: 1.2, lift: 1.4, gravity: 6, life: 0.5, size: 0.16 });
      }
      h.shown = full;
      h.asked = game.asked;
    } else {
      h.shown = 0;
      h.asked = -1;
      h.came = -10;
    }

    // The truck, driving off along its own heading once it is full, or backing out.
    if (group.current) {
      const at = beside(TRUCK, 0, along);
      group.current.position.set(at.x, TRUCK.y, at.z);
      group.current.scale.setScalar(Math.max(scale, 1e-4));
      group.current.visible = scale > 0.01;
    }
    if (truck.current) truck.current.geometry = trucks.of(h.boxes);
    if (load.current) {
      load.current.visible = full > 0;
      if (full > 0) load.current.geometry = loads.of(h.boxes, full);
    }
    if (board.current) {
      board.current.visible = game !== null;
      if (game) board.current.geometry = boards.of(String(h.boxes));
    }

    const lit = game ? digGlow(game) : null;
    if (glow.current) {
      glow.current.visible = lit !== null;
      if (lit) {
        const { bright, size } = haloPulse(now);
        const place = lit === "pile" ? SAND_PILE : TRUCK;
        glow.current.material.opacity = bright;
        glow.current.position.set(place.x, place.y + HALOS[lit].up, place.z);
        glow.current.scale.set(HALOS[lit].size[0] * size, HALOS[lit].size[1] * size, 1);
      }
    }
  });

  return (
    <>
      <mesh name="the sand pile" geometry={pile} material={propMaterial} position={[SAND_PILE.x, SAND_PILE.y, SAND_PILE.z]} castShadow receiveShadow />
      <group ref={group} position={[TRUCK.x, TRUCK.y, TRUCK.z]} rotation={[0, TRUCK.yaw, 0]}>
        <mesh name="the truck" ref={truck} geometry={trucks.of(AT_REST)} material={propMaterial} castShadow receiveShadow />
        <mesh name="the sand in the truck's boxes" ref={load} material={propMaterial} visible={false} />
        <mesh name="the truck's number" ref={board} material={propMaterial} position={[TRUCK_BOARD.x, TRUCK_SIZE.bed, TRUCK_BOARD.z]} visible={false} castShadow />
      </group>
      <sprite ref={glow} material={halo} visible={false} renderOrder={2} />
    </>
  );
}
