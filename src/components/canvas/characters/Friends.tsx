"use client";

import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { PLAYER } from "@/game/config/player";
import { clamp, dampAngle, expDamp } from "@/game/core/math";
import { npcMood, placeToldOf } from "@/game/logic/dialogs";
import { MINIGAMES } from "@/game/logic/minigames";
import type { Progress } from "@/game/logic/progression";
import { nearestWithin } from "@/game/logic/proximity";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import type { NpcId, NpcSpec, Point2, Species } from "@/game/world/types";
import { BlobShadow } from "../effects/BlobShadow";
import { DETAIL_TOLERANCE, sightScale, type Sight } from "../lib/detail";
import { capsule } from "../lib/geometry";
import { propMaterial, signMaterial, solidMaterial } from "../lib/materials";
import { useSceneWorld } from "../lib/sceneWorld";
import { useQuality } from "../lib/useQuality";
import { farLevel, useFarShapes } from "./farShapes";
import { getFriendModel, getMarkerGeometries, inOnePiece } from "./friendParts";

/** Whether a friend is off with Milo in one of the games, so not in their usual place. */
const isAway = (id: NpcId) => runtime.racing || runtime.away.includes(id);

/** Friends turn to watch Milo when he is this close. */
const LOOK_RANGE = 10;
const WAVE_SECONDS = 1.3;
/** For so long a friend looks to where the next thing to do is. */
const LOOK_SECONDS = 4.5;
const HOP_SECONDS = 0.45;
/** How far a friend turns from side to side in the dance at the end of a round. */
const PARTY_TURN = 0.7;
const BLINK_SECONDS = 0.13;

/** What everybody is drawn with from further off, as far as it is ready, and how the screen shows things. */
interface FarOff {
  shapes: RefObject<ReadonlyMap<Species, readonly THREE.BufferGeometry[]>>;
  sight: RefObject<Sight>;
}

/** What the sign over a friend's head is to be. */
type MoodOf = (npc: NpcId, progress: Progress) => ReturnType<typeof npcMood>;

function Friend({ npc, index, far, moodOf }: { npc: NpcSpec; index: number; far: FarOff; moodOf: MoodOf }) {
  const world = useSceneWorld();
  const model = getFriendModel(npc.species);
  const markers = getMarkerGeometries();
  const mood = useProgressStore((state) => moodOf(npc.id, state.progress));

  const turn = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const parts = useRef<THREE.Group>(null);
  const whole = useRef<THREE.Mesh>(null);
  const eyes = useRef<THREE.Mesh>(null);
  const armLeft = useRef<THREE.Mesh>(null);
  const armRight = useRef<THREE.Mesh>(null);
  const marker = useRef<THREE.Mesh>(null);

  const pose = useRef({
    yaw: npc.yaw,
    wasInReach: false,
    waveAt: -10,
    hopAt: -10,
    hops: 1,
    blinkAt: 1 + index * 0.9,
    markerScale: 0,
    /** Where a friend looks who tells of the next thing to do, and until when. */
    lookAt: null as Point2 | null,
    lookTill: 0,
    /** So the three friends do not breathe in step. */
    offset: index * 3.7,
    /** How simply they are drawn: 0 with every part by itself, more in one piece (see `farShapes`). */
    level: 0,
  });

  // A simple, generous shape to tap on.
  const hitGeometry = useMemo(
    () => capsule(model.radius * 1.15, Math.max(0.1, model.height - model.radius * 2)),
    [model],
  );
  useEffect(() => () => hitGeometry.dispose(), [hitGeometry]);

  useEffect(() => {
    const hop = (hops: number) => {
      pose.current.hopAt = runtime.time;
      pose.current.hops = hops;
    };
    const hosts = (id: keyof typeof MINIGAMES) => MINIGAMES[id].host === npc.id;
    const unsubscribe = [
      gameEvents.on("minigame-result", ({ id, result }) => {
        if (result === "correct" && hosts(id)) hop(1);
      }),
      gameEvents.on("minigame-round-complete", ({ id }) => {
        // On a mat the friend hops on until the party is over.
        if (hosts(id)) hop(useGameStore.getState().minigame?.party ? 5 : 3);
      }),
      gameEvents.on("rescue-complete", (rescue) => {
        if (rescue.world === world.id && npc.id === world.mission.host) hop(3);
      }),
      gameEvents.on("next-thing", (next) => {
        if (next.npc !== npc.id) return;
        pose.current.lookAt = next.at;
        pose.current.lookTill = runtime.time + LOOK_SECONDS;
        pose.current.waveAt = runtime.time + 0.6;
      }),
    ];
    return () => unsubscribe.forEach((off) => off());
  }, [npc.id, world]);

  useFrame((state, rawDelta) => {
    if (!turn.current || !body.current || !parts.current || !whole.current || !eyes.current || !armLeft.current || !armRight.current || !marker.current) return;
    const dt = Math.min(rawDelta, 0.1);
    const a = pose.current;
    const game = useGameStore.getState();
    const view = runtime.view;
    const now = runtime.time;
    const t = now + a.offset;

    // Off with Milo in one of the games (Skye flying him about, or everyone racing in the Canyon Cup): drawn there instead.
    const away = isAway(npc.id);
    turn.current.visible = !away;

    const dx = view.x - npc.x;
    const dz = view.z - npc.z;
    const distance = Math.hypot(dx, dz);
    const inWorld = game.phase !== "menu";
    const hosting = game.minigame !== null && MINIGAMES[game.minigame.id].host === npc.id;
    const talking = game.dialog?.script.speaker === npc.id;

    // --- Turn to watch Milo (or the play mat while hosting a game) ---
    if (a.lookAt && (now > a.lookTill || talking || hosting)) a.lookAt = null;
    const looksTo = talking ? placeToldOf(game.dialog) : a.lookAt;
    const wantYaw = looksTo ? Math.atan2(looksTo.x - npc.x, looksTo.z - npc.z) : hosting ? (game.minigame?.party ? Math.sin(now * 7) * PARTY_TURN : 0) : inWorld && distance < LOOK_RANGE ? Math.atan2(dx, dz) + (talking ? runtime.talkTurn : 0) : npc.yaw;
    a.yaw = dampAngle(a.yaw, wantYaw, 5, dt);
    turn.current.rotation.y = a.yaw;

    // --- Wave hello when Milo walks up ---
    const inReach = inWorld && distance < PLAYER.interactRadius + 1.5;
    if (inReach && !a.wasInReach && !hosting) a.waveAt = now;
    a.wasInReach = inReach;
    const wave = clamp((now - a.waveAt) / WAVE_SECONDS, 0, 1);
    const waveArc = wave > 0 && wave < 1 ? Math.sin(wave * Math.PI) : 0;

    // --- Happy hops ---
    const hop = clamp((now - a.hopAt) / (HOP_SECONDS * a.hops), 0, 1);
    const hopArc = hop > 0 && hop < 1 ? Math.abs(Math.sin(hop * Math.PI * a.hops)) : 0;

    // --- Body: breathing, chatting, hopping, and bobbing in the water for those who float ---
    const breath = Math.sin(t * 2) * 0.012;
    const chatter = talking ? Math.abs(Math.sin(t * 8)) * 0.035 : 0;
    const bob = model.hover ? Math.sin(t * 1.3) * model.hover : 0;
    body.current.position.y = model.lift + bob + hopArc * 0.4 + chatter;
    body.current.scale.set(1 - breath * 0.5, 1 + breath + hopArc * 0.06, 1 - breath * 0.5);
    body.current.rotation.z = Math.sin(t * 1.1) * 0.02 + (talking ? Math.sin(t * 4.2) * 0.04 : 0);

    // --- In one piece from far off, unless they are up to something ---
    const shapes = far.shapes.current.get(npc.species) ?? [];
    const lively = talking || hopArc > 0 || waveArc > 0;
    const off = Math.hypot(state.camera.position.x - npc.x, state.camera.position.y - npc.y, state.camera.position.z - npc.z);
    a.level = lively ? 0 : farLevel("friend", shapes.length, off, far.sight.current, a.level);
    parts.current.visible = a.level === 0;
    whole.current.visible = a.level > 0;
    if (a.level > 0) whole.current.geometry = shapes[a.level - 1];

    // --- Eyes ---
    if (t > a.blinkAt + BLINK_SECONDS) a.blinkAt = t + 2 + Math.random() * 3.5;
    const blinking = t >= a.blinkAt && t <= a.blinkAt + BLINK_SECONDS;
    eyes.current.scale.y = blinking ? 0.12 : 1 - hopArc * 0.55;

    // --- Wings or arms ---
    const rest = model.armRest + Math.sin(t * 1.7) * 0.03;
    const cheer = hopArc * 2.1;
    const gesture = talking ? 0.3 + Math.sin(t * 6.5) * 0.22 : 0;
    armLeft.current.rotation.z = -(rest + Math.max(cheer, gesture));
    armRight.current.rotation.z =
      rest + Math.max(cheer, gesture, waveArc * 2.2) + Math.sin(t * 15) * 0.26 * waveArc * (1 - hopArc);

    // --- The sign above the head ---
    const signVisible = game.phase === "playing" && !game.dialog && !game.minigame && !game.activity && !away;
    const canTalk = game.nearbyNpc === npc.id;
    const signSize = !signVisible ? 0 : mood === "asking" ? (canTalk ? 1.25 : 1) : mood === "waiting" ? 0.8 : 0.75;
    a.markerScale = expDamp(a.markerScale, signSize, 10, dt);
    const sign = marker.current;
    sign.visible = a.markerScale > 0.02;
    if (sign.visible) {
      const pulse = canTalk && mood === "asking" ? 1 + Math.sin(t * 6) * 0.07 : 1;
      sign.scale.setScalar(a.markerScale * pulse);
      sign.position.y = model.lift + model.height + 0.62 + Math.sin(t * 2.6) * 0.07;
      // Hearts twirl; speech bubbles always face the camera.
      sign.rotation.y =
        mood === "happy" ? t * 1.6 : Math.atan2(state.camera.position.x - npc.x, state.camera.position.z - npc.z);
    }
  });

  const onTap = (event: ThreeEvent<MouseEvent>) => {
    const game = useGameStore.getState();
    // The friend whose game it is says once more what there is to do.
    if (game.minigame && MINIGAMES[game.minigame.id].host === npc.id) {
      event.stopPropagation();
      pose.current.hopAt = runtime.time;
      pose.current.hops = 1;
      game.hearTask();
      return;
    }
    if (game.phase !== "playing" || game.nearbyNpc !== npc.id || game.dialog) return;
    event.stopPropagation();
    game.interact();
  };

  return (
    <group position={[npc.x, npc.y, npc.z]}>
      {model.base && <mesh geometry={model.base} material={propMaterial} castShadow receiveShadow />}
      <group ref={turn} rotation={[0, npc.yaw, 0]}>
        <group ref={body} position={[0, model.lift, 0]}>
          <group ref={parts}>
            <mesh geometry={model.body} material={solidMaterial} castShadow />
            <mesh ref={eyes} geometry={model.eyes} material={solidMaterial} position={model.rig.eyes} />
            <mesh ref={armLeft} geometry={model.arm} material={solidMaterial} position={model.rig.armLeft} castShadow />
            <mesh
              ref={armRight}
              geometry={model.arm}
              material={solidMaterial}
              position={model.rig.armRight}
              scale={[-1, 1, 1]}
              castShadow
            />
          </group>
          <mesh ref={whole} material={solidMaterial} visible={false} castShadow />
        </group>
      </group>
      <mesh ref={marker} geometry={markers[mood]} material={signMaterial} visible={false} />
      <mesh
        geometry={hitGeometry}
        position={[0, model.lift + model.height / 2, 0]}
        visible={false}
        onClick={onTap}
        onPointerOver={() => {
          if (useGameStore.getState().nearbyNpc === npc.id) document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "";
        }}
      />
    </group>
  );
}

/** The friends who live in this world. Also notices when Milo is close enough to talk. At the party they have other things for him to do than on other days (`moodOf`). */
export function Friends({ moodOf = npcMood }: { moodOf?: MoodOf }) {
  const world = useSceneWorld();
  const { npcs } = world;
  const host = world.mission.host;
  const { shadows, tier } = useQuality();
  const shapes = useFarShapes("friend", () => [...new Set(npcs.map((npc) => npc.species))].map((species) => [species, () => inOnePiece(getFriendModel(species))]));
  const sight = useRef<Sight>({ scale: 1, tolerance: 1 });

  useFrame(({ camera, gl }) => {
    sight.current.scale = sightScale(gl.domElement.height, (camera as THREE.PerspectiveCamera).fov);
    sight.current.tolerance = DETAIL_TOLERANCE[tier];
    const game = useGameStore.getState();
    if (game.phase === "menu") {
      game.setNearbyNpc(null);
      return;
    }
    // A friend who is off with Milo in a game is not there to talk to.
    const near = nearestWithin(runtime.player, runtime.racing || runtime.away.length > 0 ? npcs.filter((npc) => !isAway(npc.id)) : npcs, PLAYER.interactRadius);
    game.setNearbyNpc(near ? near.id : null);
    // Bringing all the little ones back to their mum starts the happy reunion by itself.
    if (near?.id === host && game.celebrations.length === 0) game.reuniteLittleOnes();
  });

  // Nobody may still be "nearby" once this world has been left behind.
  useEffect(() => () => useGameStore.getState().setNearbyNpc(null), []);

  return (
    <>
      {npcs.map((npc, index) => (
        <Friend key={npc.id} npc={npc} index={index} far={{ shapes, sight }} moodOf={moodOf} />
      ))}
      {!shadows &&
        npcs.map((npc) => <BlobShadow key={npc.id} source={npc} radius={getFriendModel(npc.species).radius * 1.35} away={() => isAway(npc.id)} />)}
    </>
  );
}

/** Friends are solid: Milo walks around them, not through them. */
export function FriendColliders() {
  const { npcs } = useSceneWorld();
  return (
    <RigidBody type="fixed" colliders={false}>
      {npcs.map((npc) => {
        const model = getFriendModel(npc.species);
        const halfHeight = (model.lift + model.height) / 2;
        return (
          <CylinderCollider
            key={npc.id}
            args={[halfHeight, model.radius]}
            position={[npc.x, npc.y + halfHeight, npc.z]}
          />
        );
      })}
    </RigidBody>
  );
}
