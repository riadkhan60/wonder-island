"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { talking } from "@/game/audio/director";
import { clamp } from "@/game/core/math";
import { input, jumpNow } from "@/game/input/input";
import { hoverFor, pressesFor, type PressKeys } from "@/game/logic/actionInput";
import { CITY_AIR, CITY_CUP } from "@/game/logic/cityDriving";
import { asHover, HOVER, type Hover } from "@/game/logic/hover";
import { hoverGuide } from "@/game/logic/hoverCup";
import type { BenchState } from "@/game/logic/workbench";
import { atTheWheel, kartNow, useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { lessMotion } from "../../camera/CameraRig";
import { inUsualLetters } from "../../lib/usualLetters";
import { fastShare, followHeading } from "../canyon/drive";
import { newCarry } from "../peaks/carry";
import { dampShot, newShot } from "../peaks/shots";
import { cityView, type DrawnRacer } from "./cityView";
import { benchShot, carryAtBench, isBench } from "./play";
import { carryInRacer, closingShot, crouching, racerPlace, racerShot, rejoice } from "./hoverRide";
import type { RacerDriver } from "./racers";

/** Before Milo's controller and the physics step, so that he is carried to where the racer is this very frame. */
const BEFORE_THE_CONTROLLER = -60;

/** A racer to be drawn this frame, `dt` seconds after the last, in the place kept for the `index`th. */
function drawRacer(index: number, driver: RacerDriver, hover: Hover, now: number, dt: number): DrawnRacer {
  const { racers } = cityView;
  const drawn = (racers[index] ??= { driver, hover, crouch: 0, place: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 } });
  drawn.driver = driver;
  drawn.hover = hover;
  drawn.crouch = crouching(drawn.crouch, hover.waits, dt);
  racerPlace(hover, now, index, CITY_AIR, drawn.place, drawn.crouch);
  return drawn;
}

/**
 * Runs Cogwheel City's games and its driving every frame. Between games it
 * drives Milo's racer with the stick, the arrow keys and the buttons. While one
 * of the six games is on it moves that game on, and turns each key that has
 * just gone down into a press of the game's own buttons. It tells Milo's
 * controller where he is, at the wheel or beside what he plays with, and the
 * camera what to look at.
 */
export function CityGames() {
  const held = useRef({
    carry: newCarry(),
    target: newShot(),
    shot: newShot(),
    /** Whether the camera was told where to look last frame; the first frame of a view starts right on it. */
    framed: false,
    /** When Milo came home from the race whose end is being looked at, by the clock of the scenery; and when everybody was there. */
    homeAt: null as number | null,
    allAt: null as number | null,
    /** The keys that were down last frame: a press is a key that has just gone down. */
    keys: { left: false, right: false, up: false, down: false, jump: false } as PressKeys,
  });

  useEffect(
    () => () => {
      runtime.carry = null;
      runtime.shot = null;
      runtime.shotKeepsMilo = true;
      runtime.racing = false;
      runtime.foundRide = false;
      cityView.racers.length = 0;
    },
    [],
  );

  useFrame((three, rawDelta) => {
    const h = held.current;
    const now = runtime.time;
    let game = useGameStore.getState();
    const playing = game.phase === "playing";
    const dt = playing ? clamp(rawDelta, 0, 0.1) : 0;

    // --- Move on the game that is on, with the presses of its buttons; or drive, between the games. ---
    const on = game.activity;
    const jump = jumpNow();
    const hands = hoverFor(input.keys, input.stick, jump);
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
        // At the benches the words and what is to be listened for wait for each other.
        game.tickActivity(now, { ...hands, milo, talking: isBench(on.id) && talking() });
        for (const press of pressesFor(on.id, keys, before)) game.pressActivity(press);
      }
    } else {
      game.tickDrive(now, hands, milo);
    }
    game = useGameStore.getState();
    const played = game.activity?.game;

    // --- Where the racers are drawn: his, out of sight while a game is played standing up, and in the Hover Cup everybody's. ---
    const kart = kartNow(game);
    let count = 0;
    let mine: DrawnRacer | null = null;
    if (kart) mine = drawRacer(count++, "milo", asHover(kart), now, dt);
    if (played?.id === "hovering") for (const rival of played.state.rivals) drawRacer(count++, rival.id, rival.racer, now, dt);
    cityView.racers.length = count;
    // Once Milo is home the camera goes round to the front of them all, and when the last is there they bob with joy.
    const ending = played?.id === "hovering" && (played.state.phase === "finish" || played.state.phase === "done");
    const wasEnding = h.homeAt !== null;
    h.homeAt = ending ? (h.homeAt ?? now) : null;
    h.allAt = ending && played.state.phase === "done" ? (h.allAt ?? now) : null;
    if (h.allAt !== null) for (const [i, { place }] of cityView.racers.entries()) rejoice(now - h.allAt, i, place);
    cityView.way = played?.id === "hovering" ? (hoverGuide(played.state, CITY_CUP)?.yaw ?? null) : null;
    runtime.racing = runtime.foundRide = played?.id === "hovering";

    // --- Milo at the wheel, and the camera behind him; or beside what he plays with, and the camera on that. ---
    const seated = mine !== null && atTheWheel(game);
    const session = game.activity;
    const bench = session && isBench(session.id) ? session.id : null;
    const { width, height } = inUsualLetters(three.size);
    cityView.driven = seated;
    if (mine && seated) {
      runtime.carry = carryInRacer(mine.place, mine.hover, h.carry);
      cityView.heading = h.framed ? followHeading(cityView.heading, mine.hover.yaw, dt) : mine.hover.yaw;
      const calm = lessMotion?.matches ?? false;
      racerShot(mine.hover, cityView.heading, h.target, fastShare(mine.hover.speed, HOVER.top, calm));
      if (h.homeAt !== null) closingShot(now - h.homeAt, { ...h.target }, width / height, height, calm, h.target);
      // From the front of them all back behind him, for the next race or the way home, is a cut.
      runtime.shot = dampShot(h.shot, h.target, dt, !h.framed || (wasEnding && !ending) || (calm && ending));
      runtime.shotKeepsMilo = true;
    } else if (session && bench) {
      runtime.carry = carryAtBench(bench, h.carry);
      const { phase, turn } = session.game.state as BenchState & { turn: number };
      h.target.wider = 0;
      benchShot(bench, session.round, width, height, h.target, phase !== "play", turn);
      runtime.shot = dampShot(h.shot, h.target, dt, !h.framed || (lessMotion?.matches ?? false));
      // The view is of what is played with, not of Milo: nothing melts away round him.
      runtime.shotKeepsMilo = false;
    } else if (h.framed) {
      // Once only: a ride through the letter tube carries him too, and says so itself.
      runtime.carry = null;
      runtime.shot = null;
      runtime.shotKeepsMilo = true;
    }
    h.framed = seated || bench !== null;
  }, BEFORE_THE_CONTROLLER);

  return null;
}
