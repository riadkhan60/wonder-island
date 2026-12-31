"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { talking } from "@/game/audio/director";
import { clamp, dampAngle } from "@/game/core/math";
import { input, jumpNow } from "@/game/input/input";
import { reinsFor, type PressKeys } from "@/game/logic/actionInput";
import { activityPony } from "@/game/logic/activities";
import { bubbleStopNear } from "@/game/logic/bubbleRide";
import { PONY, RESTING, type Pony } from "@/game/logic/pony";
import { gameEvents } from "@/game/state/events";
import { atTheWheel, kartNow, useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { inUsualLetters } from "../../lib/usualLetters";
import { fastShare } from "../canyon/drive";
import { carryInCabin, newCarry } from "../peaks/carry";
import { dampShot, newShot } from "../peaks/shots";
import { bubbleShot, floating, newFloatEye } from "./bubbleView";
import { Leap, isWordGame, miloAt, wordShot, type Leaping } from "./castleKit";
import { castleView } from "./castleView";
import { pressKeys } from "./presses";
import { MEADOW_SHOT, RIDE_SHOT, carryOnPony, dominoHow, lookAt, movePony, newNotice, newRideEye, notice, rideShot, treatAt } from "./riding";

/** Before Milo's controller and the physics step, so he is carried to where Domino is this very frame. */
const BEFORE_THE_CONTROLLER = -60;
/** After the controller has put him where he is carried, and before he is drawn. */
const BEFORE_HE_IS_DRAWN = -30;

/** How hard he comes down from a hop (see `landImpact`), and how quickly he turns to where the next one goes. */
const LANDS = 7;
const TURNS = 12;

/** Domino as she is now: in the game ridden on her, or about the castle between the games. Null while she is out of sight. */
function dominoNow(game: ReturnType<typeof useGameStore.getState>): Pony | null {
  if (game.activity) return activityPony(game.activity.game);
  const kart = kartNow(game);
  return kart && { kart, mind: game.drive?.pony ?? RESTING };
}

/** Children who ask their device for less motion float without the bubble's bobbing. */
const lessMotion = typeof window !== "undefined" && "matchMedia" in window ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

/** Has Milo drawn as he is in a jump: his feet tucked up on the way, and a little squash when he comes down. */
function hopLike({ air, rising, landed }: Leaping): void {
  const p = runtime.player;
  p.grounded = !air;
  p.verticalSpeed = rising;
  p.sinceLand = landed;
  p.landImpact = LANDS;
}

/**
 * Runs Storybook Castle's games, its riding and its bubble every frame.
 * Between games Domino is ridden with the stick, the arrow keys and the
 * buttons, and one of Esme's bubbles carries Milo over the castle. While one
 * of the six games is on it moves that game on, and turns each key that has
 * just gone down into a press of the game's own buttons. It tells Milo's
 * controller where he is, in the saddle, in the bubble or beside what he
 * plays with, and the camera what to look at.
 */
export function CastleGames() {
  const held = useRef({
    carry: newCarry(),
    target: newShot(),
    shot: newShot(),
    eye: newRideEye(),
    float: newFloatEye(),
    noticed: newNotice(),
    /** Milo at the word games: his way over the stones, how he is turned, and how he is seen now; null when none is on. */
    leap: new Leap(),
    facing: 0,
    way: null as Leaping | null,
    /** Whether the camera was told where to look last frame; the first frame of a view starts right on it. */
    framed: false,
    /** The keys that were down last frame: a press is a key that has just gone down. */
    keys: { left: false, right: false, up: false, down: false, jump: false } as PressKeys,
  });

  useEffect(() => {
    const quiet = gameEvents.on("kart-out", () => {
      castleView.thanked = runtime.time;
    });
    return () => {
      quiet();
      runtime.carry = null;
      runtime.shot = null;
      runtime.shotKeepsMilo = true;
      runtime.racing = false;
      useGameStore.getState().setNearBubble(null);
      castleView.shown = false;
      castleView.riders = null;
      castleView.thanked = null;
    };
  }, []);

  useFrame((three, rawDelta) => {
    const h = held.current;
    const now = runtime.time;
    let game = useGameStore.getState();
    const playing = game.phase === "playing";
    const dt = playing ? clamp(rawDelta, 0, 0.1) : 0;

    // --- Move on the game that is on, with the presses of its buttons; or ride, between the games. ---
    const on = game.activity;
    const jump = jumpNow();
    const reins = reinsFor(input.keys, input.stick, jump);
    const milo = { x: runtime.player.x, z: runtime.player.z };
    const { keys } = h;
    const before = { ...keys };
    keys.left = input.keys.left;
    keys.right = input.keys.right;
    keys.up = input.keys.up;
    keys.down = input.keys.down;
    keys.jump = jump;
    if (on) {
      if (on.status === "playing" && playing) {
        game.tickActivity(now, { ...reins, milo, talking: talking() });
        pressKeys(on.id, keys, before);
      }
    } else {
      game.tickDrive(now, reins, milo);
      game.tickBubble(now);
    }
    game = useGameStore.getState();
    const { bubble } = game;
    game.setNearBubble(playing && !bubble && !on && !atTheWheel(game) ? bubbleStopNear(milo) : null);
    const played = game.activity?.game;
    // Everyone is in the Gallop: nobody is left standing about the castle.
    runtime.racing = played?.id === "galloping";

    // --- Where Domino is drawn. She is out of sight while a game is played standing up. ---
    const pony = dominoNow(game);
    const seated = pony !== null && atTheWheel(game);
    castleView.shown = pony !== null;
    if (pony) {
      if (seated) castleView.thanked = null;
      const treat = castleView.thanked === null ? null : treatAt(now - castleView.thanked);
      // She turns to Milo for her apple, and looks up when he comes to her.
      const seen = seated || treat ? null : notice(h.noticed, pony.kart, milo, now);
      const look = treat ? lookAt(pony.kart, milo) : (seen ?? 0);
      movePony(castleView.domino, pony.kart, dominoHow(pony, seated || treat !== null || seen !== null, look), dt, treat?.munch ?? 0);
    }

    // --- Milo in the saddle, with the camera riding along behind. ---
    if (seated) {
      carryOnPony(castleView.domino, pony.kart.speed, h.carry);
      rideShot(pony.kart, h.eye, dt, h.target, played?.id === "reading" ? MEADOW_SHOT : RIDE_SHOT, fastShare(pony.kart.speed, PONY.tops.gallop, lessMotion?.matches ?? false));
    } else h.eye.last = null;

    // --- Milo in a bubble, on his way over the castle, with the camera floating along behind. ---
    if (bubble) {
      const at = floating(bubble, now, lessMotion?.matches);
      carryInCabin({ x: at.x, y: at.y, z: at.z, facing: at.yaw }, h.carry);
      if (!h.framed) h.float = newFloatEye();
      h.target.wider = 0;
      bubbleShot(at, h.float, dt, h.target);
    }

    // --- Milo at a game of words: beside what he plays with, or on his way over the stones of the moat. ---
    const words = played && isWordGame(played) ? played : null;
    if (words) {
      const spot = miloAt(words);
      if (!h.way) {
        h.leap.reset();
        h.facing = spot.yaw;
      }
      h.way = h.leap.follow(spot, dt);
      h.facing = dampAngle(h.facing, spot.yaw, TURNS, dt);
      carryInCabin({ x: h.way.x, y: h.way.y, z: h.way.z, facing: h.facing }, h.carry);
      h.target.wider = 0;
      const { width, height } = inUsualLetters(three.size);
      wordShot(words, width, height, h.target);
    } else h.way = null;

    const framed = seated || bubble !== null || words !== null;
    runtime.carry = framed ? h.carry : null;
    runtime.shot = framed ? dampShot(h.shot, h.target, dt, !h.framed || (seated && h.eye.put)) : null;
    // What is read must be seen; what stands between the camera and Milo steps aside only where he is what to look at.
    runtime.shotKeepsMilo = words === null;
    h.framed = framed;
  }, BEFORE_THE_CONTROLLER);

  // Whoever is carried has his feet on something, as far as the controller knows: in the middle of a hop he has not.
  useFrame(() => {
    const { way } = held.current;
    if (way) hopLike(way);
  }, BEFORE_HE_IS_DRAWN);

  return null;
}
