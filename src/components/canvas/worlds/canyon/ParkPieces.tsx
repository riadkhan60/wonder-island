"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { CANYON_PARK } from "@/game/logic/canyonDriving";
import { bayLook } from "@/game/logic/parkIt";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import { BAY_SIGNS } from "@/game/world/canyon/layout";
import { spawnBurst } from "../../effects/particleBus";
import { dress } from "../../lib/look";
import { propMaterial, solidMaterial } from "../../lib/materials";
import { BAY_BOARD } from "./furniture";
import { GOLD, gameOn, haloPulse, newHaloMaterial } from "./inPlay";
import { bayFloorSpot } from "./pieces";
import { boardKit, pieceLook } from "./playKit";

/** The paint on the floors of the bays: lit as the road it lies on is, and pulled towards the camera just as the road is, so that it lies over the road and never flickers. */
const floorPaint = dress(solidMaterial.clone(), "paint");
floorPaint.name = "bay floors";
floorPaint.polygonOffset = true;
floorPaint.polygonOffsetFactor = -1;
floorPaint.polygonOffsetUnits = -1;

/** How big the halo round the sign of the bay lit up to help is, across and up. */
const HALO_SIZE = [BAY_BOARD.width * 2.2, BAY_BOARD.height * 2.4] as const;

/** Where the middle of a bay's sign is, in the world. */
function signMiddle(bay: number): { x: number; y: number; z: number } {
  const sign = BAY_SIGNS[bay];
  return { x: sign.x, y: sign.y + BAY_BOARD.middle, z: sign.z };
}

/**
 * Park It!'s pieces while it is on: on the sign at the back of each bay, and
 * painted big on its floor, the number it is parked at for (faded to grey once
 * it has been tried, lit up in gold to help, with a halo round its sign); and
 * a burst of gold sparkles over the sign of a bay parked in right.
 */
export function ParkPieces() {
  const kit = useMemo(() => boardKit(), []);
  const halo = useMemo(() => newHaloMaterial(), []);
  useEffect(
    () => () => {
      kit.dispose();
      halo.dispose();
    },
    [kit, halo],
  );

  const root = useRef<THREE.Group>(null);
  const numbers = useRef<(THREE.Mesh | null)[]>([]);
  const floors = useRef<(THREE.Mesh | null)[]>([]);
  const glow = useRef<THREE.Sprite>(null);
  const held = useRef({
    on: false,
    /** Bays just parked in right, to sparkle on the next frame. */
    parked: [] as number[],
    /** The bay lit up last frame, or -1. */
    lit: -1,
  });

  useEffect(
    () =>
      gameEvents.on("activity-event", (activity) => {
        if (activity.game !== "parking") return;
        const { event } = activity;
        if (event.type === "parked") held.current.parked.push(event.bay);
      }),
    [],
  );

  useFrame(() => {
    const h = held.current;
    const game = gameOn("parking");
    if (root.current) root.current.visible = game !== null;
    if (!game) {
      if (h.on) {
        h.on = false;
        kit.dispose();
        h.parked.length = 0;
        h.lit = -1;
      }
      return;
    }
    h.on = true;
    const now = runtime.time;

    let lit = -1;
    BAY_SIGNS.forEach((_, bay) => {
      const look = bayLook(game, bay);
      if (look === "glow") lit = bay;
      const text = String(game.shown[bay]);
      const mesh = numbers.current[bay];
      if (mesh) mesh.geometry = kit.bay(text, pieceLook(look));
      const floor = floors.current[bay];
      if (floor) floor.geometry = kit.floor(text, pieceLook(look));
    });
    const { bright, size } = haloPulse(now);
    if (glow.current) {
      glow.current.visible = lit >= 0;
      glow.current.material.opacity = bright;
      if (lit >= 0) {
        const middle = signMiddle(lit);
        glow.current.position.set(middle.x, middle.y, middle.z);
        glow.current.scale.set(HALO_SIZE[0] * size, HALO_SIZE[1] * size, 1);
      }
    }
    if (lit >= 0 && lit !== h.lit) spawnBurst({ ...signMiddle(lit), count: 8, colors: GOLD, speed: 1.2, lift: 0.6, gravity: 1, life: 0.9, size: 0.16 });
    h.lit = lit;

    for (const bay of h.parked) spawnBurst({ ...signMiddle(bay), count: 20, colors: GOLD, speed: 2.6, lift: 1.2, gravity: 3, life: 1, size: 0.22 });
    h.parked.length = 0;
  });

  return (
    <group ref={root} name="park it" visible={false}>
      {BAY_SIGNS.map((sign, bay) => (
        <mesh
          key={sign.bay}
          ref={(mesh) => {
            numbers.current[bay] = mesh;
          }}
          position={[sign.x, sign.y, sign.z]}
          rotation={[0, sign.yaw, 0]}
          material={propMaterial}
        />
      ))}
      {CANYON_PARK.bays.map((_, bay) => {
        const spot = bayFloorSpot(bay);
        return (
          <mesh
            key={`floor ${bay}`}
            ref={(mesh) => {
              floors.current[bay] = mesh;
            }}
            position={[spot.x, spot.y, spot.z]}
            rotation={[0, spot.yaw, 0]}
            material={floorPaint}
            receiveShadow
          />
        );
      })}
      <sprite ref={glow} material={halo} visible={false} renderOrder={2} />
    </group>
  );
}
