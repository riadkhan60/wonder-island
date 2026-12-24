/**
 * The boards of the action games that a child presses right in the scene: the
 * tiles of the pipe yard, the boats that crates are shared out in, the wing to
 * paint, the row on the leaf drum, and what the games of Lantern Fair are
 * played with. A press is taken the moment a finger lands, as on the play mats
 * and on the machines' levers, so a small finger that slides a little before it
 * lifts is answered too. The camera stands still at these games, so there is no
 * turning the view that a press could be taken for.
 */
import type { ActivityGame } from "@/game/logic/activities";
import { useGameStore } from "@/game/state/gameStore";
import type { Point3 } from "@/game/world/types";
import { holdAt } from "./airfield/crates";
import { planeAt } from "./airfield/waiting";
import { gameOn, type GameStates } from "./canyon/inPlay";
import { gapAt, mirrorAt, pegAt, sorterAt } from "./city/play";
import { TAPS } from "./funfair/play";
import { placeAt, squareAt } from "./garden/play";
import { boatTapped } from "./harbour/quayKit";
import { tileAt } from "./town/playKit";

/** What a board needs to know of a finger, a pen or the mouse landing on it. */
interface Landing {
  pointerType: string;
  button: number;
  /** Where in the world it landed. */
  point: Point3;
  stopPropagation(): void;
}

const tap = (place: number) => useGameStore.getState().tapActivity(place);

/** What makes a mesh the board of a game, spread on it: `placeAt` tells which of the board's places a spot is in, and gives -1 for a spot in none; `press` is what a press there does, a tap on that place if nothing is said. */
export function boardPress<Id extends ActivityGame["id"]>(id: Id, placeAt: (state: GameStates[Id], at: Point3) => number, press: (place: number) => void = tap) {
  return {
    onPointerDown(event: Landing) {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const store = useGameStore.getState();
      const state = store.phase === "playing" ? gameOn(id) : null;
      const place = state ? placeAt(state, event.point) : -1;
      if (place < 0) return;
      event.stopPropagation();
      press(place);
    },
  };
}

/** The pipe yard: a press turns the tile it lands on. */
export const tilePress = boardPress("piping", (state, at) => tileAt(state.board, at.x, at.z));

/** Whether there are crates to share out just now. */
export const sharingOut = (state: GameStates["sharing"]): boolean => state.phase === "play" && state.step === "share";

/** The water the boats lie on: a press puts a crate in the boat it lands on, while there are crates to share out. */
export const boatPress = boardPress("sharing", (state, at) => (sharingOut(state) ? boatTapped(state.boats.length, at.x) : -1));

/** Bert's board: a press paints the square of the child's wing it lands on. */
export const wingPress = boardPress("mirroring", (state, at) => squareAt(state.rows, state.cols, at.x, at.y));

/** Griff's row: a press turns the place it lands on from a rest to a beat, or back. */
export const rowPress = boardPress("drumming", (state, at) => placeAt(state.row.length, at.x, at.y));

// Cogwheel City.
/** Gordon's board: a press picks out the peg it lands on, or turns the handle. */
export const pegPress = boardPress("gearing", (state, at) => pegAt(state.board, at));
/** Greta's board: a press puts a link or a switch there on or off, takes a thing out, or throws the big switch. */
export const sparkPress = boardPress("wiring", (state, at) => gapAt(state.board, at));
/** Iris's court: a press picks out the mirror it lands on. */
export const mirrorPress = boardPress("beaming", (state, at) => mirrorAt(state.board, at));
/** Pascal's machine: a press sends the thing at the gate into the box it lands on, and pulls the lever in the third round. */
export const sortPress = boardPress("sifting", (state, at) => sorterAt(state, at));

/** The boards of Lantern Fair's games: the coaster's track, the green, the pegs, the big wheel and the stage's floor. */
export const hillPress = boardPress("coasting", TAPS.coasting);
export const golfPress = boardPress("putting", TAPS.putting);
export const hoopPress = boardPress("tossing", TAPS.tossing);
export const wheelPress = boardPress("wheeling", TAPS.wheeling);
export const floorPress = boardPress("tiling", TAPS.tiling);

/** The big cargo plane of Skylark Airfield: a press puts a crate into the hold it lands on, or takes it out again. */
export const loadPress = boardPress("balancing", holdAt);
/** The sky beside its control tower: a press calls the plane it lands on down to land, or whichever waits in the cloud there. */
export const landPress = boardPress("landing", planeAt);
