import { CANYON_CUP, circuitPlace } from "@/game/logic/canyonDriving";
import { IDLE, KART, type Kart, type KartInput } from "@/game/logic/kart";
import { driverInput, newDriver, type Driver, type DriverPlan, type Seen } from "@/game/logic/kartDriver";
import { startCup, tickCup, type CupCourse, type CupEvent, type CupState, type RacerId } from "@/game/logic/lapRace";

/*
 * Playing the Canyon Cup in a test, a frame at a time, with somebody at the
 * wheel of Milo's kart. The tests of the whole field are long races, so they
 * are in files of their own, which can run beside each other.
 */

export const FPS = 60;
export const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };

/**
 * Three of the racers: a race small enough to follow kart by kart, with all
 * four karts side by side on the front row of the grid. The tests that race
 * the whole field say so.
 */
export const TRIO: readonly RacerId[] = ["skip", "pepper", "monty"];

/** Whoever is driving Milo's kart: what they do with the pedals and the wheel, given the race as it stands. */
export type Child = (state: CupState) => KartInput;

export const idle: Child = () => IDLE;
export const flatOut: Child = () => GO;

/** How far off a child keeps an eye on the other karts. */
const LOOKOUT = 80;

/** A child who drives as the best of drivers would: in a lane, as fast as the plan says, round whatever is in the way. */
export function driving(plan: DriverPlan = { lane: 0, pace: 1 }, fps = FPS): Child {
  let driver: Driver | null = null;
  return (state) => {
    const kart = state.milo.kart;
    driver ??= newDriver(circuitPlace(kart.x, kart.z).along);
    const seen: Seen[] = [];
    for (const { kart: other } of state.rivals) {
      if (apart(other, kart) < LOOKOUT) seen.push({ x: other.x, z: other.z, reach: KART.radius, pace: other.speed });
    }
    const drive = driverInput(kart, driver, 1 / fps, CANYON_CUP.road, plan, seen);
    driver = drive.driver;
    return drive.input;
  };
}

export interface Played {
  state: CupState;
  events: CupEvent[];
  seconds: number;
}

/** Plays a race on, a frame at a time, for so long or until something happens. */
export function play(
  from: CupState,
  child: Child,
  limit: number,
  until: (state: CupState, events: CupEvent[]) => boolean = () => false,
  watch: (state: CupState, events: CupEvent[]) => void = () => undefined,
  fps = FPS,
  course: CupCourse = CANYON_CUP,
): Played {
  let state = from;
  const events: CupEvent[] = [];
  let frames = 0;
  while (frames < limit * fps) {
    const tick = tickCup(state, state.time + 1 / fps, child(state), course);
    state = tick.state;
    events.push(...tick.events);
    frames++;
    watch(state, tick.events);
    if (until(state, tick.events)) break;
  }
  return { state, events, seconds: frames / fps };
}

export const saw =
  (type: CupEvent["type"]) =>
  (_: CupState, events: CupEvent[]) =>
    events.some((event) => event.type === type);
export const of = <T extends CupEvent["type"]>(events: CupEvent[], type: T) => events.filter((event): event is Extract<CupEvent, { type: T }> => event.type === type);

/** A race that has just been waved away: "Go!" has been said, and nobody has moved yet. Three racers, unless another field is given. */
export const away = (round = 1, tries = 1, seed = 7, field: readonly RacerId[] = TRIO): CupState =>
  play(startCup(round, tries, seed, 0, CANYON_CUP, field), idle, 5, saw("go")).state;

export const apart = (a: Kart, b: Kart) => Math.hypot(a.x - b.x, a.z - b.z);
