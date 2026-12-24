/**
 * What the screen shows for the games of Skylark Airfield, and for flying
 * about between them: what the plane's buttons do on the ground and in the
 * air, the laps, the places and Amelia's calls in the Ring Race, the one big
 * button of the games that are flown low, the planes and the holds to pick
 * from in the two played standing, and the card with what each friend asks
 * for. Plain rules, no drawing.
 */
import { ACTIVITY_HOSTS, type ActivityGame } from "@/game/logic/activities";
import { RING_CALLS } from "@/game/logic/airfieldWords";
import { beckons } from "@/game/logic/fairGame";
import { crewOf, highLowHelp, type HighLowState } from "@/game/logic/highLow";
import { LOADING, holdStep, levelHelp, tapHold, type LevelLoadState } from "@/game/logic/levelLoad";
import { PHOTO, askedFor, inFrame, photoThing, type PhotoFlightState, type PhotoKind, type PhotoThingId } from "@/game/logic/photoFlight";
import { calledWay, lapNow, placeNow, raceGlow } from "@/game/logic/ringRace";
import type { SkyDrawingState } from "@/game/logic/skyDrawing";
import { postMark, type PostClue, type WorldPostState } from "@/game/logic/worldPost";
import type { PlayAction } from "@/game/state/gameStore";
import { continent, type ContinentId } from "@/game/world/airfield/continents";
import type { AirfieldGameId, NpcId } from "@/game/world/types";
import type { IconName } from "../kit/Icon";
import type { Arrow, CallCard, KeyHint, RaceCard, TaskCard } from "./actionPad";
import { NO_BUTTONS, type FairPad, type FairPick } from "./funfairPad";

const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

// ---------------------------------------------------------------------------
// Buttercup, flown with full control: in the Ring Race and about the island
// ---------------------------------------------------------------------------

/** What is written on a button, and what a screen reader calls it. */
export interface PlaneButton {
  word: string;
  name: string;
}

/** The two buttons under the right thumb, and the one over them. On the ground they are the pedals of everything Milo drives; in the air the same two take her up and down, and there is one more to loop. */
export function planeButtons(aloft: boolean): { up: PlaneButton; down: PlaneButton; loop: PlaneButton | null } {
  return aloft
    ? { up: { word: "Up", name: "Fly up" }, down: { word: "Down", name: "Fly down" }, loop: { word: "Loop", name: "Loop the loop" } }
    : { up: { word: "Go", name: "Go" }, down: { word: "Slow", name: "Slow down" }, loop: null };
}

/** The card of keys she is flown with, on the ground or in the air; with the way out while that is what E does. */
export function planeKeys(aloft: boolean, action: PlayAction | null): KeyHint[] {
  const { up, down, loop } = planeButtons(aloft);
  return [
    { keys: ["↑"], what: up.word },
    { keys: ["↓"], what: aloft ? down.word : `${down.word}, then back up` },
    { keys: ["←", "→"], what: "Turn" },
    ...(loop ? [{ keys: ["Space"], what: loop.word }] : []),
    ...(action === "kart-out" ? [{ keys: ["E"], what: aloft ? "Jump out" : "Hop out" }] : []),
  ];
}

/** The Ring Race's laps, and Milo's place among all who fly. */
export function airfieldRace(game: ActivityGame): RaceCard | null {
  if (game.id !== "zooming") return null;
  const { state } = game;
  return { ...lapNow(state), place: placeNow(state), karts: state.riders.length + 1, home: state.place !== null };
}

/** The button that takes her to the next ring, while a child is helped to it. */
export const airfieldGlow = (game: ActivityGame): Arrow | undefined => (game.id === "zooming" ? (raceGlow(game.state) ?? undefined) : undefined);

/** Amelia's call, for as long as the ring is in front of him. It goes with the button that glows: once she is high enough for a ring over her, it is straight on. */
export function airfieldCall(game: ActivityGame): CallCard | null {
  const way = game.id === "zooming" ? calledWay(game.state) : null;
  if (!way) return null;
  return { who: ACTIVITY_HOSTS.zooming, word: RING_CALLS[way], arrow: way === "ahead" ? null : way, glow: way !== "ahead" };
}

// ---------------------------------------------------------------------------
// The three that are flown low over a map, with a stick and one big button
// ---------------------------------------------------------------------------

/** The big button under the right thumb; Space does the same. */
export interface LowButton {
  word: string;
  name: string;
  icon: IconName;
  /** Lit up to help, while a press now would be right. */
  glow: boolean;
  /** Whether the game would take a press just now. */
  ready: boolean;
}

/** A parcel, or two, and the lawn it is for. */
export interface PostCard {
  who: NpcId;
  ask: string;
  clue: PostClue;
  /** What each is for: the lawn's name, or the animal that lives there, till the parcel lies where that is. */
  parcels: { id: ContinentId; label: string; brought: boolean }[];
}

/** The photo to find. */
export interface PhotoCard {
  who: NpcId;
  ask: string;
  thing: PhotoThingId;
  /** How many quarter turns it is turned round; once it is taken it stands as it is in the world. */
  turned: 0 | 1 | 2 | 3;
  taken: boolean;
  /** What Milo's last picture shows, for a while, if that is another thing. */
  other: PhotoThingId | null;
}

/** The photos he has taken, in the order they were asked for, and how many the album has room for. */
export interface PhotoAlbum {
  photos: readonly PhotoThingId[];
  room: number;
}

export interface LowView {
  button: LowButton | null;
  post: PostCard | null;
  photo: PhotoCard | null;
  /** Stays when the round is over. */
  album: PhotoAlbum | null;
}

const PRESS = { posting: { word: "Let go!", name: "Let go of the parcel", icon: "parcel" }, spotting: { word: "Click!", name: "Click! Take a photo", icon: "camera" } } as const;
const PHOTO_ASKS: Readonly<Record<PhotoKind, string>> = { outline: "Can you find it?", tent: "Which tent is it?", patchwork: "Which field is it?" };

function postCard(s: WorldPostState): PostCard | null {
  if (!s.said) return null;
  // While the cheer for a flight is heard its parcels are still there, with their ticks.
  const flight = s.flights[s.phase === "rest" ? s.right - 1 : s.right];
  const ask = s.clue === "shape" ? "Find this shape!" : s.clue === "animal" ? "Where does it live?" : "Two parcels for";
  return {
    who: ACTIVITY_HOSTS.posting,
    ask,
    clue: s.clue,
    parcels: flight.map((id) => {
      const { name, animal } = continent(id);
      const brought = !s.wanted.includes(id);
      // Where the animal lives is what is asked: its name stands there till that has been found.
      return { id, label: s.clue === "animal" && !brought ? capitalised(animal) : name, brought };
    }),
  };
}

function photoCard(s: PhotoFlightState): PhotoCard | null {
  if (!s.said) return null;
  const taken = s.phase === "rest";
  const { thing, turned } = taken ? s.photos[s.right - 1] : askedFor(s)!;
  return {
    who: ACTIVITY_HOSTS.spotting,
    ask: PHOTO_ASKS[photoThing(thing).kind],
    thing,
    turned: taken ? 0 : turned,
    taken,
    other: s.played - s.since < PHOTO.looks ? s.other : null,
  };
}

/** The button and the card of a game that is flown low, while a round of it is played, and Quinn's album all the while; null for every other game. */
export function lowView(game: ActivityGame): LowView | null {
  if (game.id !== "drawing" && game.id !== "posting" && game.id !== "spotting") return null;
  const album = game.id === "spotting" ? { photos: game.state.album, room: game.state.need } : null;
  const view: LowView = { button: null, post: null, photo: null, album };
  const { phase } = game.state;
  if (phase !== "play" && phase !== "rest") return view;
  switch (game.id) {
    // Marco's numbers are flown through: there is nothing to press, and his card is a plain one.
    case "drawing":
      return view;
    case "posting": {
      const { state } = game;
      const ready = phase === "play" && state.falling === null;
      const lawn = postMark(state).lands;
      return { ...view, button: { ...PRESS.posting, ready, glow: ready && beckons(state) && lawn !== null && state.wanted.includes(lawn) }, post: postCard(state) };
    }
    case "spotting": {
      const { state } = game;
      const ready = phase === "play" && state.shutter === null;
      const seen = inFrame(state);
      return { ...view, button: { ...PRESS.spotting, ready, glow: ready && beckons(state) && seen !== null && seen.id === askedFor(state)?.thing }, photo: photoCard(state) };
    }
  }
}

/** The keys of the airfield's games, on the card shown with a keyboard. What there is to pick from in the two played standing has its own (see `airfieldPad`). */
export function airfieldKeys(id: AirfieldGameId): KeyHint[] {
  switch (id) {
    case "zooming":
      return planeKeys(true, null);
    case "drawing":
      return [{ keys: ["←", "↑", "↓", "→"], what: "Fly" }];
    case "posting":
    case "spotting":
      return [...airfieldKeys("drawing"), { keys: ["Space"], what: PRESS[id].word }];
    case "landing":
    case "balancing":
      return [];
  }
}

// ---------------------------------------------------------------------------
// The two that are played standing
// ---------------------------------------------------------------------------

/** The planes in the order they wait in, each with its number; one that is down keeps its place. */
function planePicks(s: HighLowState): FairPick[] {
  const playing = s.phase === "play";
  const right = highLowHelp(s)?.plane;
  const crew = crewOf(s);
  return s.planes.map(({ n, shown, landed }, i) => ({
    key: `plane-${n}`,
    name: landed ? `${n} is down` : `Call ${n}`,
    look: { kind: "plane", number: n, pilot: shown || landed ? crew[i] : null },
    does: { tap: i },
    glow: right === i,
    ready: playing && !landed,
    picked: playing && s.pick === i,
    laid: landed,
  }));
}

/** What a press on a hold does with one of Milo's crates. */
function crateGoes(s: LevelLoadState, hold: number): "put" | "move" | "take" {
  const [first] = tapHold({ ...s, phase: "play" }, hold).events;
  return first.type === "take" || first.type === "move" ? first.type : "put";
}
const CRATE_NAMES = { put: "Put a crate in hold", move: "Move a crate to hold", take: "Take a crate out of hold" } as const;
const CRATE_KEYS = { put: "Put it in", move: "Move it here", take: "Take it out" } as const;

/** The holds at Milo's end of the plane, from the left as they lie in her, each with its number and the crates that stand in it. */
function holdPicks(s: LevelLoadState): FairPick[] {
  const playing = s.phase === "play";
  const right = levelHelp(s)?.hold;
  return Array.from({ length: LOADING.steps }, (_, hold) => {
    const step = holdStep(s, hold);
    return {
      key: `hold-${step}`,
      name: `${CRATE_NAMES[crateGoes(s, hold)]} ${step}`,
      look: { kind: "hold", step, crates: s.ours.filter((at) => at === step).length },
      does: { tap: hold },
      glow: right === hold,
      ready: playing,
      picked: playing && s.pick === hold,
      laid: false,
    };
  });
}

/** What there is to pick from in Yasmin's game and in Rufus's: while a turn is played, and quietly there while its cheer is heard. The buttons are drawn as the fair's are. */
export function airfieldPad(game: ActivityGame): FairPad | null {
  if (game.id !== "landing" && game.id !== "balancing") return null;
  if (game.state.phase !== "play" && game.state.phase !== "rest") return null;
  if (game.id === "landing") {
    return {
      ...NO_BUTTONS,
      picks: planePicks(game.state),
      hints: [
        { keys: ["←", "→"], what: "Pick a plane" },
        { keys: ["Space"], what: "Call it down" },
      ],
    };
  }
  return {
    ...NO_BUTTONS,
    // The cargo plane looks to the left.
    half: game.state.side === "nose" ? "left" : "right",
    picks: holdPicks(game.state),
    hints: [
      { keys: ["←", "→"], what: "Pick a hold" },
      { keys: ["Space"], what: CRATE_KEYS[crateGoes(game.state, game.state.pick)] },
    ],
  };
}

// ---------------------------------------------------------------------------
// What is asked for, kept up while it is to be done
// ---------------------------------------------------------------------------

const JUMPS: Readonly<Record<number, string>> = { 2: "twos", 3: "threes", 4: "fours" };
/** So many of the count so far stand on Marco's card, in front of the one to find. */
const COUNTED = 3;

/** Where the count starts and what it goes on in; and then the last of it, with room for the next. */
function drawingTask({ puffs, next, by }: SkyDrawingState): Pick<TaskCard, "words" | "sum"> {
  const count = puffs.filter((p) => p.step !== null).sort((a, b) => a.step! - b.step!).map((p) => p.n);
  const words = `Count on in ${JUMPS[by]}!`;
  if (next === 0) return { words: `${words} Start at`, sum: `${count[0]}` };
  return { words, sum: `${count.slice(Math.max(0, next - COUNTED), next).join(", ")}, ?` };
}

function towerTask({ rule }: HighLowState): Pick<TaskCard, "words" | "sum"> {
  if (rule.kind === "between") return { words: "Which belongs between", sum: `${rule.low} and ${rule.high}?` };
  return { words: `Call the ${rule.kind} one!`, sum: null };
}

/** Where Rufus's own crates stand. */
function loadTask({ theirs, crates }: LevelLoadState): Pick<TaskCard, "words" | "sum"> {
  const [low, high] = [Math.min(...theirs), Math.max(...theirs)];
  if (theirs.length > 1) return low === high ? { words: "Mine are both at", sum: `${low}` } : { words: "Mine are at", sum: `${low} and ${high}` };
  return { words: crates > 1 ? "You have two! Mine is at" : "Mine is at", sum: `${low}` };
}

/** The plain card of the three games that need no pictures on theirs. */
export function airfieldTask(game: ActivityGame): TaskCard | null {
  if (game.id !== "drawing" && game.id !== "landing" && game.id !== "balancing") return null;
  const { said, phase } = game.state;
  // Once Marco's picture is finished there is nothing more to count.
  if (!said || (phase !== "play" && (phase !== "rest" || game.id === "drawing"))) return null;
  const task = game.id === "drawing" ? drawingTask(game.state) : game.id === "landing" ? towerTask(game.state) : loadTask(game.state);
  return { who: ACTIVITY_HOSTS[game.id], ...task, way: false };
}
