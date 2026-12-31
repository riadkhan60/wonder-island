"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { expDamp } from "@/game/core/math";
import { once } from "@/game/core/once";
import { consumeJump, input, readMove } from "@/game/input/input";
import { asksTheWay, type FlightState } from "@/game/logic/eagleFlight";
import type { RaceState } from "@/game/logic/sledRace";
import { holdDirection, newPick, steerFor } from "@/game/logic/actionInput";
import { ACTIVITY_HOSTS } from "@/game/logic/activities";
import { IDLE } from "@/game/logic/kart";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { getWorld } from "@/game/world/worlds";
import { getFriendModel } from "../../characters/friendParts";
import { inUsualLetters } from "../../lib/usualLetters";
import { actionView, type DrawnSled } from "./actionView";
import { cableCar, riderPose } from "./cable";
import { carryInCabin, carryOnRock, carryOnSkye, carryOnSled, newCarry } from "./carry";
import { followSlide, newSlideTrack, skyePlace, sledPlace, slidingSled, type SkyePlace, type SlideTrack } from "./rides";
import { climbShot, dampShot, flightShot, herdHeading, herdShot, newShot, raceShot } from "./shots";

/**
 * How quickly things settle after what the game says, each a rate per
 * second: Milo's lean after the steering, and the drawn Skye's tip and lean
 * after her place, and after how fast she is being steered up or down.
 */
const SETTLE = { steer: 6, skyeTurn: 8, skyeRise: 5 } as const;

/** Lola, who stands by the lambs' gate, and how tall she is. */
const lola = once(() => {
  const friend = getWorld("peaks").npcs.find((npc) => npc.id === ACTIVITY_HOSTS.herding)!;
  return { ...friend, tall: getFriendModel(friend.species).height };
});

/** Who is not in their usual place while Skye flies Milo about, and at any other time. */
const FLIER = [ACTIVITY_HOSTS.flying] as const;
const NOBODY = [] as const;

/** Before Milo's controller and the physics step, so he is carried to where the games put him this very frame. */
const BEFORE_THE_CONTROLLER = -60;

/**
 * Runs Breezy Peaks' action games every frame: steers them with the joystick,
 * the arrow keys and the buttons, and tells Milo's controller where he is
 * carried (in a cable-car cabin, on his sled, on Skye's back, up the climbing
 * rock) and the camera what to show while he races, flies and climbs.
 */
export function ActionGames() {
  const held = useRef({
    carry: newCarry(),
    target: newShot(),
    shot: newShot(),
    /** Whether a game framed the camera last frame; the first frame of a shot starts right on it. */
    framed: false,
    /** Which way the picture looks as a round among the lambs begins. */
    heading: 0,
    /** The steering as Milo leans with it. */
    steer: 0,
    /** The hold the stick pointed at last frame, so holding it there picks it only once. */
    pointed: null as 0 | 1 | 2 | null,
    /** Skye as she is drawn, how high above her loop she was last frame, and how fast that is changing. */
    skye: null as SkyePlace | null,
    rise: 0,
    riseRate: 0,
    /** Each sled as it was last frame, Milo's first, to see how fast it slides across the run, and as it is drawn. */
    tracks: [newSlideTrack(), newSlideTrack(), newSlideTrack(), newSlideTrack()],
    sleds: [] as DrawnSled[],
  });

  useEffect(
    () => () => {
      runtime.carry = null;
      runtime.shot = null;
      runtime.shotKeepsMilo = true;
      runtime.away = NOBODY;
      actionView.skye = null;
      actionView.sleds = null;
      actionView.lambs = [];
      actionView.whooshAt = null;
    },
    [],
  );

  useFrame((three, rawDelta) => {
    const dt = Math.min(rawDelta, 0.1);
    const h = held.current;
    const now = runtime.time;
    let game = useGameStore.getState();
    const playing = game.phase === "playing";

    // --- Steer the game that is on. ---
    const session = game.activity;
    if (session && session.status === "playing" && playing) {
      const move = readMove();
      if (session.id === "climbing") {
        // A fresh push left, up or right picks a hold; jump picks the middle one. Milo does not hop off the rock.
        const pointed = holdDirection(move);
        const pick = newPick(pointed, h.pointed, consumeJump());
        h.pointed = pointed;
        if (pick !== null) game.pickHold(pick);
      }
      const steer = steerFor(session.id, move, input.jumpHeld);
      // The mountain's games are steered only: no pedals.
      game.tickActivity(now, { ...IDLE, steer, milo: { x: runtime.player.x, z: runtime.player.z } });
      h.steer = expDamp(h.steer, session.id === "racing" ? steer : 0, SETTLE.steer, dt);
      game = useGameStore.getState();
    } else if (playing) {
      h.steer = expDamp(h.steer, 0, SETTLE.steer, dt);
    }

    // --- Carry Milo, and frame the shot. ---
    const { activity, ride } = game;
    let carried = false;
    let framed = false;
    h.target.leaves = undefined;
    if (activity) {
      const { carry, target } = h;
      switch (activity.game.id) {
        case "racing": {
          const race = activity.game.state;
          const [milo] = drawSleds(h, race, playing ? dt : 0);
          carryOnSled(milo.place, milo.speed, h.steer, carry);
          raceShot(race.milo, race.taken, target);
          carried = framed = true;
          break;
        }
        case "flying": {
          const skye = drawSkye(h, activity.game.state, now, playing ? dt : 0);
          carryOnSkye(skye, activity.game.state.speed, carry);
          flightShot(skye, target, asksTheWay(activity.game.state));
          carried = framed = true;
          break;
        }
        case "climbing":
          carryOnRock(activity.game.state, now, carry);
          climbShot(carry, target);
          carried = framed = true;
          break;
        case "herding": {
          // Among the lambs Milo walks about on his own feet, with the usual camera. Only as a round begins does the picture show them from close up, and it goes on looking that way.
          const herd = activity.game.state;
          if (!herd.shown) break;
          const { width, height } = inUsualLetters(three.size);
          if (!h.framed) h.heading = herdHeading(herd, runtime.view, lola(), lola().tall, width, height, runtime.camera);
          herdShot(herd, h.heading, width, height, target);
          framed = true;
          break;
        }
      }
    } else if (ride) {
      carryInCabin(riderPose(ride, cableCar.bottomSide, now), h.carry);
      carried = true;
    }
    if (activity?.game.id !== "flying") h.skye = null;
    actionView.skye = h.skye;
    if (activity?.game.id === "racing") {
      actionView.sleds = h.sleds;
      actionView.whooshAt = activity.game.state.boostAt;
    } else {
      // The next race starts from still, wherever its sleds are set.
      for (const track of h.tracks) track.started = false;
      actionView.sleds = null;
      actionView.whooshAt = null;
    }
    // While Skye flies Milo about she is drawn on the wing, not standing in her nest.
    runtime.away = h.skye ? FLIER : NOBODY;
    runtime.carry = carried ? h.carry : null;
    if (framed) {
      runtime.shot = dampShot(h.shot, h.target, playing ? dt : 0, !h.framed);
    } else {
      runtime.shot = null;
    }
    // Close to the lambs Milo is not in the picture, and nothing has to melt away before him.
    runtime.shotKeepsMilo = !framed || activity?.id !== "herding";
    h.framed = framed;
  }, BEFORE_THE_CONTROLLER);

  return null;
}

/**
 * Where Skye is drawn: where the flight has her, her nose tipping as she is
 * steered up or down, and her tip and lean settling smoothly after it, so a
 * sudden pull on the stick or the glide home never jerks her (or Milo) round.
 */
/**
 * Where the sleds are drawn: where the race has them, each nose turned the
 * way it is sliding across the run, settled smoothly. Milo's sled first, so
 * he sits right on it, then the marmots'.
 */
function drawSleds(h: { tracks: SlideTrack[]; sleds: DrawnSled[] }, race: RaceState, dt: number): DrawnSled[] {
  h.sleds.length = 0;
  const sleds = [race.milo, ...race.marmots];
  for (let i = 0; i < sleds.length; i++) {
    const sled = sleds[i];
    const slide = followSlide(h.tracks[i], sled, dt);
    h.sleds.push({ rider: i === 0 ? "milo" : race.marmots[i - 1].id, place: slidingSled(sledPlace(sled), slide), speed: sled.speed, slide });
  }
  return h.sleds;
}

function drawSkye(h: { skye: SkyePlace | null; rise: number; riseRate: number }, state: FlightState, now: number, dt: number): SkyePlace {
  const first = h.skye === null;
  const rate = !first && dt > 0 && state.phase === "loop" ? (state.rise - h.rise) / dt : 0;
  h.rise = state.rise;
  if (first) h.riseRate = 0;
  else if (dt > 0) h.riseRate = expDamp(h.riseRate, rate, SETTLE.skyeRise, dt);
  const place = skyePlace(state, now, h.riseRate);
  if (!h.skye) {
    h.skye = place;
    return place;
  }
  const drawn = h.skye;
  drawn.x = place.x;
  drawn.y = place.y;
  drawn.z = place.z;
  drawn.yaw = place.yaw;
  drawn.spread = place.spread;
  drawn.pitch = expDamp(drawn.pitch, place.pitch, SETTLE.skyeTurn, dt);
  drawn.roll = expDamp(drawn.roll, place.roll, SETTLE.skyeTurn, dt);
  return drawn;
}
