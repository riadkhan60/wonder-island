"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { angleDelta, clamp } from "@/game/core/math";
import { houseLook } from "@/game/logic/parcelPost";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import { MAILBOXES } from "@/game/world/canyon/layout";
import type { CompassPoint } from "@/game/world/compass";
import type { Point3 } from "@/game/world/types";
import { spawnBurst } from "../../effects/particleBus";
import { solidMaterial } from "../../lib/materials";
import type { Place } from "../peaks/rides";
import { drivingView } from "./drivingView";
import { CONFETTI, GOLD, gameOn } from "./inPlay";
import { PARCEL_ON_KART, buildParcel } from "./pieces";
import { PARCEL_HOP, besideMailbox, parcelHop } from "./playKit";

/** Where a parcel is left at each mailbox. */
const LEFT = MAILBOXES.map((box) => besideMailbox(box));

/** The beam of gold light over the mailbox lit up to help: how tall and wide it is, its colour, how bright it is, and how fast it pulses. */
const BEAM = { height: 9, radius: 0.55, colour: "#ffe066", bright: 0.42, pulse: 3 } as const;

/** How high over the foot of its post a mailbox's top is, give or take: where sparkles burst from it. */
const MAILBOX_TOP = 1.3;

/** A soft gold fading upwards, drawn once on a small canvas, for the beam over a lit mailbox. */
function beamTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 64;
  const context = canvas.getContext("2d")!;
  const gradient = context.createLinearGradient(0, canvas.height, 0, 0);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.55, "rgba(255,255,255,0.35)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const turnOfKart = new THREE.Euler(0, 0, 0, "YXZ");

/** Where the foot of the parcel riding on a kart is, in the world. */
function carriedSpot(kart: Place): Point3 {
  const { x, y, z } = new THREE.Vector3(...PARCEL_ON_KART).applyEuler(turnOfKart.set(kart.pitch, kart.yaw, kart.roll, "YXZ"));
  return { x: kart.x + x, y: kart.y + y, z: kart.z + z };
}

/** A parcel on its way from the kart to its mailbox: where it set off from, when, and the way it was turned. */
interface Hop {
  from: Point3;
  at: number;
  yaw: number;
}

/**
 * Parcel Post's pieces while it is on: the parcel riding on the back of
 * Milo's kart, each parcel delivered hopping from the kart to the ground in
 * front of its mailbox in a burst of confetti and staying there, and a beam
 * of gold light over the mailbox lit up to help. The arrow that shows the way
 * to it is on Humphrey's card, where nothing on the screen can cover it.
 */
export function PostPieces() {
  const parcel = useMemo(() => buildParcel(), []);
  const beam = useMemo(() => new THREE.CylinderGeometry(BEAM.radius, BEAM.radius, BEAM.height, 20, 1, true).translate(0, BEAM.height / 2, 0), []);
  const beamLook = useMemo(() => {
    const material = new THREE.MeshBasicMaterial({ map: beamTexture(), color: BEAM.colour, transparent: true, opacity: BEAM.bright, depthWrite: false, side: THREE.DoubleSide, fog: false });
    material.name = "mailbox-beam";
    return material;
  }, []);
  useEffect(
    () => () => {
      parcel.dispose();
      beam.dispose();
      beamLook.map?.dispose();
      beamLook.dispose();
    },
    [parcel, beam, beamLook],
  );

  const root = useRef<THREE.Group>(null);
  const carried = useRef<THREE.Group>(null);
  const left = useRef<(THREE.Mesh | null)[]>([]);
  const light = useRef<THREE.Mesh>(null);
  const held = useRef({
    on: false,
    /** Houses just delivered to, to hop their parcels on the next frame, and the parcels on their way. */
    delivered: [] as CompassPoint[],
    hops: new Map<number, Hop>(),
    /** The mailbox lit up last frame, or -1. */
    lit: -1,
  });

  useEffect(
    () =>
      gameEvents.on("activity-event", (activity) => {
        if (activity.game !== "parcels") return;
        const { event } = activity;
        if (event.type === "delivered") held.current.delivered.push(event.house);
      }),
    [],
  );

  useFrame(() => {
    const h = held.current;
    const game = gameOn("parcels");
    if (root.current) root.current.visible = game !== null;
    if (!game) {
      if (h.on) {
        h.on = false;
        h.delivered.length = 0;
        h.hops.clear();
        h.lit = -1;
      }
      return;
    }
    h.on = true;
    const now = runtime.time;
    const kart = drivingView.karts[0]?.place ?? null;

    // --- The parcel riding on the kart, while there is one to take. ---
    const rider = carried.current;
    if (rider) {
      rider.visible = kart !== null && game.phase === "drive";
      if (kart) {
        rider.position.set(kart.x, kart.y, kart.z);
        rider.rotation.set(kart.pitch, kart.yaw, kart.roll, "YXZ");
      }
    }

    // --- Each parcel delivered hops off the kart to its mailbox, and stays there. ---
    for (const house of h.delivered) {
      const index = MAILBOXES.findIndex((box) => box.point === house);
      if (index < 0) continue;
      h.hops.set(index, { from: kart ? carriedSpot(kart) : LEFT[index], at: now, yaw: kart?.yaw ?? LEFT[index].yaw });
    }
    h.delivered.length = 0;
    MAILBOXES.forEach((box, index) => {
      const mesh = left.current[index];
      if (!mesh) return;
      const hop = h.hops.get(index);
      mesh.visible = hop !== undefined || houseLook(game, box.point) === "done";
      if (!mesh.visible) return;
      const spot = LEFT[index];
      if (!hop) {
        mesh.position.set(spot.x, spot.y, spot.z);
        mesh.rotation.set(0, spot.yaw, 0);
        return;
      }
      const share = (now - hop.at) / PARCEL_HOP.time;
      parcelHop(hop.from, spot, share, mesh.position);
      mesh.rotation.set(0, hop.yaw + angleDelta(hop.yaw, spot.yaw) * clamp(share, 0, 1), 0);
      if (share >= 1) {
        h.hops.delete(index);
        spawnBurst({ x: spot.x, y: spot.y + 0.3, z: spot.z, count: 26, colors: CONFETTI, speed: 3, lift: 1.6, gravity: 2.8, life: 1.3, size: 0.24 });
      }
    });

    // --- The beam of light over the mailbox lit up to help, twinkling as it lights. ---
    const lit = MAILBOXES.findIndex((box) => houseLook(game, box.point) === "glow");
    const beamMesh = light.current;
    if (beamMesh) {
      beamMesh.visible = lit >= 0;
      if (lit >= 0) beamMesh.position.set(MAILBOXES[lit].x, MAILBOXES[lit].y, MAILBOXES[lit].z);
      (beamMesh.material as THREE.MeshBasicMaterial).opacity = BEAM.bright * (0.7 + 0.3 * Math.sin(now * BEAM.pulse));
    }
    if (lit >= 0 && lit !== h.lit) spawnBurst({ x: MAILBOXES[lit].x, y: MAILBOXES[lit].y + MAILBOX_TOP, z: MAILBOXES[lit].z, count: 12, colors: GOLD, speed: 1.6, lift: 1, gravity: 1.2, life: 1, size: 0.18 });
    h.lit = lit;
  });

  return (
    <group ref={root} name="parcel post" visible={false}>
      <group ref={carried}>
        <mesh geometry={parcel} material={solidMaterial} position={PARCEL_ON_KART} castShadow />
      </group>
      {MAILBOXES.map((box, index) => (
        <mesh
          key={box.point}
          ref={(mesh) => {
            left.current[index] = mesh;
          }}
          geometry={parcel}
          material={solidMaterial}
          visible={false}
          castShadow
        />
      ))}
      <mesh ref={light} geometry={beam} material={beamLook} visible={false} renderOrder={2} />
    </group>
  );
}
