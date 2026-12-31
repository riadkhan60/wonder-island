"use client";

import { useEffect, useState, type PointerEvent as ReactPointerEvent } from "react";
import { holdJump, queueJump } from "@/game/input/input";
import { jumpAction } from "@/game/logic/narration";
import { brakeHelps } from "@/game/logic/railDrive";
import { rideLine } from "@/game/logic/rideLines";
import { vehicleIn } from "@/game/logic/vehicles";
import { actionNow, atTheWheel, isInputBlocked, onWings, useGameStore } from "@/game/state/gameStore";
import { useWorld } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import type { WorldId } from "@/game/world/types";
import { useTouchMode } from "../hooks/useTouchMode";
import { jumpIcon, KeyboardHints, KeyCard } from "../kit/Bits";
import { Button } from "../kit/Button";
import { Key } from "../kit/Fields";
import { Icon } from "../kit/Icon";
import { freeDriveHints, wingsHints } from "./actionPad";
import { planeKeys } from "./airfieldPad";
import { PlanePad } from "./AirfieldPads";
import { HoverPad } from "./CityPads";
import { hoverKeys } from "./cityPad";
import { PonyPad } from "./CastleButtons";
import { ponyHints } from "./castlePad";
import { Joystick } from "./Joystick";
import { controlsNow, playButton } from "./playButton";
import { engineKeys } from "./railwayPad";
import { DrivePad, ScoopButton, WingsPad } from "./Steering";
import { TrainPad } from "./TrainPad";
import { useFirstSteps } from "./useFirstSteps";

/**
 * Jumps the moment it is touched; waiting for the finger to lift would feel
 * late. Under the sea, keeping the finger on it keeps Milo paddling upwards,
 * and the button is called Swim up.
 */
function JumpButton({ world }: { world: WorldId }) {
  const press = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.setAttribute("data-pressed", "");
    queueJump();
    holdJump(true);
  };
  const lift = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.currentTarget.removeAttribute("data-pressed");
    holdJump(false);
  };
  // The button goes away when a card opens: a finger still on it must not keep paddling afterwards.
  useEffect(() => () => holdJump(false), []);

  return (
    <button
      type="button"
      className="btn btn--sky btn--round btn--xl pad__jump"
      aria-label={jumpAction(world)}
      onPointerDown={press}
      onPointerUp={lift}
      onPointerCancel={lift}
      onPointerLeave={lift}
      // Pressed with the keyboard instead of a finger.
      onClick={(event) => {
        if (event.detail === 0) queueJump();
      }}
    >
      <Icon name={jumpIcon(world)} />
    </button>
  );
}

/** The cab between the games: the brake is lit where it is the way on, at the end of a siding. */
function EnginePad() {
  const brake = useGameStore((state) => brakeHelps(state.drive));
  return <TrainPad points glow={brake ? "brake" : null} />;
}

/** Milo has walked this far before the keyboard hints step aside. */
const HINTS_UNTIL_DISTANCE = 14;

function FirstStepsHints({ world, teach }: { world: WorldId; teach: boolean }) {
  // Read once on the way in too: the card steps aside for a prompt and must not flash back after it.
  const [learned, setLearned] = useState(() => runtime.player.distance > HINTS_UNTIL_DISTANCE);

  useEffect(() => {
    if (learned) return;
    const timer = window.setInterval(() => {
      if (runtime.player.distance > HINTS_UNTIL_DISTANCE) setLearned(true);
    }, 500);
    return () => window.clearInterval(timer);
  }, [learned]);

  return learned ? null : <KeyboardHints className="hints--play" world={world} walk="arrows" teach={teach} />;
}

/**
 * Everything the player steers with while exploring: joystick and buttons on
 * touch screens, key hints with a keyboard, and one button for whatever the
 * action does now, just as E would: talk to a friend, help at a place that
 * needs it, play the music box, ride the cable car or the letter tube, climb
 * into the balloon or hop into Milo's kart. At the wheel of it, the stick and the jump button give
 * way to the driving games' wheel and pedals, with the action button over the
 * pedals, mostly to hop out; with a keyboard, a card of a kart's keys says so.
 * The digger has its Scoop over the pedals, as in Digger Dig.
 * The hover racer has a pad and keys of its own, with Hop where a kart brakes,
 * and so has the plane, whose Go and Slow are Up and Down once she flies.
 * On Shimmer's back they give way to the stick and two buttons to go up and
 * down, with the button to land over them. On a ride at Lantern Fair there is
 * nothing to steer, and one button to get off.
 * Among Lola's lambs only the stick and jump are left: the round-up's own words
 * and buttons are on screen instead. In Friendship Field the four calls stand
 * where the card for the first steps would be.
 */
export function PlayControls() {
  const blocked = useGameStore(isInputBlocked);
  const action = useGameStore(actionNow);
  const seated = useGameStore(atTheWheel);
  const flying = useGameStore(onWings);
  const aloft = useGameStore((state) => state.drive?.kart.airborne === true);
  const leaving = useGameStore((state) => state.drive?.mode === "stopping");
  const nearby = useGameStore((state) => state.nearbyNpc);
  const nearbyJob = useGameStore((state) => state.nearbyJob);
  const nearCable = useGameStore((state) => state.nearCable);
  const nearRide = useGameStore((state) => state.nearFairRide);
  const inActivity = useGameStore((state) => state.activity !== null);
  const inField = useGameStore((state) => state.chapter?.stage === "field");
  const tune = useGameStore((state) => state.tune?.phase ?? null);
  const interact = useGameStore((state) => state.interact);
  const world = useWorld();
  const touch = useTouchMode();
  // Only where there is nothing but walking to do is anybody shown how.
  const teach = useFirstSteps(world.id, touch, !blocked && !seated && !flying && !inActivity && !inField);

  // On one of the fair's rides Milo is carried along: the way off is all there is to press.
  const riding = action === "ride-out";
  // Unmounting while a card is up also lets go of the joystick. A vehicle's wheel and pedals are only out of sight then: a thumb
  // that stays on Go right through the card goes on counting when the card has gone.
  const shown = controlsNow(blocked, action);
  const away = shown === "none";
  if (away && !(touch && seated && !inActivity)) return null;

  const friend = world.npcs.find((npc) => npc.id === nearby)?.name.split(" ")[0];
  const job = world.job.spots.some((spot) => spot.id === nearbyJob) ? world.job.kind : null;
  const vehicle = vehicleIn(world.id)?.kind;
  const engine = vehicle === "engine";
  const racer = vehicle === "hover";
  const pony = vehicle === "pony";
  const plane = vehicle === "plane";
  const button = playButton(action, { friend, job, tune, cable: nearCable, line: rideLine(world.id).kind, ride: nearRide, vehicle, aloft });
  // Pressed to get out of a moving kart, the button stays down while the kart pulls up to set him down.
  const pressed = leaving && action === "kart-out" ? "" : undefined;

  if (riding && button) {
    return (
      <Button tone={button.tone} size="lg" className="hop-off" onClick={interact}>
        <Icon name={button.icon} />
        {button.label}
        {!touch && <Key>E</Key>}
      </Button>
    );
  }

  if (touch) {
    // A new button for each new thing to do, so that it pops in afresh.
    const round = button && (
      <Button
        key={action}
        round
        size="lg"
        tone={button.tone}
        className={seated ? "kart-pad__action" : flying ? "wings-pad__action" : "pad__talk"}
        aria-label={button.label}
        data-pressed={pressed}
        onClick={interact}
      >
        <Icon name={button.icon} />
      </Button>
    );
    if (seated) {
      return (
        <div className="kart-pad" data-away={away ? "" : undefined}>
          {engine ? <EnginePad /> : racer ? <HoverPad /> : pony ? <PonyPad /> : plane ? <PlanePad aloft={aloft} /> : vehicle === "digger" ? <DrivePad kind="dig"><ScoopButton /></DrivePad> : <DrivePad kind="drive" />}
          {!away && round}
        </div>
      );
    }
    if (flying) {
      return (
        <div className="kart-pad">
          <WingsPad />
          {round}
        </div>
      );
    }
    // Up in a bubble there is nothing to steer: only the button, where it was.
    const alone = shown === "button";
    return (
      <div className="pad">
        {alone ? <span /> : <Joystick teach={teach} />}
        <div className="pad__actions">
          {round}
          {!alone && <JumpButton world={world.id} />}
        </div>
      </div>
    );
  }

  // At the wheel the way out is on the card of keys: anything else E does from the seat has its prompt, as on foot.
  const prompt = button && !(seated && action === "kart-out") && !(flying && action === "wings-out") && (
    <Button key={action} tone={button.tone} size="lg" className="talk-prompt" onClick={interact}>
      <Icon name={button.icon} />
      {button.label}
      <Key>E</Key>
    </Button>
  );
  if (seated || flying) {
    // The prompt stands on the card, however many rows the card takes.
    return (
      <div className="kart-keys">
        {prompt}
        <KeyCard
          className={flying ? "hints--play hints--garden" : "hints--play"}
          hints={flying ? wingsHints(action) : engine ? engineKeys(action === "kart-out") : racer ? hoverKeys(action) : pony ? ponyHints(action) : plane ? planeKeys(aloft, action) : freeDriveHints(action, vehicle)}
        />
      </div>
    );
  }
  return (
    <>
      {prompt}
      {/* The card sits where the prompts do: while there is something to do, the prompt says which key. */}
      {!inActivity && !inField && action === null && <FirstStepsHints world={world.id} teach={teach} />}
    </>
  );
}
