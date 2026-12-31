"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { CAMERA, PLAYER, viewAngle } from "@/game/config/player";
import { angleDelta, clamp, dampAngle, expDamp, lerp } from "@/game/core/math";
import { input } from "@/game/input/input";
import { aboveGround, beginGlide, followDistance, glideOn, orbit, type Glide, type Shot } from "@/game/logic/cameraGlide";
import { FOLLOW, comesHome, heightToFollow, looksOver, looksUp, settlesTo } from "@/game/logic/followShot";
import { createMenuShot, menuShot } from "@/game/logic/menuShot";
import { MINIGAMES, layoutStage, stageShape } from "@/game/logic/minigames";
import { frameStage, STAGE_PITCH, stageReach, type StageFrame, type StageFrameInput } from "@/game/logic/stageShot";
import { placeToldOf } from "@/game/logic/dialogs";
import { sideOfTalk, talkShot, type TalkShot, type TalkShotInput } from "@/game/logic/talkShot";
import { useGameStore } from "@/game/state/gameStore";
import { carried, runtime } from "@/game/state/runtime";
import { getFriendModel } from "../characters/friendParts";
import { SEE_THROUGH_CORE, sharedUniforms } from "../lib/materials";
import { useSceneWorld } from "../lib/sceneWorld";
import { clearWindow, type Mode } from "./clearWindow";
import { setLens } from "./lens";
import { talkerOf } from "./talkers";

/** Seconds to glide from one kind of shot to the next, or longer where it is a long way round. */
const BLEND_SECONDS: Record<Mode, number> = { menu: 1.2, follow: 1.4, dialog: 0.9, place: 1.4, minigame: 1.1, ride: 1.0 };

/** How quickly it steps back from Milo and comes nearer again. */
const STEPS_BACK = 1.5;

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
const talkInput: TalkShotInput = { friend: { tall: 0, face: 0, eyes: 0, back: 0, side: 0 }, apart: 1, rise: 0, aspect: 1, fov: 1, card: 0 };
const talk: TalkShot = { side: 0, turn: 0, milo: 0, look: 0, down: 0, up: 0, along: 0, far: 0 };
/** How far from the middle of the screen the pieces of the game that is on reach, in screen heights. */
let stageClear = 0;
/** Players who ask their device for less motion get a title shot that holds still, and cuts from one kind of shot to the next. */
export const lessMotion =
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

/** How the picture looks to a place that a friend tells of: how far over Milo's feet, how steeply down, and how much nearer than it follows him. */
const PLACE = { up: 0.6, down: 0.3, near: 0.9 } as const;

const newShot = (): Shot => ({ x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 1 });
/** The shot that is wanted in this frame, and what it is about where that is not Milo himself. */
const want = newShot();
const between = new THREE.Vector3();
/** What a talk's picture shows, for those who want to be seen in it. */
const talkView = { ...newShot(), fov: 1, aspect: 1, card: 0 };
const focus = new THREE.Vector3();

/**
 * One camera, six kinds of shot: a slow fly-around for the menu, a smooth
 * follow camera for play, a close picture of two from the side for talks, a look
 * from behind Milo to a place that a friend tells of, a fixed view
 * over the play mat for mini-games, and whatever shot a game played out in
 * the world asks for, as Milo races, flies or climbs. It glides between them,
 * going round Milo.
 */
export function CameraRig() {
  const world = useSceneWorld();
  const size = useThree((state) => state.size);
  const rig = useRef({
    mode: null as Mode | null,
    target: new THREE.Vector3(world.spawn.x, 0, world.spawn.z),
    targetReady: false,
    yawTarget: world.spawn.yaw,
    /** What the camera shows, and its way there from the shot before, until it has arrived. */
    shot: newShot(),
    glide: null as Glide | null,
    /** Which way it looks on after a game's own shot, if that says so. */
    leaves: undefined as number | undefined,
    manualAt: -100,
    /** On which side of Milo and a friend it looks at the two of them while they talk. */
    talkSide: 1 as 1 | -1,
    /** The share of the screen that the card with the words covers. It follows slowly as the card grows and shrinks with what is said. */
    talkCard: 0,
    /** How far it has stepped back, from 0 to 1. */
    back: 0,
    /** The height of the ground that is followed. In the air he leaves it. */
    ground: 0,
    /** How much is looked ahead of him as he comes towards the child, from 0 to 1, and to where from him. */
    home: 0,
    aheadX: 0,
    aheadZ: 0,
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
    // And whoever rides something fast sees the picture open out a little with it.
    const fov = viewAngle(aspect) + (runtime.shot?.wider ?? 0);
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    // Whatever goes on where the balloon stands: as it takes him along, or brings him, he is what there is to see.
    const { lifted } = runtime;
    const shot = lifted ? null : runtime.shot;
    const mode: Mode =
      game.phase === "menu" ? "menu" : game.minigame ? "minigame" : game.dialog ? (placeToldOf(game.dialog) ? "place" : "dialog") : shot ? "ride" : "follow";
    const playing = game.phase === "playing";
    const calm = lessMotion?.matches ?? false;
    const changed = mode !== r.mode;
    if (changed && mode === "follow" && (r.mode === "menu" || r.mode === "ride")) {
      // Start each adventure, and walk on after each ride, from behind Milo, or however the shot before was to be left.
      r.yawTarget = (r.mode === "ride" ? r.leaves : undefined) ?? runtime.player.yaw;
      cam.yaw = r.yawTarget;
    }
    if (shot) r.leaves = shot.leaves;
    // Where Milo stays on his own feet under a game's shot, the stick leads him as that picture shows it.
    if (mode === "ride" && shot?.leaves !== undefined && runtime.carry === null) r.yawTarget = shot.leaves;

    // --- The follow target and orbit are kept up to date in every mode. ---
    const carry = carried();
    const inTheAir = !runtime.player.grounded && !runtime.player.chute && world.swim === undefined && carry === null;
    // The balloon it only looks after.
    const follows = lifted?.eye ?? view;
    r.ground = heightToFollow(r.ground, follows.y, inTheAir && r.targetReady);
    const followY = r.ground + CAMERA.targetHeight;
    if (!r.targetReady || (changed && calm)) {
      // At first, and at every cut, the camera is with Milo at once, wherever he has been put meanwhile.
      r.target.set(follows.x, followY, follows.z);
      r.targetReady = true;
    } else {
      r.target.x = expDamp(r.target.x, follows.x, CAMERA.followLambda, dt);
      r.target.z = expDamp(r.target.z, follows.z, CAMERA.followLambda, dt);
      // Softer vertically: up a stair, and where he lands on something.
      r.target.y = expDamp(r.target.y, followY, CAMERA.followLambda * 0.55, dt);
    }

    if (mode === "follow" && playing) {
      const turnKeys = (input.keys.cameraLeft ? 1 : 0) - (input.keys.cameraRight ? 1 : 0);
      if (input.cameraDragX !== 0 || input.cameraDragY !== 0 || input.cameraZoom !== 0 || turnKeys !== 0) {
        r.manualAt = runtime.time;
      }
      r.yawTarget += turnKeys * CAMERA.keyRotateSpeed * dt - input.cameraDragX * CAMERA.dragSensitivity;
      cam.pitch = clamp(cam.pitch + input.cameraDragY * CAMERA.dragSensitivity, CAMERA.minPitch, CAMERA.maxPitch);
      if (input.cameraDragY !== 0) cam.firstLook = false;
      if (cam.firstLook && Math.hypot(view.x - world.spawn.x, view.z - world.spawn.z) > FOLLOW.leavesFirstLook) {
        const usual = world.cameraPitch ?? CAMERA.pitch;
        cam.pitch = settlesTo(cam.pitch, usual, dt);
        cam.firstLook = cam.pitch !== usual;
      }
      cam.distance = clamp(cam.distance * (1 + input.cameraZoom * 0.0012), cam.range.least, cam.range.most);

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
    r.back = expDamp(r.back, cam.stepsBack ? 1 : 0, STEPS_BACK, dt);
    // As he comes towards the child the way ahead of him would be below the picture. Turning would lead him in circles, so it looks ahead.
    const goes = runtime.player.yaw;
    const home = mode === "follow" && playing && !calm && carry === null ? comesHome(cam.yaw, goes, runtime.player.speed / PLAYER.walkSpeed) : 0;
    r.home = expDamp(r.home, home, FOLLOW.eases, dt);
    r.aheadX = expDamp(r.aheadX, Math.sin(goes) * home * FOLLOW.ahead, FOLLOW.eases, dt);
    r.aheadZ = expDamp(r.aheadZ, Math.cos(goes) * home * FOLLOW.ahead, FOLLOW.eases, dt);

    // --- Work out the shot this mode wants. ---
    if (mode === "menu") {
      menuShot(menu, runtime.time, aspect, calm, world.menuFocus, world.menuHeight);
      const { position, look } = menu;
      want.x = position.x;
      want.y = position.y;
      want.z = position.z;
      want.lookX = look.x;
      want.lookY = look.y;
      want.lookZ = look.z;
    } else if (mode === "minigame" && game.minigame) {
      const host = world.npc(MINIGAMES[game.minigame.id].host);
      const stage = host.stage ?? host;
      const round = game.minigame.sort.round;
      const shape = stageShape(game.minigame.id);
      const layout = layoutStage(round.targets.length, round.items.length, aspect, shape);
      // Frame the friend at the back and the pieces at the front, between the words the interface shows.
      stageInput.pitch = shape.pitch ?? (aspect < 1 ? STAGE_PITCH.upright : STAGE_PITCH.wide);
      stageInput.fov = THREE.MathUtils.degToRad(fov);
      stageInput.aspect = aspect;
      stageInput.width = layout.width + 0.6;
      stageInput.backZ = host.z - stage.z;
      const friend = getFriendModel(host.species);
      stageInput.backHeight = friend.lift + friend.height + HEAD_ROOM + host.y - stage.y;
      let frontRow = 0;
      for (const spot of layout.items) frontRow = Math.max(frontRow, spot.z);
      stageInput.frontZ = frontRow + layout.itemReach;
      stageInput.topInset = runtime.stageInsets.top + STAGE_BREATHING_ROOM;
      stageInput.bottomInset = runtime.stageInsets.bottom + STAGE_BREATHING_ROOM;
      frameStage(stageInput, stageFrame);
      // Wherever the shape of the screen has put them, no tree may stand in front of a piece or of a place for one.
      stageClear = Math.max(
        stageReach(stageFrame, stageInput, layout.items, Math.max(PIECE_REACH, layout.itemReach)),
        stageReach(stageFrame, stageInput, layout.targets, Math.max(PIECE_REACH, layout.targetReach)),
      );
      // Always from the south, looking north.
      orbit(between.set(stage.x, stage.y, stage.z + stageFrame.lookZ), Math.PI, stageInput.pitch, stageFrame.distance, want);
    } else if (mode === "ride" && shot) {
      aboveGround(world, Object.assign(want, shot));
    } else if (mode === "dialog" && game.dialog) {
      const friend = world.npc(game.dialog.script.speaker);
      const towards = Math.atan2(friend.x - view.x, friend.z - view.z);
      if (r.mode !== "dialog") {
        r.talkSide = sideOfTalk(towards, cam.yaw);
        r.talkCard = runtime.talkCard;
      }
      r.talkCard = calm ? runtime.talkCard : expDamp(r.talkCard, runtime.talkCard, 4, dt);
      // From the side, between the upper edge and the card with the words, and each of the two turned a little to the child.
      talkInput.friend = talkerOf(friend.species);
      talkInput.apart = Math.hypot(friend.x - view.x, friend.z - view.z);
      talkInput.rise = friend.y - view.y;
      talkInput.aspect = aspect;
      talkInput.fov = THREE.MathUtils.degToRad(fov);
      talkInput.card = r.talkCard;
      talkShot(talkInput, talk);
      between.set(lerp(view.x, friend.x, talk.along), Math.min(view.y, friend.y) + talk.up, lerp(view.z, friend.z, talk.along));
      aboveGround(world, orbit(between, towards + r.talkSide * talk.side, talk.down, talk.far, want));
      Object.assign(talkView, want);
      talkView.fov = talkInput.fov;
      talkView.aspect = aspect;
      talkView.card = runtime.talkCard;
    } else if (mode === "place" && game.dialog) {
      // From behind Milo to the place that is told of, and that way he looks on when the talk is over.
      const place = placeToldOf(game.dialog)!;
      const towards = Math.atan2(place.x - view.x, place.z - view.z);
      r.yawTarget = towards;
      cam.yaw = towards;
      // The card covers what is low in the picture, so Milo stands higher in it than when he walks.
      between.set(view.x + Math.sin(towards) * 1.5, view.y + PLACE.up, view.z + Math.cos(towards) * 1.5);
      aboveGround(world, orbit(between, towards, PLACE.down, followDistance(cam, 0, aspect) * PLACE.near, want));
    } else {
      const far = followDistance(cam, r.back, aspect) + FOLLOW.back * r.home;
      between.set(r.target.x + r.aheadX, r.target.y, r.target.z + r.aheadZ);
      aboveGround(world, orbit(between, cam.yaw, cam.pitch, far, want));
      // Upright, more of the island and less of the near ground; but the near ground is the way ahead of one who comes home.
      want.lookY += looksOver(aspect, far) * (1 - r.home);
      if (lifted) want.lookY += looksUp(lifted.eye.higher, far);
    }

    const turns = mode === "dialog" ? r.talkSide : 0;
    runtime.talkTurn = turns * talk.turn;
    runtime.talkMilo = turns * talk.milo;
    runtime.talkLook = turns * talk.look;
    runtime.talkView = mode === "dialog" ? talkView : null;

    // --- Glide from the previous shot. ---
    const now = r.shot;
    if (changed) r.glide = r.mode === null ? null : beginGlide(now, BLEND_SECONDS[mode], calm);
    r.mode = mode;
    if (r.glide) {
      if (glideOn(r.glide, want, dt, now, focus.set(view.x, followY, view.z), world)) r.glide = null;
    } else {
      Object.assign(now, want);
    }

    Object.assign(runtime.seen, now);
    camera.position.set(now.x, now.y, now.z);
    camera.lookAt(now.lookX, now.lookY, now.lookZ);

    // --- Tell the scenery what must stay in view, so it can step aside. ---
    setLens(mode === "ride" && !runtime.shotKeepsMilo, dt);
    let least = 0;
    if (mode !== "menu" && (mode !== "ride" || runtime.shotKeepsMilo)) {
      if (mode === "follow" || mode === "ride" || mode === "place") {
        focus.set(view.x, view.y + PLAYER.centerHeight + 0.15, view.z);
        sharedUniforms.uFocusFloor.value = view.y;
      } else {
        focus.set(now.lookX, now.lookY, now.lookZ);
        sharedUniforms.uFocusFloor.value = Math.min(view.y, world.groundHeight(now.lookX, now.lookZ));
      }
      camera.updateMatrixWorld();
      focus.applyMatrix4(camera.matrixWorldInverse);
      const depth = -focus.z;
      focus.applyMatrix4(camera.projectionMatrix);
      sharedUniforms.uFocus.value.set((focus.x * 0.5 + 0.5) * canvas.width, (focus.y * 0.5 + 0.5) * canvas.height, depth);
      least = clearWindow(mode, canvas, (camera.projectionMatrix.elements[5] * canvas.height) / (2 * Math.max(depth, 0.1)), cam.range.clear);
    }
    // On a tall screen a play mat reaches further down than the window is wide: there it grows to hold every piece.
    sharedUniforms.uFocusRadius.value =
      mode === "minigame" ? Math.max(least, (stageClear * canvas.height) / SEE_THROUGH_CORE) : least;
  });

  return null;
}
