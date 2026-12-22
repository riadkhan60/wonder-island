/**
 * A pretend child who plays Builder's Town's six games through the store,
 * for the tests: careful, and quick to see what comes next. Digger Dig's
 * digger is stood where its arm reaches; every other move is one of the
 * game's own buttons, taps or pedals.
 */
import type { ActivityGame, ActivityPress } from "@/game/logic/activities";
import { stackGlow } from "@/game/logic/craneStack";
import { IDLE, parkedKart, type KartInput } from "@/game/logic/kart";
import { MINIGAMES } from "@/game/logic/minigames";
import { pipeGlow } from "@/game/logic/pipeTunnels";
import { rollGlow } from "@/game/logic/rampRoll";
import { TOWN_DIG } from "@/game/logic/townSite";
import { weighGlow } from "@/game/logic/weighbridge";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import type { ActionGameId } from "@/game/world/types";

const STEP = 1 / 60;
const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };
const store = () => useGameStore.getState();

/** A friend asks Milo to play their game, and the child says yes. */
export function invited(id: ActionGameId): void {
  useGameStore.setState({
    dialog: {
      script: { speaker: MINIGAMES[id].host, lines: ["Shall we play?"], action: { type: "start-puzzle", puzzle: id }, actionLabel: "Let's play!" },
      index: 0,
    },
  });
  while (store().dialog) store().advanceDialog();
}

/** A spot within the arm's reach of the sand pile or the truck, facing it, on the side the digger starts from. */
function beside(thing: { x: number; z: number; reach: number }): { x: number; z: number; yaw: number } {
  const dx = TOWN_DIG.start.x - thing.x;
  const dz = TOWN_DIG.start.z - thing.z;
  const far = Math.hypot(dx, dz);
  const out = thing.reach - 0.3;
  return { x: thing.x + (dx / far) * out, z: thing.z + (dz / far) * out, yaw: Math.atan2(-dx, -dz) };
}

/** The next right move, if the game is ready for one. */
function move(game: ActivityGame): void {
  const press = (one: ActivityPress | null) => {
    if (one) store().pressActivity(one);
  };
  switch (game.id) {
    case "digging": {
      const { state } = game;
      if (state.phase !== "dig" || state.bucket === "scooping" || state.bucket === "tipping" || state.truck.leaving !== null) return;
      const kart = parkedKart(beside(state.bucket === "empty" ? TOWN_DIG.pile : TOWN_DIG.truck), TOWN_DIG.world);
      useGameStore.setState({ activity: { ...store().activity!, game: { id: "digging", state: { ...state, kart } } } });
      return press("scoop");
    }
    case "stacking":
      return press(game.state.played >= game.state.hook.busy ? stackGlow({ ...game.state, lit: true }) : null);
    case "bridging": {
      const { state } = game;
      if (state.phase !== "choose") return;
      const ditch = state.ditches[state.at];
      const gap = ditch.laid.reduce((left, length) => left - length, ditch.width);
      return store().answerActivity(state.choices.includes(gap) ? gap : state.choices[0]);
    }
    case "weighing":
      return press(game.state.phase === "load" ? weighGlow({ ...game.state, lit: true }) : null);
    case "rolling":
      return press(game.state.phase === "set" ? rollGlow({ ...game.state, lit: true }) : null);
    case "piping": {
      const cell = game.state.phase === "turn" ? pipeGlow({ ...game.state, lit: true }) : null;
      if (cell !== null) store().tapActivity(cell);
    }
  }
}

/** Plays the town game that is on, a frame at a time, until `done` says so or the round is over. */
export function playTown(done: (game: ActivityGame) => boolean = () => false, seconds = 600): void {
  const end = runtime.time + seconds;
  while (store().activity?.status === "playing" && !done(store().activity!.game)) {
    if (runtime.time > end) throw new Error(`${store().activity!.id} never ends`);
    runtime.time += STEP;
    const { game } = store().activity!;
    const pedals = game.id === "bridging" && game.state.phase === "drive" ? GO : IDLE;
    store().tickActivity(runtime.time, { ...pedals, milo: { x: 0, z: 0 } });
    if (store().activity?.status === "playing") move(store().activity!.game);
  }
}
