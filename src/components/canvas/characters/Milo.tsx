"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { PLAYER } from "@/game/config/player";
import { clamp, dampAngle, expDamp, lerp, smoothstep } from "@/game/core/math";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { carried, runtime } from "@/game/state/runtime";
import { getGlassMaterial, solidMaterial } from "../lib/materials";
import { useSceneWorld } from "../lib/sceneWorld";
import { HELMET, getHelmetParts } from "./miloHelmet";
import { CHUTE_ARMS, MILO_RIG, getMiloParts } from "./miloParts";
import { blendHeld, heldPose, newHeldPose, type HeldKind } from "./miloRide";
import { HEAD_STEADY, strokeAt, swimArm, swimLean } from "./miloSwim";

const CHEER_SECONDS = 0.95;
const BLINK_SECONDS = 0.13;

/**
 * Milo's body and all of his animation. Nothing here is key-framed: every
 * pose is worked out each frame from how Milo is moving, so walking, running,
 * jumping, landing and swimming always blend smoothly into each other. Under
 * his parachute he holds on to it with both paws, and under the sea he wears
 * his bubble helmet. When the game carries him (on his sled,
 * on Skye's back, up the climbing rock) he sits, rides or climbs instead.
 */
export function Milo() {
  const world = useSceneWorld();
  const { spawn } = world;
  const swims = world.swim !== undefined;
  const parts = getMiloParts();
  const helmet = getHelmetParts();
  const glass = getGlassMaterial();
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Mesh>(null);
  const earLeft = useRef<THREE.Mesh>(null);
  const earRight = useRef<THREE.Mesh>(null);
  const armLeft = useRef<THREE.Mesh>(null);
  const armRight = useRef<THREE.Mesh>(null);
  const footLeft = useRef<THREE.Mesh>(null);
  const footRight = useRef<THREE.Mesh>(null);

  const pose = useRef({
    yaw: spawn.yaw,
    /** 0 standing still .. 1 walking. */
    move: 0,
    /** 0 walking .. 1 running flat out. */
    run: 0,
    /** 0 on the ground .. 1 in the air. */
    air: 0,
    /** 0 on the ground .. 1 swimming, in a world under the sea. */
    swim: 0,
    /** 0 without his parachute .. 1 hanging under it. */
    chute: 0,
    cheerAt: -10,
    blinkAt: 1.5,
  });
  /** How he holds himself while he is carried, blended towards the pose he is carried in; and how much of it shows. */
  const held = useRef({ pose: newHeldPose(), target: newHeldPose(), weight: 0, carried: false });

  useEffect(() => {
    const cheer = () => {
      pose.current.cheerAt = runtime.time;
    };
    const unsubscribe = [
      gameEvents.on("star-collected", cheer),
      gameEvents.on("little-one-found", cheer),
      gameEvents.on("rescue-complete", cheer),
      gameEvents.on("minigame-round-complete", cheer),
      gameEvents.on("minigame-result", ({ result }) => {
        if (result === "correct") cheer();
      }),
    ];
    return () => unsubscribe.forEach((off) => off());
  }, []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.1);
    const p = runtime.player;
    const t = runtime.time;
    const a = pose.current;
    // He cheers on for as long as the party at the end of a round on a mat lasts.
    if (t - a.cheerAt > CHEER_SECONDS && useGameStore.getState().minigame?.party) a.cheerAt = t;
    if (
      !root.current ||
      !body.current ||
      !head.current ||
      !eyes.current ||
      !earLeft.current ||
      !earRight.current ||
      !armLeft.current ||
      !armRight.current ||
      !footLeft.current ||
      !footRight.current
    ) {
      return;
    }

    // --- Blend weights ---
    a.yaw = dampAngle(a.yaw, p.yaw, 16, dt);
    a.move = expDamp(a.move, p.grounded ? clamp(p.speed / PLAYER.walkSpeed, 0, 1) : 0, 10, dt);
    const running = clamp((p.speed - PLAYER.walkSpeed) / (PLAYER.runSpeed - PLAYER.walkSpeed), 0, 1);
    if (p.grounded) a.run = expDamp(a.run, running, 8, dt);
    a.air = expDamp(a.air, p.grounded ? 0 : 1, p.grounded ? 16 : 22, dt);
    // Under the sea, off the ground is swimming, which has a pose of its own instead of a jump's.
    a.swim = expDamp(a.swim, swims && !p.grounded ? 1 : 0, p.grounded ? 12 : 5, dt);
    const swim = a.swim;
    const air = a.air * (1 - swim);
    a.chute = expDamp(a.chute, p.chute ? 1 : 0, 12, dt);
    const hangs = a.chute;
    const idle = 1 - a.move;

    // --- Walk cycle: one footfall every half turn ---
    const cycle = p.stride * Math.PI;
    const swing = Math.cos(cycle);
    const lift = Math.sin(cycle);
    const bob = Math.abs(lift);

    // --- Cheering: a happy spin with both arms up ---
    const cheer = clamp((t - a.cheerAt) / CHEER_SECONDS, 0, 1);
    const cheering = cheer > 0 && cheer < 1;
    const cheerArc = cheering ? Math.sin(cheer * Math.PI) : 0;
    const cheerSpin = cheering ? smoothstep(0, 1, cheer) * Math.PI * 2 : 0;

    // --- Carried: sitting on his sled, riding on Skye, holding on to the rock ---
    const carry = carried();
    const h = held.current;
    const kind: HeldKind | null = carry && carry.pose !== "stand" ? carry.pose : null;
    // His turn comes straight from whatever carries him, so he never lags behind his sled or Skye.
    if (carry) a.yaw = carry.yaw;
    if (carry && kind) {
      heldPose(kind, carry.grips, { steer: carry.steer, speed: carry.speed, time: t, cheer: cheerArc }, h.target);
      // Just picked up, he is in the pose at once; from one way of being carried to the next, he moves smoothly.
      blendHeld(h.pose, h.target, h.carried && h.weight > 0.01 ? 1 - Math.exp(-14 * dt) : 1);
    }
    h.weight = !carry ? 0 : !h.carried ? (kind ? 1 : 0) : expDamp(h.weight, kind ? 1 : 0, 9, dt);
    h.carried = carry !== null;
    const w = h.weight;
    const hp = h.pose;

    // --- Swimming: a stroke of the arms with every paddle up, a kick of the feet, a slow drift ---
    const along = clamp(p.speed / PLAYER.runSpeed, 0, 1);
    // A push off the sand (or a ride up a vent) strokes just as a paddle does.
    const stroke = strokeAt(Math.min(p.sincePaddle, p.sinceJump));
    const wave = Math.sin(t * 1.7);
    const beat = Math.sin(t * 8.5);

    // --- Squash and stretch ---
    const rising = clamp(p.verticalSpeed / PLAYER.jumpSpeed, -1, 1);
    const landing = p.sinceLand < 0.45 ? Math.exp(-p.sinceLand * 11) * clamp(p.landImpact / 16, 0.3, 1) * 0.3 : 0;
    const stretch = a.air * clamp(p.verticalSpeed * 0.014, -0.05, 0.14) + cheerArc * 0.06;
    const breath = Math.sin(t * 2.3) * 0.014 * idle;
    const scaleY = 1 + stretch - landing + breath;
    const scaleXZ = 1 - stretch * 0.5 + landing * 0.65 - breath * 0.4;

    // Carried, he tips and leans with whatever carries him. A cheer is arms in the air, not a spin and a hop off his seat; nor does he spin in the strings of his parachute.
    root.current.rotation.y = a.yaw + cheerSpin * (1 - Math.max(w, hangs));
    root.current.rotation.x = carry ? carry.pitch : 0;
    root.current.rotation.z = carry ? carry.roll : 0;
    root.current.scale.setScalar(carry?.size ?? 1);

    const lean = a.move * (0.07 + 0.2 * a.run) + air * clamp(-p.verticalSpeed * 0.012, -0.12, 0.2) + swim * swimLean(along);
    body.current.position.y = lerp(bob * (0.045 + 0.055 * a.run) * a.move + cheerArc * 0.42 + swim * wave * 0.03, hp.bodyY, w);
    body.current.rotation.x = lerp(lean, hp.lean, w);
    body.current.rotation.z = lerp(lift * 0.045 * a.move, hp.tilt, w);
    body.current.scale.set(scaleXZ, scaleY, scaleXZ);

    // --- Head: stays level, and looks around when Milo has nothing to do ---
    head.current.rotation.x = lerp(-lean * HEAD_STEADY + Math.sin(t * 0.9) * 0.03 * idle - cheerArc * 0.18, hp.headPitch, w);
    head.current.rotation.y = lerp(Math.sin(t * 0.37) * 0.28 * idle * (1 - air), hp.headTurn, w);
    head.current.rotation.z = Math.sin(t * 0.61 + 1) * 0.045 * idle * (1 - w);

    // --- Eyes: blink now and then, and squint happily while cheering ---
    if (t > a.blinkAt + BLINK_SECONDS) a.blinkAt = t + 2.2 + Math.random() * 3.2;
    const blinking = t >= a.blinkAt && t <= a.blinkAt + BLINK_SECONDS;
    eyes.current.scale.y = blinking ? 0.12 : 1 - cheerArc * 0.6;

    // --- Ears: flop back with speed, trail behind in the air, float in the water ---
    const earBack =
      -0.12 -
      a.move * (0.22 + 0.42 * a.run) +
      Math.sin(cycle * 2 + 0.9) * 0.11 * a.move +
      air * (rising > 0 ? -0.55 * rising : -0.4 * rising) +
      landing * 1.6 +
      cheerArc * 0.12 +
      swim * (-0.35 * along - 0.3 * stroke + 0.1 * wave);
    const earSplay = 0.2 + 0.14 * a.run + air * 0.18 + landing * 0.8 + swim * (0.1 + 0.06 * Math.sin(t * 0.9));
    const twitch = t % 6.3 < 0.28 ? Math.max(0, Math.sin(t * 40)) * 0.22 * idle : 0;
    earLeft.current.rotation.set(lerp(earBack + Math.sin(t * 1.4) * 0.05 * idle, hp.earBack, w), 0, lerp(earSplay, hp.earSplay, w));
    earRight.current.rotation.set(lerp(earBack + Math.sin(t * 1.4 + 1.3) * 0.05 * idle, hp.earBack, w), 0, -lerp(earSplay + twitch, hp.earSplay, w));

    // --- Arms: swing opposite the feet, fly up in the air and when cheering, stroke in the water, hold on to a parachute ---
    const armSwing = swing * (0.55 + 0.45 * a.run) * a.move;
    const left = swimArm(-1, stroke, along, wave, beat);
    const right = swimArm(1, stroke, along, wave, beat);
    // In his bubble helmet Milo cheers with his arms out wide, so his paws stay outside the glass.
    const most = swims ? HELMET.armRaise : Infinity;
    const joy = Math.max(cheerArc, carry?.cheer ?? 0) * 2.35;
    const raiseLeft = Math.min(Math.max(lerp(air * 1.25, left.raise, swim), joy), most);
    const raiseRight = Math.min(Math.max(lerp(air * 1.25, right.raise, swim), joy), most);
    const swingLeft = lerp(lerp(armSwing - air * 0.3, left.swing, swim), CHUTE_ARMS.swing, hangs);
    const swingRight = lerp(lerp(-armSwing - air * 0.3, right.swing, swim), CHUTE_ARMS.swing, hangs);
    armLeft.current.rotation.set(lerp(swingLeft, hp.arms[0].x, w), 0, lerp(-lerp(0.3 + raiseLeft, CHUTE_ARMS.raise, hangs), hp.arms[0].z, w));
    armRight.current.rotation.set(lerp(swingRight, hp.arms[1].x, w), 0, lerp(lerp(0.3 + raiseRight, CHUTE_ARMS.raise, hangs), hp.arms[1].z, w));

    // --- Feet: step forward one after the other, tuck up in the air, dangle under a parachute, kick in the water ---
    const reach = (0.15 + 0.1 * a.run) * a.move;
    const stepHeight = (0.09 + 0.06 * a.run) * a.move;
    const tuck = air * 0.07 + cheerArc * 0.42;
    const airPitch = air * (rising > 0 ? 0.55 : -0.35);
    const dangle = Math.sin(t * 2.3) * 0.22 * hangs;
    // A flutter kick, quicker and stronger just after each paddle, with the toes pointed behind him.
    const kick = Math.sin(t * (7 + 5 * stroke)) * (0.12 + 0.12 * along + 0.18 * stroke) * swim;
    const pointed = swim * (0.45 + 0.3 * along);
    footLeft.current.position.set(
      lerp(MILO_RIG.hipLeft[0], hp.feet[0].x, w),
      lerp(MILO_RIG.hipLeft[1] + Math.max(0, -lift) * stepHeight + tuck + kick * 0.25 + swim * 0.04, hp.feet[0].y, w),
      lerp(MILO_RIG.hipLeft[2] + swing * reach - swim * 0.06, hp.feet[0].z, w),
    );
    footLeft.current.rotation.x = lerp(-swing * 0.3 * a.move + airPitch + dangle + pointed + kick, hp.feet[0].pitch, w);
    footRight.current.position.set(
      lerp(MILO_RIG.hipRight[0], hp.feet[1].x, w),
      lerp(MILO_RIG.hipRight[1] + Math.max(0, lift) * stepHeight + tuck - kick * 0.25 + swim * 0.04, hp.feet[1].y, w),
      lerp(MILO_RIG.hipRight[2] - swing * reach - swim * 0.06, hp.feet[1].z, w),
    );
    footRight.current.rotation.x = lerp(swing * 0.3 * a.move + airPitch - dangle + pointed - kick, hp.feet[1].pitch, w);
  });

  return (
    <group ref={root} rotation={[0, spawn.yaw, 0, "YXZ"]}>
      <group ref={body}>
        <mesh geometry={parts.torso} material={solidMaterial} castShadow />
        <mesh ref={armLeft} geometry={parts.arm} material={solidMaterial} position={MILO_RIG.shoulderLeft} castShadow />
        <mesh ref={armRight} geometry={parts.arm} material={solidMaterial} position={MILO_RIG.shoulderRight} castShadow />
        <group ref={head} position={MILO_RIG.neck}>
          <mesh geometry={parts.head} material={solidMaterial} castShadow />
          <mesh ref={eyes} geometry={parts.eyes} material={solidMaterial} position={MILO_RIG.eyeLine} />
          <mesh ref={earLeft} geometry={parts.ear} material={solidMaterial} position={MILO_RIG.earLeft} castShadow>
            {swims && <mesh geometry={helmet.sleeve} material={glass} renderOrder={3} />}
          </mesh>
          <mesh ref={earRight} geometry={parts.ear} material={solidMaterial} position={MILO_RIG.earRight} castShadow>
            {swims && <mesh geometry={helmet.sleeve} material={glass} renderOrder={3} />}
          </mesh>
          {swims && <mesh geometry={helmet.dome} material={glass} renderOrder={3} />}
        </group>
      </group>
      <mesh ref={footLeft} geometry={parts.foot} material={solidMaterial} position={MILO_RIG.hipLeft} castShadow />
      <mesh ref={footRight} geometry={parts.foot} material={solidMaterial} position={MILO_RIG.hipRight} castShadow />
    </group>
  );
}
