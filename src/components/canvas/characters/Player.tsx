"use client";

import { useFrame } from "@react-three/fiber";
import {
  CapsuleCollider,
  RigidBody,
  useAfterPhysicsStep,
  useBeforePhysicsStep,
  useRapier,
  type RapierCollider,
  type RapierContext,
  type RapierRigidBody,
} from "@react-three/rapier";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { PLAYER } from "@/game/config/player";
import { angleDelta, clamp, lerp } from "@/game/core/math";
import { consumeJump, input, readMove, wantsRun } from "@/game/input/input";
import { airAround, caughtByCloud } from "@/game/logic/aloft";
import { errandStep } from "@/game/logic/errand";
import { bounceUp, createLocomotion, isLost, jumpHeightIn, jumpOut, keepOnLand, stepLocomotion, tuningIn } from "@/game/logic/locomotion";
import { MINIGAMES } from "@/game/logic/minigames";
import { STILL, carriedAt, legsDid } from "@/game/logic/movers";
import { landOnSpringy, PUSHES, pushesAgainst } from "@/game/logic/springyLanding";
import { deepLine, newDeep, pushOut } from "@/game/logic/tooDeep";
import { gameEvents } from "@/game/state/events";
import { hasOtherThings, isInputBlocked, useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { carried, placeAtSpawn, runtime } from "@/game/state/runtime";
import { springyThings } from "@/game/world/bouncers";
import { poolAt, sunkInPool } from "@/game/world/pools";
import { FRAME } from "../lib/frameOrder";
import { useSceneWorld } from "../lib/sceneWorld";
import { Milo } from "./Milo";

type CharacterController = ReturnType<RapierContext["world"]["createCharacterController"]>;

/** Gap kept between Milo and everything he touches; makes sliding along walls smooth. */
const SKIN = 0.02;
const STEP_HEIGHT = 0.4;
const SNAP_DISTANCE = 0.4;
/** Length of one footstep when walking and when running. */
const WALK_STEP = 0.8;
const RUN_STEP = 1.15;
/** So near to the way he is to face, in radians, he has turned. */
const TURNED = 0.05;

/**
 * Milo's body in the physics world. Each physics step it asks the game logic
 * where Milo wants to go, lets the physics engine work out where he can
 * actually go, and reports what happened (jumps, landings, footsteps).
 */
export function Player() {
  const scene = useSceneWorld();
  const { spawn } = scene;
  const body = useRef<RapierRigidBody>(null);
  const collider = useRef<RapierCollider>(null);
  const visual = useRef<THREE.Group>(null);
  const controller = useRef<CharacterController | null>(null);
  const locomotion = useRef(createLocomotion(spawn.yaw));
  const steps = useRef(0);
  /** Seconds that he has walked against the side of something springy. */
  const pushing = useRef(0);
  const deep = useRef(newDeep());
  const safe = useRef({ x: spawn.x, y: 0, z: spawn.z, timer: 0, rescuedAt: -10 });
  const { world: physics, rapier } = useRapier();

  useEffect(() => {
    const created = physics.createCharacterController(SKIN);
    created.setUp({ x: 0, y: 1, z: 0 });
    created.setSlideEnabled(true);
    created.enableAutostep(STEP_HEIGHT, 0.15, false);
    created.enableSnapToGround(SNAP_DISTANCE);
    created.setMaxSlopeClimbAngle(THREE.MathUtils.degToRad(52));
    created.setMinSlopeSlideAngle(THREE.MathUtils.degToRad(62));
    created.setApplyImpulsesToDynamicBodies(false);
    controller.current = created;
    const small = new rapier.Ball(0.2);
    const upright = { x: 0, y: 0, z: 0, w: 1 };
    runtime.solidAt = (x, y, z) => physics.intersectionWithShape({ x, y, z }, upright, small) !== null;

    // Every visit to a world starts at its front door.
    placeAtSpawn(scene);
    safe.current.y = runtime.player.y;

    return () => {
      controller.current = null;
      runtime.solidAt = null;
      physics.removeCharacterController(created);
    };
  }, [physics, rapier, scene]);

  // Colliders can only be felt once the world has stepped, so wait for that.
  useAfterPhysicsStep(() => {
    steps.current++;
  });

  useBeforePhysicsStep((stepWorld) => {
    const rigidBody = body.current;
    const shape = collider.current;
    const character = controller.current;
    if (!rigidBody || !shape || !character || steps.current < 2) return;

    const dt = stepWorld.timestep;
    const game = useGameStore.getState();
    const state = locomotion.current;
    const p = runtime.player;
    const position = rigidBody.translation();

    // --- Instant moves (mini-game start, bubble rescue, a jump out of the plane) ---
    const teleport = runtime.teleport;
    if (teleport) {
      runtime.teleport = null;
      runtime.errand = null;
      runtime.turnTo = null;
      const y = teleport.y ?? scene.supportHeight(teleport.x, teleport.z);
      const target = { x: teleport.x, y: y + PLAYER.centerHeight + SKIN, z: teleport.z };
      rigidBody.setTranslation(target, true);
      rigidBody.setNextKinematicTranslation(target);
      state.vx = state.vz = state.vy = 0;
      state.jumping = false;
      state.chute = false;
      const { push } = teleport;
      if (push) jumpOut(state, push);
      if (teleport.yaw !== undefined) state.yaw = teleport.yaw;
      p.x = teleport.x;
      p.y = y;
      p.z = teleport.z;
      p.yaw = state.yaw;
      p.speed = push ? Math.hypot(push.vx, push.vz) : 0;
      p.verticalSpeed = state.vy;
      p.grounded = !push;
      p.chute = state.chute;
      return;
    }

    // --- Carried on his sled, on Skye's back, up the rock or in a cabin: he goes where he is taken ---
    const carry = carried();
    if (carry) {
      consumeJump();
      runtime.errand = null;
      runtime.turnTo = null;
      rigidBody.setNextKinematicTranslation({ x: carry.x, y: carry.y + PLAYER.centerHeight + SKIN, z: carry.z });
      state.vx = state.vz = state.vy = 0;
      state.jumping = false;
      state.chute = false;
      state.yaw = carry.yaw;
      p.x = carry.x;
      p.y = carry.y;
      p.z = carry.z;
      p.yaw = carry.yaw;
      p.speed = 0;
      // Hopping into what carries him, or out of it, he is in the air as in any hop.
      p.verticalSpeed = carry.hops ?? 0;
      p.grounded = carry.hops === undefined;
      p.inWater = false;
      p.chute = false;
      p.running = false;
      p.sinceJump += dt;
      p.sinceLand += dt;
      p.sincePaddle += dt;
      return;
    }

    // --- What does the player want? ---
    let moveX = 0;
    let moveZ = 0;
    let run = false;
    let jump = false;
    let jumpHeld = false;
    let face: number | undefined;
    if (!isInputBlocked(game)) {
      const move = readMove();
      const sin = Math.sin(runtime.camera.yaw);
      const cos = Math.cos(runtime.camera.yaw);
      // Forward is away from the camera; right is to the camera's right.
      moveX = sin * move.y - cos * move.x;
      moveZ = cos * move.y + sin * move.x;
      run = wantsRun(move.magnitude);
      jump = consumeJump();
      jumpHeld = input.jumpHeld;
      // --- Nobody steers him: then he goes to what has been touched, or turns to what he helps with ---
      if (move.magnitude > 0 || jump) {
        runtime.errand = null;
        runtime.turnTo = null;
      } else if (runtime.errand?.state === "going") {
        const step = errandStep(runtime.errand, position, dt);
        moveX = step.x;
        moveZ = step.z;
        run = step.run;
      } else if (runtime.turnTo !== null) {
        face = runtime.turnTo;
        if (Math.abs(angleDelta(state.yaw, face)) < TURNED) runtime.turnTo = null;
      }
    } else {
      consumeJump();
      // A reward card only holds him up: he goes on to what was touched when it is put away.
      if (hasOtherThings(game)) runtime.errand = null;
      runtime.turnTo = null;
      // Turn to face whoever, or whatever, has Milo's attention.
      if (game.dialog) {
        const speaker = game.dialog.script.speaker;
        const friend = scene.npcs.find((npc) => npc.id === speaker);
        // Partly to the child as well, as the friend does: see talkShot.ts.
        if (friend) face = Math.atan2(friend.x - position.x, friend.z - position.z) - runtime.talkMilo;
      } else if (game.minigame) {
        const host = MINIGAMES[game.minigame.id].host;
        const stage = scene.npcs.find((npc) => npc.id === host)?.stage;
        if (stage) face = Math.atan2(stage.x - position.x, stage.z - position.z);
      }
    }

    const wasGrounded = p.grounded;
    // Where a hop is an answer or a note, each one is asked for by itself.
    const strict = game.activity !== null || game.tune !== null;
    if (pushing.current >= PUSHES) {
      pushing.current = 0;
      jump = true;
    }
    const onIce = scene.slippery(position.x, position.z);
    const here = { x: position.x, y: position.y - PLAYER.centerHeight, z: position.z };
    const air = scene.chute ? airAround(scene, here, state.chute) : undefined;
    const step = stepLocomotion(
      state,
      {
        moveX,
        moveZ,
        run,
        jump,
        jumpHeld,
        strict,
        height: here.y,
        air,
        grounded: wasGrounded,
        inWater: p.inWater,
        onIce,
        face,
      },
      dt,
      // The moon pulls half as hard: the same jump goes twice as high. Under the sea Milo swims.
      tuningIn(scene),
    );
    if (step.opened) gameEvents.emit("chute-open", { lifted: step.lifted });
    const fallSpeed = Math.max(0, -state.vy);
    // Whoever hops over something springy comes down on it, and does not sail just over it. Under his parachute he goes where he steers.
    const springy = springyThings(scene, useProgressStore.getState().progress[scene.id].jobs);
    if (!state.chute) landOnSpringy(state, here, springy, tuningIn(scene));

    // --- The ground may move by itself, and take him along: a moving pavement, or a big gear lying flat ---
    const ground = wasGrounded ? carriedAt(scene.movers, here.x, here.z, here.y) : STILL;
    state.yaw += ground.spin * dt;
    const [dx, dz] = [(state.vx + ground.vx) * dt, (state.vz + ground.vz) * dt];

    // --- The sea is too deep for a little bunny: slide along the shore instead. A bridge's deck holds him up over deep water, and high up there is no shore. ---
    const high = air !== undefined && (state.chute || air.below > PLAYER.chuteOpens);
    const allowed = high ? { dx, dz } : keepOnLand(position.x, position.z, dx, dz, scene.supportHeight, scene.config.deepWaterLimit);
    if (allowed.dx !== dx) state.vx = 0;
    if (allowed.dz !== dz) state.vz = 0;
    const wanted = Math.hypot(moveX, moveZ) * (run ? PLAYER.runSpeed : PLAYER.walkSpeed);
    const held = (allowed.dx !== dx || allowed.dz !== dz) && Math.hypot(allowed.dx, allowed.dz) < wanted * dt * 0.35;
    // On his way by himself he only goes round the water.
    const answer = pushOut(deep.current, held && runtime.errand === null, runtime.time, dt);
    if (answer) gameEvents.emit("deep", {});
    if (answer === "say" && game.activity === null) gameEvents.emit("tip", { line: deepLine(scene.id) });

    // --- Let the physics engine resolve the move against the world ---
    if (state.vy > 0) character.disableSnapToGround();
    else character.enableSnapToGround(SNAP_DISTANCE);
    character.computeColliderMovement(shape, { x: allowed.dx, y: step.dy, z: allowed.dz });
    const moved = character.computedMovement();
    let grounded = character.computedGrounded();
    const next = { x: position.x + moved.x, y: position.y + moved.y, z: position.z + moved.z };
    // A cloud holds him too, if he comes down on it from above.
    const cloud = state.vy <= 0 ? caughtByCloud(scene.clouds, here.y, { ...next, y: next.y - PLAYER.centerHeight }) : null;
    if (cloud !== null) {
      next.y = cloud + PLAYER.centerHeight;
      grounded = true;
    }
    rigidBody.setNextKinematicTranslation(next);

    // Bumped his head: stop rising.
    if (step.dy > 0 && moved.y < step.dy * 0.5) state.vy = Math.min(state.vy, 0);

    const feet = next.y - PLAYER.centerHeight;

    // --- Bouncy mushrooms and snow tubes ---
    if (grounded && state.vy <= 0) {
      for (const bouncer of springy) {
        const onCap =
          Math.hypot(next.x - bouncer.x, next.z - bouncer.z) < bouncer.capRadius &&
          Math.abs(feet - (bouncer.y + bouncer.capHeight)) < 0.3;
        if (onCap) {
          bounceUp(state, bouncer.bounceSpeed);
          grounded = false;
          p.sinceJump = 0;
          gameEvents.emit("bounce", { on: bouncer.id });
          break;
        }
      }
    }

    // --- Report what happened: how far his own legs took him, whatever the ground did ---
    const travelled = legsDid(moved.x, moved.z, ground, dt);
    const speed = travelled / dt;
    const asked = { x: moveX, z: moveZ, speed, wanted };
    const pushes = grounded && !strict && scene.swim === undefined && pushesAgainst({ x: next.x, y: feet, z: next.z }, asked, springy, jumpHeightIn(scene));
    pushing.current = pushes ? pushing.current + dt : 0;
    if (step.jumped) {
      p.sinceJump = 0;
      gameEvents.emit("jump", {});
    }
    if (step.paddled) {
      p.sincePaddle = 0;
      gameEvents.emit("paddle", {});
    }
    const inWater = grounded && feet < scene.config.seaLevel - 0.08;
    const pool = grounded ? poolAt(scene.id, next.x, next.z) : null;
    if (grounded && !wasGrounded && state.airTime > 0.14) {
      p.sinceLand = 0;
      p.landImpact = fallSpeed;
      gameEvents.emit("land", { speed: fallSpeed, wet: inWater ? "water" : pool?.kind });
    }
    if (grounded && travelled > 0) {
      const pace = clamp((speed - PLAYER.walkSpeed) / (PLAYER.runSpeed - PLAYER.walkSpeed), 0, 1);
      const before = Math.floor(p.stride);
      p.distance += travelled;
      p.stride += travelled / lerp(WALK_STEP, RUN_STEP, pace);
      if (Math.floor(p.stride) !== before) {
        const surface = inWater ? "water" : pool ? pool.kind : scene.slippery(next.x, next.z) ? "ice" : (scene.groundAt?.(next.x, next.z) ?? scene.ground);
        gameEvents.emit("step", { surface, running: pace > 0.5 });
      }
    }

    p.x = next.x;
    p.y = feet;
    p.z = next.z;
    p.yaw = state.yaw;
    p.speed = speed;
    p.verticalSpeed = state.vy;
    p.grounded = grounded;
    p.inWater = inWater;
    p.chute = state.chute && !grounded;
    p.running = run && speed > PLAYER.walkSpeed;
    p.sinceJump += dt;
    p.sinceLand += dt;
    p.sincePaddle += dt;

    // --- Safety net: remember dry ground, and float back to it if anything goes wrong ---
    const s = safe.current;
    const walkable = scene.groundHeight(next.x, next.z) > scene.config.deepWaterLimit;
    if (grounded && feet > 0.4 && walkable) {
      s.timer += dt;
      if (s.timer > 0.5) {
        s.timer = 0;
        s.x = next.x;
        s.y = feet;
        s.z = next.z;
      }
    }
    // Under his parachute he may be far out over the sea: the wind brings him back.
    if (!state.chute && isLost(next.x, feet, next.z, scene.config.size) && runtime.time - s.rescuedAt > 1) {
      s.rescuedAt = runtime.time;
      runtime.teleport = { x: s.x, z: s.z, y: s.y + 0.05 };
      gameEvents.emit("rescued", {});
    }
  });

  // After physics has moved (and smoothed) the body, publish where Milo is drawn this frame.
  useFrame(() => {
    const drawn = visual.current;
    const holder = drawn?.parent;
    if (!drawn || !holder) return;
    const carry = carried();
    if (carry) {
      // Carried, he is drawn exactly where he is this frame, on his sled or on Skye, not a smoothed step behind.
      drawn.position.set(carry.x - holder.position.x, carry.y - holder.position.y, carry.z - holder.position.z);
      runtime.view.x = carry.x;
      runtime.view.y = carry.y;
      runtime.view.z = carry.z;
      return;
    }
    drawn.position.set(0, -PLAYER.centerHeight - sunkInPool(scene.id, holder.position.x, holder.position.y - PLAYER.centerHeight, holder.position.z), 0);
    runtime.view.x = holder.position.x;
    runtime.view.y = holder.position.y - PLAYER.centerHeight;
    runtime.view.z = holder.position.z;
  }, FRAME.milo);

  return (
    <RigidBody
      ref={body}
      type="kinematicPosition"
      colliders={false}
      position={[spawn.x, scene.groundHeight(spawn.x, spawn.z) + PLAYER.centerHeight + 0.05, spawn.z]}
      enabledRotations={[false, false, false]}
    >
      <CapsuleCollider ref={collider} args={[PLAYER.halfHeight, PLAYER.radius]} />
      <group ref={visual} position={[0, -PLAYER.centerHeight, 0]}>
        <Milo />
      </group>
    </RigidBody>
  );
}
