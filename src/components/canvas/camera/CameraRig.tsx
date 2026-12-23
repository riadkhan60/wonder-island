"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { CAMERA, PLAYER, viewAngle } from "@/game/config/player";
import { angleDelta, clamp, dampAngle, expDamp, smoothstep } from "@/game/core/math";
import { input } from "@/game/input/input";
import { createMenuShot, menuShot } from "@/game/logic/menuShot";
import { MINIGAMES, layoutStage, stageShape } from "@/game/logic/minigames";
import { frameStage, STAGE_PITCH, stageReach, type StageFrame, type StageFrameInput } from "@/game/logic/stageShot";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import type { World } from "@/game/world/types";
import { getFriendModel } from "../characters/friendParts";
import { SEE_THROUGH_CORE, sharedUniforms } from "../lib/materials";
import { useSceneWorld } from "../lib/sceneWorld";

type Mode = "menu" | "follow" | "dialog" | "minigame" | "ride";

/** Seconds to glide from one kind of shot to the next. */
const BLEND_SECONDS: Record<Mode, number> = { menu: 1.2, follow: 1.4, dialog: 0.9, minigame: 1.1, ride: 1.0 };

const menu = createMenuShot();

/** A little air between the play mat and the interface, as a share of the screen's height. */
const STAGE_BREATHING_ROOM = 0.025;
/** Ear tufts and a nodding head reach a little above a friend's measured height. */
const HEAD_ROOM = 0.2;
/** A piece lifted off its spot at the front of the mat reaches this far towards the camera. */
const PIECE_REACH = 0.75;
const stageInput: StageFrameInput = {
  pitch: 0,
  fov: 0,
  aspect: 1,
  width: 0,
  backZ: 0,
  backHeight: 0,
  frontZ: 0,
  topInset: 0,
  bottomInset: 0,
  minDistance: 7,
};
const stageFrame: StageFrame = { distance: 0, lookZ: 0 };
/** How far from the middle of the screen the pieces of the game that is on reach, in screen heights. */
let stageClear = 0;
/** Players who ask their device for less motion get a title shot that holds still. */
export const lessMotion =
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

/**
 * Size of the window kept clear of trees around whatever each shot is about,
 * as a fraction of the shorter side of the screen.
 */
const CLEAR_WINDOW: Record<Mode, number> = { menu: 0, follow: 0.21, dialog: 0.42, minigame: 0.8, ride: 0.24 };

const wantPosition = new THREE.Vector3();
const wantLook = new THREE.Vector3();
const probe = new THREE.Vector3();
const focus = new THREE.Vector3();

/** Places the camera on a sphere around a point. Yaw is the direction the camera looks. */
function orbit(out: THREE.Vector3, centre: THREE.Vector3, yaw: number, pitch: number, distance: number): THREE.Vector3 {
  const flat = Math.cos(pitch) * distance;
  return out.set(centre.x - Math.sin(yaw) * flat, centre.y + Math.sin(pitch) * distance, centre.z - Math.cos(yaw) * flat);
}

/** Lifts the camera so it never dips into a hill, and can always see what it looks at. */
function keepAboveGround(world: World, position: THREE.Vector3, look: THREE.Vector3): void {
  const { seaLevel } = world.config;
  const floor = Math.max(world.groundHeight(position.x, position.z), seaLevel) + 0.9;
  if (position.y < floor) position.y = floor;
  for (const t of [0.3, 0.55, 0.8]) {
    probe.lerpVectors(position, look, t);
    const needed = Math.max(world.groundHeight(probe.x, probe.z), seaLevel) + 0.35 - probe.y;
    if (needed > 0) position.y += needed / (1 - t);
  }
}

/**
 * One camera, five kinds of shot: a slow fly-around for the menu, a smooth
 * follow camera for play, a close two-shot for conversations, a fixed view
 * over the play mat for mini-games, and whatever shot a game played out in
 * the world asks for, as Milo races, flies or climbs. It glides between them.
 */
export function CameraRig() {
  const world = useSceneWorld();
  const size = useThree((state) => state.size);
  const rig = useRef({
    mode: null as Mode | null,
    target: new THREE.Vector3(world.spawn.x, 0, world.spawn.z),
    targetReady: false,
    yawTarget: world.spawn.yaw,
    position: new THREE.Vector3(),
    look: new THREE.Vector3(),
    fromPosition: new THREE.Vector3(),
    fromLook: new THREE.Vector3(),
    blend: 1,
    manualAt: -100,
    dialogYaw: 0,
  });

  useFrame((frame, rawDelta) => {
    const camera = frame.camera as THREE.PerspectiveCamera;
    const canvas = frame.gl.domElement;
    const dt = Math.min(rawDelta, 0.1);
    const r = rig.current;
    const game = useGameStore.getState();
    const view = runtime.view;
    const cam = runtime.camera;
    const aspect = size.width / Math.max(1, size.height);

    // Tall phone screens get a wider lens so the world does not feel cramped.
    const fov = viewAngle(aspect);
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    const shot = runtime.shot;
    const mode: Mode =
      game.phase === "menu" ? "menu" : game.minigame ? "minigame" : game.dialog ? "dialog" : shot ? "ride" : "follow";
    const playing = game.phase === "playing";

    // --- The follow target and orbit are kept up to date in every mode. ---
    const followY = view.y + CAMERA.targetHeight;
    if (!r.targetReady) {
      r.target.set(view.x, followY, view.z);
      r.targetReady = true;
    } else {
      r.target.x = expDamp(r.target.x, view.x, CAMERA.followLambda, dt);
      r.target.z = expDamp(r.target.z, view.z, CAMERA.followLambda, dt);
      // Softer vertically, so the view does not bob with every hop.
      r.target.y = expDamp(r.target.y, followY, CAMERA.followLambda * 0.55, dt);
    }

    if (mode === "follow" && playing) {
      const turnKeys = (input.keys.cameraLeft ? 1 : 0) - (input.keys.cameraRight ? 1 : 0);
      if (input.cameraDragX !== 0 || input.cameraDragY !== 0 || input.cameraZoom !== 0 || turnKeys !== 0) {
        r.manualAt = runtime.time;
      }
      r.yawTarget += turnKeys * CAMERA.keyRotateSpeed * dt - input.cameraDragX * CAMERA.dragSensitivity;
      cam.pitch = clamp(cam.pitch + input.cameraDragY * CAMERA.dragSensitivity, CAMERA.minPitch, CAMERA.maxPitch);
      cam.distance = clamp(cam.distance * (1 + input.cameraZoom * 0.0012), CAMERA.minDistance, CAMERA.maxDistance);

      // Swing gently round behind Milo while he walks, so one thumb is enough to explore.
      const player = runtime.player;
      if (runtime.time - r.manualAt > CAMERA.autoTurnDelay && player.speed > 0.4) {
        const pace = clamp(player.speed / PLAYER.walkSpeed, 0, 1);
        r.yawTarget += Math.sin(angleDelta(r.yawTarget, player.yaw)) * CAMERA.autoTurnSpeed * pace * dt;
      }
    }
    input.cameraDragX = 0;
    input.cameraDragY = 0;
    input.cameraZoom = 0;
    cam.yaw = dampAngle(cam.yaw, r.yawTarget, CAMERA.rotateLambda, dt);

    // --- Work out the shot this mode wants. ---
    if (mode === "menu") {
      menuShot(menu, runtime.time, aspect, lessMotion?.matches ?? false, world.menuFocus, world.menuHeight);
      wantLook.copy(menu.look);
      wantPosition.copy(menu.position);
    } else if (mode === "minigame" && game.minigame) {
      const host = world.npc(MINIGAMES[game.minigame.id].host);
      const stage = host.stage ?? host;
      const round = game.minigame.sort.round;
      const layout = layoutStage(round.targets.length, round.items.length, aspect, stageShape(game.minigame.id));
      // Frame the friend at the back and the pieces at the front, between the words the interface shows.
      stageInput.pitch = aspect < 1 ? STAGE_PITCH.upright : STAGE_PITCH.wide;
      stageInput.fov = THREE.MathUtils.degToRad(fov);
      stageInput.aspect = aspect;
      stageInput.width = layout.width + 0.6;
      stageInput.backZ = host.z - stage.z;
      const friend = getFriendModel(host.species);
      stageInput.backHeight = friend.lift + friend.height + HEAD_ROOM + host.y - stage.y;
      let frontRow = 0;
      for (const spot of layout.items) frontRow = Math.max(frontRow, spot.z);
      stageInput.frontZ = frontRow + PIECE_REACH;
      stageInput.topInset = runtime.stageInsets.top + STAGE_BREATHING_ROOM;
      stageInput.bottomInset = runtime.stageInsets.bottom + STAGE_BREATHING_ROOM;
      frameStage(stageInput, stageFrame);
      // Wherever the shape of the screen has put them, no tree may stand in front of a piece or of a place for one.
      stageClear = Math.max(
        stageReach(stageFrame, stageInput, layout.items, PIECE_REACH),
        stageReach(stageFrame, stageInput, layout.targets, Math.max(PIECE_REACH, layout.targetReach)),
      );
      wantLook.set(stage.x, stage.y, stage.z + stageFrame.lookZ);
      wantPosition.set(
        wantLook.x,
        wantLook.y + Math.sin(stageInput.pitch) * stageFrame.distance,
        wantLook.z + Math.cos(stageInput.pitch) * stageFrame.distance,
      );
    } else if (mode === "ride" && shot) {
      wantPosition.set(shot.x, shot.y, shot.z);
      wantLook.set(shot.lookX, shot.lookY, shot.lookZ);
      keepAboveGround(world, wantPosition, wantLook);
    } else if (mode === "dialog" && game.dialog) {
      const friend = world.npc(game.dialog.script.speaker);
      if (r.mode !== "dialog") {
        // Look from beside Milo towards the friend, on whichever side is nearer the current view.
        const towards = Math.atan2(friend.x - view.x, friend.z - view.z);
        r.dialogYaw = towards + (angleDelta(towards, cam.yaw) >= 0 ? 0.55 : -0.55);
      }
      // Aim low, so the two of them stand above the speech bubble instead of behind it.
      wantLook.set((view.x + friend.x) / 2, (view.y + friend.y) / 2 + (aspect < 1 ? 0.8 : 0.3), (view.z + friend.z) / 2);
      const distance = Math.max(6.5, Math.hypot(friend.x - view.x, friend.z - view.z) * 1.5 + 3.5) * (aspect < 1 ? 1.25 : 1);
      orbit(wantPosition, wantLook, r.dialogYaw, 0.3, distance);
      keepAboveGround(world, wantPosition, wantLook);
    } else {
      const distance = cam.distance * (aspect < 1 ? CAMERA.portraitDistance / CAMERA.distance : 1);
      wantLook.copy(r.target);
      orbit(wantPosition, r.target, cam.yaw, cam.pitch, distance);
      keepAboveGround(world, wantPosition, wantLook);
    }

    // --- Glide from the previous shot. ---
    if (r.mode === null) {
      r.position.copy(wantPosition);
      r.look.copy(wantLook);
      r.blend = 1;
    } else if (mode !== r.mode) {
      r.fromPosition.copy(r.position);
      r.fromLook.copy(r.look);
      r.blend = 0;
      if (mode === "follow" && (r.mode === "menu" || r.mode === "ride")) {
        // Start each adventure, and walk on after each ride, from behind Milo.
        r.yawTarget = runtime.player.yaw;
        cam.yaw = r.yawTarget;
      }
    }
    r.mode = mode;

    if (r.blend < 1) {
      r.blend = Math.min(1, r.blend + dt / BLEND_SECONDS[mode]);
      const eased = smoothstep(0, 1, r.blend);
      r.position.lerpVectors(r.fromPosition, wantPosition, eased);
      r.look.lerpVectors(r.fromLook, wantLook, eased);
    } else {
      r.position.copy(wantPosition);
      r.look.copy(wantLook);
    }

    camera.position.copy(r.position);
    camera.lookAt(r.look);

    // --- Tell the scenery what must stay in view, so it can step aside. ---
    const clearWindow = mode === "ride" && !runtime.shotKeepsMilo ? 0 : CLEAR_WINDOW[mode];
    if (clearWindow > 0) {
      if (mode === "follow" || mode === "ride") {
        focus.set(view.x, view.y + PLAYER.centerHeight + 0.15, view.z);
        sharedUniforms.uFocusFloor.value = view.y;
      } else {
        focus.copy(r.look);
        sharedUniforms.uFocusFloor.value = Math.min(view.y, world.groundHeight(r.look.x, r.look.z));
      }
      camera.updateMatrixWorld();
      focus.applyMatrix4(camera.matrixWorldInverse);
      const depth = -focus.z;
      focus.applyMatrix4(camera.projectionMatrix);
      sharedUniforms.uFocus.value.set((focus.x * 0.5 + 0.5) * canvas.width, (focus.y * 0.5 + 0.5) * canvas.height, depth);
    }
    const least = clearWindow * Math.min(canvas.width, canvas.height);
    // On a tall screen a play mat reaches further down than the window is wide: there it grows to hold every piece.
    sharedUniforms.uFocusRadius.value =
      mode === "minigame" ? Math.max(least, (stageClear * canvas.height) / SEE_THROUGH_CORE) : least;
  });

  return null;
}
