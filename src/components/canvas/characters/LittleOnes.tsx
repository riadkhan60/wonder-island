"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { PLAYER } from "@/game/config/player";
import { clamp, dampAngle, expDamp } from "@/game/core/math";
import { isAloft } from "@/game/logic/aloft";
import { cloudSpot, following, glideDown, restingSpot, ridesAlong, sailingSpot, sailOn, swimHeight, waitingSpot, type Following } from "@/game/logic/family";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { DETAIL_TOLERANCE, sightScale, type Sight } from "../lib/detail";
import { solidMaterial } from "../lib/materials";
import { useSceneWorld } from "../lib/sceneWorld";
import { useQuality } from "../lib/useQuality";
import { farLevel, useFarShapes } from "./farShapes";
import { getLittleOneGeometry } from "./friendParts";
import { HANG_TIME, hangingAt } from "./hanging";

/** A little faster than Milo can run, so they always catch up. */
const MAX_SPEED = 8;
/** How close the first little one follows Milo, and how close the others follow each other. */
const FOLLOW_MILO = 1.25;
const FOLLOW_SIBLING = 0.85;
/** Further away than this (after Milo is whisked to a play mat, say) they simply reappear beside him. */
const CATCH_UP_DISTANCE = 24;
/** Little ones notice Milo and start hopping when he is this close. */
const NOTICE_RANGE = 9;
/** Under the sea, the first in line swims this far above Milo's feet: level with his tummy. */
const BESIDE_MILO = 0.25;
/** One that sails lies on its tummy, its head this far forward; and it rocks a little on the air. */
const BELLY_DOWN = 1.28;
const ROCKS = { up: 0.07, side: 0.06, pace: 1.7 } as const;

interface LittleState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** 0 standing .. 1 waddling flat out. */
  pace: number;
  placed: boolean;
  offset: number;
  /** Of a kind that hangs: how far up to its rail it is, from 0 on the ground to 1 hanging. */
  up: number;
  /** Of a kind that sails behind Milo when he is up in the air: how far it has stretched out to do so, and how far it leans to the right. */
  sails: number;
  lean: number;
  /** How simply it is drawn: 0 as it is made, more the further off it is (see `farShapes`). */
  level: number;
}

/**
 * The little ones of this world's rescue: Dottie's ducklings, or Penny's
 * chicks. Each waits at its hiding place until Milo finds it, then waddles
 * after him in a line, and finally settles down beside its mum, or in the
 * nest if there is one. Under the sea they swim instead: level with whoever
 * they follow, so the line rises with Milo when he swims up. Where he flies
 * they stretch out and sail behind him like geese, and sit round him on a cloud.
 */
export function LittleOnes() {
  const world = useSceneWorld();
  const { littleOnes, kind } = world.mission;
  const seaLevel = world.config.seaLevel;
  const swim = world.swim;
  const geometry = getLittleOneGeometry(kind);
  const { tier } = useQuality();
  const far = useFarShapes("littleOne", () => [[kind, () => geometry]]);
  const sight = useRef<Sight>({ scale: 1, tolerance: 1 });
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const little = useRef<LittleState[]>(
    littleOnes.map((d, i) => ({ x: d.x, y: d.y, z: d.z, yaw: i * 2.1, pace: 0, placed: false, offset: i * 1.9, up: 0, sails: 0, lean: 0, level: 0 })),
  );
  /** How they came along last frame, and where Milo was then. */
  const flock = useRef<{ how: Following; milo: { x: number; y: number; z: number } }>({ how: "walk", milo: { x: 0, y: 0, z: 0 } });

  useFrame(({ camera, gl }, rawDelta) => {
    sight.current.scale = sightScale(gl.domElement.height, (camera as THREE.PerspectiveCamera).fov);
    sight.current.tolerance = DETAIL_TOLERANCE[tier];
    const shapes = far.current.get(kind) ?? [];
    const dt = Math.min(rawDelta, 0.1);
    const game = useGameStore.getState();
    const progress = useProgressStore.getState().progress[world.id];
    const followers = progress.found;
    const home = world.npc(world.mission.host);
    const view = runtime.view;
    const lead = runtime.lifted?.waits ?? runtime.waitAt ?? view;
    const t = runtime.time;
    // Nobody is found from high up in the air.
    const aloft = isAloft(world, runtime.player);
    // Up in the balloon he is only away for a moment, and they stay on their feet.
    const how = runtime.lifted ? "walk" : following(world, runtime.player, flock.current.how);
    const was = flock.current.milo;
    const moved = { x: view.x - was.x, y: view.y - was.y, z: view.z - was.z };
    flock.current = { how, milo: { x: view.x, y: view.y, z: view.z } };

    for (let i = 0; i < littleOnes.length; i++) {
      const spec = littleOnes[i];
      const d = little.current[i];
      const mesh = meshes.current[i];
      if (!mesh) continue;

      const order = followers.indexOf(spec.id);
      const mode = progress.mission === "complete" ? "home" : order >= 0 ? "following" : "hiding";
      const inRow = waitingSpot(runtime.waitAt, order);
      // Home with their mum, they ride in her kart while everyone races.
      mesh.visible = !ridesAlong(mode, runtime);
      d.level = farLevel("littleOne", shapes.length, camera.position.distanceTo(mesh.position), sight.current, d.level);
      mesh.geometry = d.level > 0 ? shapes[d.level - 1] : geometry;

      // --- Where does this little one want to be? ---
      let targetX: number;
      let targetZ: number;
      let leaderY = -Infinity;
      let keepBack = 0.05;
      if (mode === "hiding") {
        targetX = spec.x;
        targetZ = spec.z;
      } else if (mode === "home") {
        const spot = restingSpot(world.mission, home, i);
        targetX = spot.x;
        targetZ = spot.z;
      } else if (how === "sail") {
        const spot = sailingSpot(order, { x: view.x, y: view.y, z: view.z, yaw: runtime.player.yaw });
        const under = Math.max(world.groundHeight(d.x, d.z), world.propHeight(d.x, d.z), seaLevel);
        const away = Math.hypot(spot.x - d.x, spot.z - d.z);
        if (!d.placed || away > CATCH_UP_DISTANCE) Object.assign(d, spot, { yaw: runtime.player.yaw, placed: true });
        else sailOn(d, { ...spot, yaw: runtime.player.yaw }, moved, under, dt);
        d.pace = 0;
        const rocks = d.offset + t * ROCKS.pace;
        mesh.position.set(d.x, d.y + Math.sin(rocks) * ROCKS.up, d.z);
        mesh.rotation.set(BELLY_DOWN * d.sails, d.yaw, d.lean + Math.sin(rocks * 0.7) * ROCKS.side, "YZX");
        continue;
      } else if (how !== "walk") {
        const spot = cloudSpot(how, order, view);
        targetX = spot.x;
        targetZ = spot.z;
        leaderY = how.y;
      } else if (inRow) {
        targetX = inRow.x;
        targetZ = inRow.z;
        leaderY = lead.y;
      } else if (order === 0) {
        targetX = lead.x;
        targetZ = lead.z;
        leaderY = lead.y;
        keepBack = FOLLOW_MILO;
      } else {
        const leader = little.current[littleOnes.findIndex((other) => other.id === followers[order - 1])];
        targetX = leader.x;
        targetZ = leader.z;
        leaderY = leader.y;
        keepBack = FOLLOW_SIBLING;
      }

      // --- Waddle there ---
      let dx = targetX - d.x;
      let dz = targetZ - d.z;
      let gap = Math.hypot(dx, dz);
      const appearing = !d.placed || gap > CATCH_UP_DISTANCE;
      if (appearing) {
        // Appear in place: at the hiding spot, at home, or just behind whoever they follow.
        const behind = mode === "following" ? keepBack : 0;
        d.x = targetX - Math.sin(runtime.player.yaw) * behind * (order + 1);
        d.z = targetZ - Math.cos(runtime.player.yaw) * behind * (order + 1);
        d.y = mode === "following" && how !== "walk" && how !== "sail" ? how.y : Math.max(world.groundHeight(d.x, d.z), seaLevel - 0.1);
        d.placed = true;
        dx = targetX - d.x;
        dz = targetZ - d.z;
        gap = Math.hypot(dx, dz);
      }

      let speed = 0;
      if (gap > keepBack + 0.02) {
        speed = Math.min(MAX_SPEED, (gap - keepBack) * 5 + 0.5);
        const step = Math.min(gap - keepBack, speed * dt);
        d.x += (dx / gap) * step;
        d.z += (dz / gap) * step;
        d.yaw = dampAngle(d.yaw, Math.atan2(dx, dz), 12, dt);
      } else {
        // Nothing to chase: look at Milo if he is near, otherwise at mum.
        const toMiloX = view.x - d.x;
        const toMiloZ = view.z - d.z;
        if (mode === "home" && d.up === 0) {
          d.yaw = dampAngle(d.yaw, Math.atan2(home.x - d.x, home.z - d.z) + Math.sin(t * 0.7 + d.offset) * 0.5, 3, dt);
        } else if (mode !== "home" && Math.hypot(toMiloX, toMiloZ) < NOTICE_RANGE) {
          d.yaw = dampAngle(d.yaw, Math.atan2(toMiloX, toMiloZ), 6, dt);
        }
      }
      d.pace = expDamp(d.pace, clamp(speed / 3, 0, 1), 12, dt);

      // --- Stand on the ground, a bridge or a step; float on water; swim under the sea ---
      const ground = world.groundHeight(d.x, d.z);
      const prop = world.propHeight(d.x, d.z);
      const onProp = prop > ground && leaderY > prop - 0.7;
      const onCloud = mode === "following" && how !== "walk" && how !== "sail";
      const floor = onCloud ? how.y : Math.max(onProp ? prop : ground, seaLevel - 0.1);
      const swimming = !onCloud && !onProp && ground < seaLevel - 0.1;
      if (d.sails > 0) {
        glideDown(d, floor, dt);
      } else if (swim) {
        const leader = mode === "following" ? leaderY + (order === 0 ? BESIDE_MILO : 0) : null;
        const height = swimHeight(floor, leader, swim.ceiling);
        d.y = appearing ? height : expDamp(d.y, height, 4, dt);
      } else {
        d.y = expDamp(d.y, floor, 14, dt);
      }

      // --- Has Milo found this one? ---
      const toMilo = Math.hypot(runtime.player.x - d.x, runtime.player.z - d.z);
      if (mode === "hiding" && game.phase === "playing" && toMilo < PLAYER.littleOneFindRadius && !aloft) {
        game.findLittleOne(spec.id);
      }

      // --- At home on a rail: up to it, over, and hang there swaying ---
      const { hang } = world.mission;
      if (mode !== "home" || hang === undefined) d.up = 0;
      else if (appearing) d.up = 1;
      else if (d.up > 0 || gap < 0.1) d.up = Math.min(1, d.up + dt / HANG_TIME);
      if (hang !== undefined && d.up > 0) {
        const { y, tip, yaw } = hangingAt(d.up, floor, hang, t, d.offset);
        d.yaw = dampAngle(d.yaw, yaw, 8, dt);
        mesh.position.set(d.x, y, d.z);
        mesh.rotation.set(tip, d.yaw, 0);
        continue;
      }

      // --- Draw: waddle, paddle, swim, or hop with excitement ---
      const excited = mode === "hiding" && toMilo < NOTICE_RANGE && game.phase !== "menu" ? 1 : 0;
      if (swim) {
        // Upright like their dad, leaning into the way they swim, and bobbing for joy when Milo comes.
        const bob = Math.sin(t * 2.4 + d.offset) * 0.05 + Math.max(0, Math.sin(t * 7 + d.offset)) * 0.14 * excited * (1 - d.pace);
        mesh.position.set(d.x, d.y + bob, d.z);
        mesh.rotation.set(0.28 * d.pace, d.yaw, Math.sin(t * 1.7 + d.offset) * 0.06);
        continue;
      }
      const waddle = Math.sin(t * 15 + d.offset);
      const hop =
        Math.abs(waddle) * 0.05 * d.pace +
        Math.max(0, Math.sin(t * 9 + d.offset)) * 0.16 * excited * (1 - d.pace) +
        (mode === "home" ? Math.max(0, Math.sin(t * 2.2 + d.offset * 2)) * 0.03 : 0);
      const bobbing = swimming ? Math.sin(t * 2.4 + d.offset) * 0.03 : 0;
      mesh.position.set(d.x, d.y + (swimming ? bobbing : hop), d.z);
      // On their way down from the air they draw themselves up again, and only then do they waddle.
      const feet = 1 - d.sails;
      mesh.rotation.set(BELLY_DOWN * d.sails + (swimming ? 0 : -0.12 * d.pace * feet), d.yaw, d.lean + waddle * 0.2 * d.pace * feet, d.sails > 0 ? "YZX" : "YXZ");
    }
  });

  return (
    <>
      {littleOnes.map((spec, i) => (
        <mesh
          key={spec.id}
          ref={(mesh) => {
            meshes.current[i] = mesh;
          }}
          geometry={geometry}
          material={solidMaterial}
          position={[spec.x, spec.y, spec.z]}
          rotation-order="YXZ"
          castShadow
        />
      ))}
    </>
  );
}
