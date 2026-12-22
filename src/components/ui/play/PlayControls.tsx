"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { holdJump, input, queueJump } from "@/game/input/input";
import { stickFromOffset } from "@/game/input/joystick";
import { jumpAction } from "@/game/logic/narration";
import { vehicleIn } from "@/game/logic/vehicles";
import { actionNow, atTheWheel, isInputBlocked, useGameStore } from "@/game/state/gameStore";
import { useWorld } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import type { WorldId } from "@/game/world/types";
import { useTouchMode } from "../hooks/useTouchMode";
import { jumpIcon, KeyboardHints, KeyCard } from "../kit/Bits";
import { Button } from "../kit/Button";
import { Key } from "../kit/Fields";
import { Icon } from "../kit/Icon";
import { freeDriveHints } from "./actionPad";
import { playButton } from "./playButton";
import { engineKeys } from "./railwayPad";
import { DrivePad } from "./Steering";
import { TrainPad } from "./TrainPad";

/** The knob may travel this fraction of the base's radius. */
const STICK_TRAVEL = 0.62;

/** The on-screen joystick. It writes straight into the shared input state, never through React. */
function Joystick() {
  const zoneRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const zone = zoneRef.current;
    const base = baseRef.current;
    const knob = knobRef.current;
    if (!zone || !base || !knob) return;
    let pointerId: number | null = null;

    const follow = (event: PointerEvent) => {
      const box = base.getBoundingClientRect();
      const reading = stickFromOffset(
        event.clientX - (box.left + box.width / 2),
        event.clientY - (box.top + box.height / 2),
        (box.width / 2) * STICK_TRAVEL,
      );
      input.stick.x = reading.x;
      input.stick.y = reading.y;
      knob.style.translate = `${reading.knobX}px ${reading.knobY}px`;
    };

    const release = () => {
      pointerId = null;
      input.stick.x = 0;
      input.stick.y = 0;
      knob.style.translate = "";
      zone.removeAttribute("data-active");
    };

    const onDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      // A new thumb always wins, in case an earlier lift was never reported.
      pointerId = event.pointerId;
      zone.setPointerCapture(event.pointerId);
      zone.setAttribute("data-active", "");
      follow(event);
      event.preventDefault();
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerId === pointerId) follow(event);
    };
    const onUp = (event: PointerEvent) => {
      if (event.pointerId === pointerId) release();
    };

    zone.addEventListener("pointerdown", onDown);
    zone.addEventListener("pointermove", onMove);
    zone.addEventListener("pointerup", onUp);
    zone.addEventListener("pointercancel", onUp);
    zone.addEventListener("lostpointercapture", onUp);
    return () => {
      zone.removeEventListener("pointerdown", onDown);
      zone.removeEventListener("pointermove", onMove);
      zone.removeEventListener("pointerup", onUp);
      zone.removeEventListener("pointercancel", onUp);
      zone.removeEventListener("lostpointercapture", onUp);
      release();
    };
  }, []);

  return (
    <div ref={zoneRef} className="stick" data-touchable aria-hidden="true">
      <div ref={baseRef} className="stick__base">
        <div ref={knobRef} className="stick__knob" />
      </div>
    </div>
  );
}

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

/** Milo has walked this far before the keyboard hints step aside. */
const HINTS_UNTIL_DISTANCE = 14;

function FirstStepsHints({ world }: { world: WorldId }) {
  // Read once on the way in too: the card steps aside for a prompt and must not flash back after it.
  const [learned, setLearned] = useState(() => runtime.player.distance > HINTS_UNTIL_DISTANCE);

  useEffect(() => {
    if (learned) return;
    const timer = window.setInterval(() => {
      if (runtime.player.distance > HINTS_UNTIL_DISTANCE) setLearned(true);
    }, 500);
    return () => window.clearInterval(timer);
  }, [learned]);

  return learned ? null : <KeyboardHints className="hints--play" world={world} />;
}

/**
 * Everything the player steers with while exploring: joystick and buttons on
 * touch screens, key hints with a keyboard, and one button for whatever the
 * action does now, just as E would: talk to a friend, help at a place that
 * needs it, play the music box, ride the cable car, climb into the balloon or
 * hop into Milo's kart. At the wheel of it, the stick and the jump button give
 * way to the driving games' wheel and pedals, with the action button over the
 * pedals, mostly to hop out; with a keyboard, a card of a kart's keys says so.
 * Among Lola's lambs only the stick and jump are left: the round-up's own words
 * and buttons are on screen instead.
 */
export function PlayControls() {
  const blocked = useGameStore(isInputBlocked);
  const action = useGameStore(actionNow);
  const seated = useGameStore(atTheWheel);
  const leaving = useGameStore((state) => state.drive?.mode === "stopping");
  const nearby = useGameStore((state) => state.nearbyNpc);
  const nearbyJob = useGameStore((state) => state.nearbyJob);
  const nearCable = useGameStore((state) => state.nearCable);
  const inActivity = useGameStore((state) => state.activity !== null);
  const tune = useGameStore((state) => state.tune?.phase ?? null);
  const interact = useGameStore((state) => state.interact);
  const world = useWorld();
  const touch = useTouchMode();

  // Unmounting while a card is up also lets go of the joystick, the wheel and the pedals.
  if (blocked) return null;

  const friend = world.npcs.find((npc) => npc.id === nearby)?.name.split(" ")[0];
  const job = world.job.spots.some((spot) => spot.id === nearbyJob) ? world.job.kind : null;
  const vehicle = vehicleIn(world.id)?.kind;
  const engine = vehicle === "engine";
  const button = playButton(action, { friend, job, tune, cable: nearCable, vehicle });
  // Pressed to get out of a moving kart, the button stays down while the kart pulls up to set him down.
  const pressed = leaving && action === "kart-out" ? "" : undefined;

  if (touch) {
    // A new button for each new thing to do, so that it pops in afresh.
    const round = button && (
      <Button
        key={action}
        round
        size="lg"
        tone={button.tone}
        className={seated ? "kart-pad__action" : "pad__talk"}
        aria-label={button.label}
        data-pressed={pressed}
        onClick={interact}
      >
        <Icon name={button.icon} />
      </Button>
    );
    if (seated) {
      return (
        <div className="kart-pad">
          {engine ? <TrainPad points /> : <DrivePad kind="drive" />}
          {round}
        </div>
      );
    }
    return (
      <div className="pad">
        <Joystick />
        <div className="pad__actions">
          {round}
          <JumpButton world={world.id} />
        </div>
      </div>
    );
  }

  // At the wheel the way out is on the card of keys: anything else E does from the seat has its prompt, as on foot.
  const prompt = button && !(seated && action === "kart-out") && (
    <Button key={action} tone={button.tone} size="lg" className="talk-prompt" onClick={interact}>
      <Icon name={button.icon} />
      {button.label}
      <Key>E</Key>
    </Button>
  );
  if (seated) {
    // The prompt stands on the card, however many rows the card takes.
    return (
      <div className="kart-keys">
        {prompt}
        <KeyCard className="hints--play" hints={engine ? engineKeys(action === "kart-out") : freeDriveHints(action)} />
      </div>
    );
  }
  return (
    <>
      {prompt}
      {/* The card sits where the prompts do: while there is something to do, the prompt says which key. */}
      {!inActivity && action === null && <FirstStepsHints world={world.id} />}
    </>
  );
}
