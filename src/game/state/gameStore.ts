/**
 * The flow of the game: menu, playing, paused, conversations, mini-games and
 * celebrations. Nothing here knows about rendering or sound; it only changes
 * state and announces what happened on the event bus.
 */
import { create } from "zustand";
import { cardsWait, isWorldPlace, mayGo, newChapter, whereIs, type Chapter, type Destination } from "@/game/chapter/chapter";
import { callAll, isFieldFree, lookFromAbove, openedTo, sowAgain, tapOn, tickField, type CallName, type FieldEvent, type FieldInput, type FieldState, type Step } from "@/game/chapter/field";
import { FieldCrowd } from "@/game/chapter/fieldCrowd";
import { FIELD_WORLD } from "@/game/chapter/fieldPlaces";
import { Meadow } from "@/game/chapter/flowers";
import { askForPhoto, closeAlbum, howManyHere, isFree, tickParty, type PartyEvent, type PartyInput } from "@/game/chapter/party";
import { PARTY_WORLD } from "@/game/chapter/partyPlaces";
import { tickSea, type SeaEvent } from "@/game/chapter/rescue";
import { partyScript } from "@/game/chapter/words";
import { clamp } from "@/game/core/math";
import {
  DROP_OFF,
  SKY_STAR_IDS,
  activityEngine,
  activityKart,
  activityPony,
  activityOutcome,
  activityShimmer,
  afterRound,
  answerActivity,
  pickActivityHold,
  pressActivity,
  roundWon,
  startActivity,
  stopActivity,
  tapActivity,
  tickActivity,
  startNextRound,
  tryActivityAgain,
  type ActivityEvent,
  type ActivityGame,
  type ActivityInput,
  type AnyPress,
} from "@/game/logic/activities";
import { heardAsked, nothingAsked, stirredAsked, tickAsked, type Asked } from "@/game/logic/askAgain";
import { startCableRide, type CableRide, type CableStop } from "@/game/logic/cableRide";
import { canHopIn, type BalloonRide } from "@/game/logic/balloonRide";
import { bubbleStand, comeDown, earlyStop, startBubble, tickBubble, type BubbleRide, type BubbleStopId } from "@/game/logic/bubbleRide";
import { readAloud } from "@/game/logic/castleWords";
import { fairRideNear, fairRideOff, leaveCarousel, spinNow, startFairRide, tickFairRide, type CarouselSpin, type FairRide, type FairRideId } from "@/game/logic/fairRides";
import { CARD_WAIT, mayComeUp, type CardWait } from "@/game/logic/cardWait";
import { celebrationFromRewards, furtherStickers, withoutOpening, type Celebration } from "@/game/logic/celebrations";
import { npcDialog, type DialogScript } from "@/game/logic/dialogs";
import { nextThing } from "@/game/logic/nextThing";
import { drivenKart, nearKart as withinReach, type DriveEvent, type DriveState } from "@/game/logic/freeDrive";
import {
  hopOffShimmer,
  hopOnShimmer,
  nearShimmer as besideShimmer,
  restShimmer,
  startShimmer,
  tickShimmer,
  type FlightHands,
  type ShimmerEvent,
  type ShimmerState,
} from "@/game/logic/dragonflyFlight";
import { GARDEN_AIR } from "@/game/logic/gardenAir";
import type { Kart } from "@/game/logic/kart";
import { choices, stepChoice, type MatKey } from "@/game/logic/matKeys";
import { PARTY } from "@/game/logic/matParty";
import { newMatWait, passWait, touchWait } from "@/game/logic/matWait";
import { MINIGAMES, buildRound, feedbackLine, lookLine, pickFirstLine, pickUpLine, showLine } from "@/game/logic/minigames";
import {
  BADGES,
  allFound,
  allTunesCopied,
  bringHome,
  collectStar,
  collectTreasure,
  completeMission,
  completePuzzleRound,
  copyTune,
  doJob,
  findLittleOne,
  finishPicture,
  followMilo,
  isChapterComplete,
  isEverybodyHome,
  keepFlowers,
  nextPuzzleRound,
  startMission,
  takePhotograph,
  type Progress,
  type PuzzleId,
  type RewardEvent,
  isPuzzleComplete,
  worldOfPuzzle,
} from "@/game/logic/progression";
import { attemptPlace, correctTargetFor, createSortState, HINT_AFTER_MISSES, hintFor, isRoundComplete, remainingItems, type SortState } from "@/game/logic/sortingGame";
import {
  TUNE_REACH,
  TUNE_ROUNDS,
  replayTune,
  startTune,
  stepOnStone,
  tickTune,
  type TuneEvent,
  type TuneState,
} from "@/game/logic/tunes";
import type { PlaneInput } from "@/game/logic/plane";
import { drivenEngine } from "@/game/logic/railDrive";
import { ENGINE_LINE } from "@/game/logic/railwaySite";
import { rideLine } from "@/game/logic/rideLines";
import { boardVehicle, leaveVehicle, leftStanding, tickVehicle, vehicleIn, waitingVehicle, type DriverInput } from "@/game/logic/vehicles";
import {
  WORLD_IDS,
  isActionGame,
  type ActionGameId,
  type JobKind,
  type LittleKind,
  type MatPuzzleId,
  type NpcId,
  type TreasureKind,
  type World,
} from "@/game/world/types";
import { getWorld, worldOfNpc } from "@/game/world/worlds";
import { gameEvents } from "./events";
import { useProgressStore } from "./progressStore";
import { placeAtSpawn, requestTeleport, runtime, type FieldRuntime } from "./runtime";
import { forgetVisit, visit } from "./visit";
import { useSettingsStore } from "./settingsStore";

export type Phase = "menu" | "playing" | "paused";

/** "worlds" is the balloon's card: where shall we fly? */
export type Panel = "settings" | "grownups" | "goals" | "storybook" | "confirm-reset" | "worlds";

/** A card on its way to the screen. While it still waits (see `CARD_WAIT`) nothing of it is seen or heard. */
export interface QueuedCelebration extends Celebration, CardWait {
  id: number;
}

/** Which little picture a pick-up note shows. */
export type ToastIcon = "star" | LittleKind | TreasureKind | JobKind | "music";

export interface Toast {
  id: number;
  icon: ToastIcon;
  text: string;
}

export interface MinigameFeedback {
  /** Increases with every placement so effects can react to repeats. */
  serial: number;
  result: "correct" | "wrong";
  itemId: string;
  targetId: string;
  line: string;
}

export interface MinigameSession {
  id: MatPuzzleId;
  /** 1-based round number. */
  round: number;
  sort: SortState;
  /** The item the child is holding (tap-to-select). */
  selected: string | null;
  status: "playing" | "round-complete" | "finished";
  hint: { itemId: string; targetId: string } | null;
  /** One loose piece and its place, which hop together once: the child has only looked for a while. */
  nudge: { serial: number; itemId: string; targetId: string } | null;
  /** The piece or place chosen with the keyboard, before it is picked up or used. */
  chosen: string | null;
  /** The round is done and its small party is still on: the button and the cards come after it. */
  party: boolean;
  feedback: MinigameFeedback | null;
  /**
   * The name of the piece that was picked up last, in the games that say it.
   * Its serial comes from the same counter as the feedback's, so whichever is
   * higher holds the newest words.
   */
  caption: { serial: number; line: string } | null;
}

/**
 * One of Breezy Peaks' games, played out in the world rather than on a mat:
 * the sled race, the flight with Skye, the climbing rock or the lamb round-up.
 */
export interface ActivitySession {
  id: ActionGameId;
  /** 1-based round number. */
  round: number;
  game: ActivityGame;
  /** "again" when the round is over without being done, to be played once more. */
  status: "playing" | "round-complete" | "finished" | "again";
  /** The child asked to stop: Skye is flying Milo home, and the game ends once she lands. */
  leaving: boolean;
}

export interface GameState {
  phase: Phase;
  /** True once the 3D world and physics are up. */
  worldReady: boolean;
  /** A card shown on top of the menu, the pause screen or the game. */
  panel: Panel | null;
  /** The card that was closed last on the pause card, so that the keys go on from its button. */
  lastPanel: Panel | null;
  dialog: { script: DialogScript; index: number } | null;
  minigame: MinigameSession | null;
  /** The mountain game being played out in the world, if any. */
  activity: ActivitySession | null;
  /** The friend Milo is standing next to, if any. */
  nearbyNpc: NpcId | null;
  /** That friend has said everything there is to say, and Milo has not been away since. */
  heardOut: boolean;
  /** The place Milo is standing by where the world's job is still waiting, if any. */
  nearbyJob: string | null;
  /** Milo is standing by the hot-air balloon. */
  nearBalloon: boolean;
  /** Milo is standing by the music box. */
  nearMusic: boolean;
  /** The music box's tune, while one is being played, copied or cheered. */
  tune: TuneState | null;
  /** The cable-car station, or the end of the letter tube, whose stop Milo is standing at, if any. */
  nearCable: CableStop | null;
  /** The ride while Milo is in a cabin of the cable car or in the letter tube; null on his feet. */
  ride: CableRide | null;
  /** The ride at Lantern Fair he could get on, and the one he is on; and how far the carousel there has been turned by his rides on it. */
  nearFairRide: FairRideId | null;
  fairRide: FairRide | null;
  fairSpin: CarouselSpin;
  /**
   * Milo's kart in Turbo Canyon, between the canyon's games: standing parked,
   * or with him at the wheel. Null in every other world, and until the canyon
   * has had its first moment. While one of the driving games is on, the game
   * has the kart: this is where it was before, and is not moved.
   */
  drive: DriveState | null;
  /** Milo is on his feet beside his parked kart, near enough to hop in. */
  nearKart: boolean;
  /**
   * Shimmer the dragonfly in Dewdrop Garden, between its games: waiting for
   * Milo, or with him on her back. Null in every other world. In Pond Laps
   * the game has her, and this is not moved.
   */
  shimmer: ShimmerState | null;
  /** Milo is on his feet beside Shimmer, near enough to hop on. */
  nearShimmer: boolean;
  /** Esme's bubble while Milo floats in it, in Storybook Castle; and the hoop he is standing at, if any. */
  bubble: BubbleRide | null;
  nearBubble: BubbleStopId | null;
  /** The last chapter while it is on, out over the sea or at the party; null everywhere else. The save's world is the airfield then. */
  chapter: Chapter | null;
  /** What has been won in it while no card could come up: they all come on one, afterwards. */
  kept: RewardEvent[];
  /** Where the balloon is heading while Milo is up in the air; null on the ground. */
  flight: Destination | null;
  /** What is to be seen of that: the balloon as it takes him along, or as it brings him. Null on the ground, and where only the veil is to be seen. */
  aloft: BalloonRide | null;
  celebrations: QueuedCelebration[];
  toasts: Toast[];

  setWorldReady: (ready: boolean) => void;
  play: () => void;
  pause: () => void;
  resume: () => void;
  quitToMenu: () => void;
  openPanel: (panel: Panel) => void;
  closePanel: () => void;

  setNearbyNpc: (npc: NpcId | null) => void;
  setNearbyJob: (spotId: string | null) => void;
  setNearBalloon: (near: boolean) => void;
  setNearMusic: (near: boolean) => void;
  setNearCable: (stop: CableStop | null) => void;
  setNearBubble: (stop: BubbleStopId | null) => void;
  /**
   * The one big action button: talk, do the job here, play the music box, ride
   * the cable car or the letter tube, climb into the balloon, or move a conversation along; and,
   * with none of those to do, hop into the kart or out of it.
   */
  interact: () => void;
  advanceDialog: () => void;

  collectStar: (starId: string) => void;
  /** Milo has touched one of a world's hidden treasures. */
  collectTreasure: (treasureId: string) => void;
  /** Milo has done the world's job at one of its places. */
  doJob: (spotId: string) => void;
  /** A duckling, a chick or a little turtle has noticed Milo. */
  findLittleOne: (littleId: string) => void;
  /** The music box starts its next tune or, during Milo's turn, plays the one he is copying again. `now` is the game clock. */
  playMusicBox: (now: number) => void;
  /** Moves the tune along to `now`, with Milo `distance` from the box: it stops if he wanders off. */
  tickTune: (now: number, distance: number) => void;
  /**
   * Milo is on the singing stone that sings `note`, `still` once he stands on
   * it rather than passing over it. True once the step has counted, or never
   * can: the stone need not ask again until he steps off and on.
   */
  singStone: (note: number, now: number, still?: boolean) => boolean;
  /** Called when Milo reaches the little ones' grown-up; opens the reunion once they all follow. */
  reuniteLittleOnes: () => boolean;
  /**
   * A balloon ride has three beats, so the screen can hide the change of
   * scenery: `takeOff`, then `travel` once nothing is on show, then `land`.
   * Milo climbs in here, if that place is open. True when the balloon lifted off.
   */
  takeOff: (to: Destination) => boolean;
  /** Swaps the world under the balloon, if it is open. True when Milo went. */
  travel: (to: Destination) => boolean;
  /** Has the balloon be seen to bring Milo to the island he has flown to. Until there is an island to see, it waits over it. */
  bringDown: () => void;
  /** There is something to see where he has flown to: the balloon comes down with him, or else he stands there already. */
  arrive: () => void;
  /** All that is to be seen of the balloon has been: now the veil closes over it, or he is on his feet. */
  endRide: () => void;
  /** The child would like to be there: what is left of the ride goes by faster. */
  hurryRide: () => void;
  /** The balloon has set Milo down, and he can run about again. */
  land: () => void;
  /** Moves the flight over the sea along to `now` (the game clock), with the child's hands. An island is saved as soon as everybody of it is aboard. */
  tickSea: (now: number, hands: PlaneInput | null) => void;
  /** Moves the party along to `now`, with where Milo is and what the child does. */
  tickParty: (now: number, input: PartyInput) => void;
  /** The card with the big photograph is closed: back to the party. */
  closeAlbum: () => void;
  /** Moves Friendship Field on to this moment: everybody in it, its flowers, and what happens there. `passed` is for how long Milo has gone on since the last picture: longer than the game's clock says where pictures come slowly, and whoever follows him has to keep up. */
  tickField: (now: number, input: Pick<FieldInput, "milo" | "hands" | "hopped" | "touched" | "calm" | "ready"> & { passed?: number }) => void;
  /** Milo calls all of them at once. */
  callEverybody: (call: CallName) => void;
  /** Somebody in the field is tapped. */
  tapFriend: (who: string) => void;
  /** Shows the field, and how far it is in flower, from high above. */
  lookFromAbove: () => void;
  /** Lets the next flower picture begin, once one is done. */
  sowAgain: () => void;

  startMinigame: (id: PuzzleId) => void;
  /** Moves the mountain game along to `now` (the game clock), with the child's steering and where Milo is. */
  tickActivity: (now: number, input: ActivityInput) => void;
  /** The child picks a hold on Gus's climbing rock: 0, 1 or 2, left to right. */
  pickHold: (column: number) => void;
  /** The child taps one of the numbers Arlo offers as the answer to his skittle question, or one of Hazel's planks. */
  answerActivity: (number: number) => void;
  /** The child presses one of the big buttons of a town game: a lever, Lower, Let go, Turn or Scoop. */
  pressActivity: (press: AnyPress) => void;
  /** The child taps one of the pipes at Pipe Tunnels, by its place on the board. */
  tapActivity: (cell: number) => void;
  /** After a mountain game's round: on to the next one, the same one again, or away once the game is finished. */
  nextActivity: () => void;
  /** The child would like to stop a mountain game: at once, or once Skye has flown Milo home. */
  leaveActivity: () => void;
  /** Moves such a ride along to `now` (the game clock): Milo steps out once it has stopped at the other end. */
  tickRide: (now: number) => void;
  /** Moves Esme's bubble along to `now` (the game clock): it sets Milo down once it has come down at a hoop. */
  tickBubble: (now: number) => void;
  /** Moves Milo's ride at the fair along to `now` and sets him down at its end; between rides, sees whether he stands at one. */
  tickFairRide: (now: number, milo: { x: number; y: number; z: number }) => void;
  /** Milo gets on the ride he stands at or, on one, off it at once. */
  hopFairRide: () => void;
  /**
   * Moves Milo's kart along to `now` (the game clock) between the canyon's
   * games, with the child's pedals and wheel and where Milo is. A kart with
   * nobody in it only stands; one whose driver is listening to a friend or
   * looking at a card pulls up by itself. The plane flies home without him if
   * he has jumped out of her in the air, and looks out for him on the way, so
   * at the airfield his height is wanted too.
   */
  tickDrive: (now: number, input: DriverInput, milo: { x: number; y?: number; z: number }) => void;
  /** Milo hops into the kart he is standing by or, at the wheel, out of it: at once, or as soon as it has been pulled up. */
  hopKart: () => void;
  /** Moves Shimmer along to `now` between the garden's games, with the child's hands and where Milo is. */
  tickShimmer: (now: number, hands: FlightHands, milo: { x: number; y: number; z: number }) => void;
  /** Milo hops onto Shimmer, or asks her to set him down. */
  hopShimmer: () => void;
  selectItem: (itemId: string | null) => void;
  placeItem: (itemId: string, targetId: string) => void;
  /** Lets `dt` seconds of play go by on the mat: a child who only looks is helped along, and a party comes to its end. */
  tickMinigame: (dt: number) => void;
  /** The child asks to hear the task again. */
  hearTask: () => void;
  /** A place, or the mat, was touched where nothing could be put down. */
  touchMat: (what: "place" | "mat") => void;
  /** A touch during the party at the end of a round: it is over at once. */
  hurryParty: () => void;
  /** A key on the mat. False if it means nothing there just now. */
  pressMatKey: (key: MatKey) => boolean;
  nextRound: () => void;
  exitMinigame: () => void;

  /** Lets the card that is on its way come up once its moment is over (`now` is the game clock) and nothing else is on. */
  tickCards: (now: number) => void;
  dismissCelebration: () => void;
  dismissToast: (id: number) => void;
  /** Starts over. The adventure so far is put aside: see `bringAdventureBack`. */
  resetProgress: () => void;
  /** Goes on with the adventure that was put aside when somebody started over. */
  bringAdventureBack: () => void;
}

let serial = 0;
const nextId = () => ++serial;

function applyProgress(change: Parameters<ReturnType<typeof useProgressStore.getState>["apply"]>[0]): RewardEvent[] {
  return useProgressStore.getState().apply(change);
}

function currentProgress(): Progress {
  return useProgressStore.getState().progress;
}

function currentWorld(): World {
  return getWorld(useProgressStore.getState().world);
}

/** Where Milo is: on an island, at the party over it, or in Friendship Field. */
function placeNow(): World {
  const stage = useGameStore.getState().chapter?.stage;
  return stage === "party" ? PARTY_WORLD : stage === "field" ? FIELD_WORLD : currentWorld();
}

/** The world whose page differs between two snapshots of progress. */
function changedWorld(before: Progress, after: Progress): World | null {
  for (const id of WORLD_IDS) {
    if (before[id] !== after[id]) return getWorld(id);
  }
  return null;
}

/** The balloon flies to any place but the one it is at, once that place is open. */
function canFlyTo(to: Destination): boolean {
  const { world, progress } = useProgressStore.getState();
  return mayGo(to, whereIs(world, useGameStore.getState().chapter), progress, useSettingsStore.getState().openWorlds);
}

/** For so long after Milo gets on a ride at the fair a press does nothing: the second tap of a double tap is no wish to get off. */
const RIDE_SETTLED = 0.5;
/** So near to a friend whose game is finished Milo has to be, to be told what there is to do next. */
const IN_EARSHOT = 14;

/** So many seconds after they were last written down, the flowers of the field are written down again. */
const FLOWERS_SAVED = 5;

/** What is left behind whenever Milo leaves a world. */
const NOTHING_IN_FLIGHT = {
  dialog: null,
  minigame: null,
  activity: null,
  nearbyNpc: null,
  nearbyJob: null,
  nearBalloon: false,
  nearMusic: false,
  tune: null,
  nearCable: null,
  ride: null,
  nearFairRide: null,
  fairRide: null,
  nearKart: false,
  nearShimmer: false,
  bubble: null,
  nearBubble: null,
  panel: null,
  toasts: [],
  aloft: null,
};

export const useGameStore = create<GameState>()((set, get) => {
  /** The newest card whose fanfare and words have been played (cards are numbered in the order they come). */
  let cheered = 0;

  function celebrate(rewards: RewardEvent[], wait?: CardWait): void {
    // In the games out in the world a card waits for the end of the round anyway.
    queueCard(rewards, get().activity ? undefined : wait);
    cheerCardUp();
  }

  /** The card for something done out in the world: what has just been done is seen first. */
  const afterMoment = (): CardWait => ({ from: runtime.time + CARD_WAIT.moment });

  /** Puts a card for these rewards behind those that wait already, if they are worth one. */
  function queueCard(rewards: RewardEvent[], wait?: CardWait): void {
    // A world that was open anyway, or that Milo is standing in, is no news to him.
    const here = useProgressStore.getState().world;
    const everythingOpen = useSettingsStore.getState().openWorlds;
    const isNews = (reward: RewardEvent) => (reward.type === "world-open" ? !everythingOpen && reward.world !== here : reward.type !== "chapter-open" || !everythingOpen);
    const celebration = celebrationFromRewards(rewards.filter(isNews));
    if (celebration) set((state) => ({ celebrations: [...state.celebrations, { ...celebration, ...wait, id: nextId() }] }));
  }

  /** Puts another adventure in the place of this one, and Milo where that one begins or was left. */
  function changeAdventure(change: () => void): void {
    forgetVisit();
    const from = useProgressStore.getState().world;
    change();
    const home = currentWorld();
    runtime.field = null;
    set({ ...NOTHING_IN_FLIGHT, chapter: null, kept: [], flight: null, drive: null, shimmer: null, celebrations: [] });
    if (home.id !== from) {
      // On another island, which has to be built first.
      placeAtSpawn(home);
      set({ worldReady: false });
    } else {
      requestTeleport({ x: home.spawn.x, z: home.spawn.z, yaw: home.spawn.yaw });
    }
  }

  /** What was won in the last chapter comes on one card, as soon as that covers nothing; and so does a card that was waiting when he set out. */
  function cheerKept(): void {
    const { kept, chapter, phase } = get();
    if (cardsWait(chapter) || phase !== "playing") return;
    if (kept.length === 0) {
      cheerCardUp();
      return;
    }
    set({ kept: [] });
    celebrate(kept);
  }

  /**
   * Plays the fanfare and words of the card that has just come up, once. Cards
   * come up one at a time, oldest first, so what is said is always what is shown.
   */
  function cheerCardUp(): void {
    const state = get();
    const card = state.celebrations[0];
    if (!card || card.id <= cheered || !celebrationUp(state)) return;
    cheered = card.id;
    gameEvents.emit("celebration", { kind: card.kind, title: card.title, subtitle: card.subtitle, stickers: furtherStickers(card).map((id) => BADGES[id].title) });
  }

  /** The card at the front waits no longer. */
  function letCardUp(): void {
    set(({ celebrations: [card, ...rest] }) => ({ celebrations: card ? [{ ...card, from: undefined, most: undefined }, ...rest] : [] }));
    cheerCardUp();
  }

  function toast(icon: ToastIcon, text: string): void {
    set((state) => ({ toasts: [...state.toasts.slice(-2), { id: nextId(), icon, text }] }));
  }

  /** The music box falls quiet: its tune would play over whoever speaks next. */
  function stopTune(): void {
    if (!get().tune) return;
    set({ tune: null });
    gameEvents.emit("tune-stop", {});
  }

  /** Tells everyone what happened over the sea, and saves an island as soon as everybody of it is aboard: with the last little one, as it is said that this is everybody, and not only once their cloud has joined the others. */
  function announceSea(events: readonly SeaEvent[]): void {
    for (const event of events) {
      if (event.type === "together" || (event.type === "caught" && event.left === 0)) keep(applyProgress((p) => bringHome(p, event.world)));
      gameEvents.emit("sea-event", event);
    }
  }

  /** Tells everyone what happened at the party, stands Milo where he is wanted, and saves the photograph as it is taken. */
  function announceParty(events: readonly PartyEvent[]): void {
    for (const event of events) {
      if (event.type === "place") requestTeleport({ x: event.x, y: event.y, z: event.z, yaw: event.yaw });
      if (event.type === "click" && event.n === 2) keep(applyProgress(takePhotograph));
      gameEvents.emit("party-event", event);
    }
  }

  /** Tells everyone what happened in Friendship Field. A picture is saved as the rest of it begins to open, not only once it has. */
  function announceField(events: readonly FieldEvent[]): void {
    for (const event of events) {
      if (event.type === "follows") keep(applyProgress(followMilo));
      if (event.type === "paints") keep(applyProgress((p) => finishPicture(p, event.n)));
      gameEvents.emit("field-event", event);
    }
  }

  /** Something Milo does in the field, while he is free to and nothing else is on the screen. */
  function inTheField(does: (field: FieldState) => Step): FieldEvent[] {
    const { chapter } = get();
    if (chapter?.stage !== "field" || isInputBlocked(get())) return [];
    const { state, events } = does(chapter.field);
    if (state === chapter.field) return [];
    set({ chapter: { stage: "field", field: state } });
    announceField(events);
    return events;
  }

  /** When the flowers of the field were last written down. */
  let sownAt = 0;

  /** Sends Milo to a place. There is a crowd to follow him, and a meadow, only in the field. */
  function sendTo(place: World, field: FieldRuntime | null = null): void {
    placeAtSpawn(place);
    runtime.field = field;
    sownAt = runtime.time;
  }

  /** Out of the balloon: he stands where it sets him down, or where he hopped in if it is not to fly after all. */
  function setDown(): void {
    const { aloft } = get();
    if (!aloft) return;
    set({ aloft: null });
    requestTeleport({ ...aloft.place });
  }

  /** Writes down which flowers are open, so that he finds the field as he left it. A finished picture is saved already, and after it the next one begins with buds. */
  function saveFlowers(): void {
    const { chapter } = get();
    if (chapter?.stage !== "field" || !runtime.field || chapter.field.painted) return;
    const { meadow } = runtime.field;
    sownAt = runtime.time;
    applyProgress((p) => keepFlowers(p, meadow.pack()));
  }

  function keep(rewards: RewardEvent[]): void {
    if (rewards.length > 0) set((state) => ({ kept: [...state.kept, ...rewards] }));
  }

  function openDialog(script: DialogScript): void {
    stopTune();
    set({ dialog: { script, index: 0 } });
    gameEvents.emit("dialog-line", { speaker: script.speaker, text: script.lines[0] });
  }

  /** A friend whose game was finished for the first time tells of one thing to do next, once the game and its cards are over and Milo stands there free to go. */
  function tellWhatIsNext(state: GameState): void {
    const id = visit.playing;
    if (id === null || state.phase !== "playing" || state.minigame || state.activity || state.celebrations.length > 0 || state.panel) return;
    if (state.dialog || state.ride || state.bubble || state.fairRide) return;
    visit.playing = null;
    const world = currentWorld();
    const progress = currentProgress();
    if (state.flight || state.chapter || worldOfPuzzle(id) !== world.id || !isPuzzleComplete(progress, id)) return;
    const friend = world.npc(MINIGAMES[id].host);
    const next = nextThing(progress, world.id, friend);
    if (next && Math.hypot(runtime.player.x - friend.x, runtime.player.z - friend.z) < IN_EARSHOT) gameEvents.emit("next-thing", { npc: friend.id, line: next.line, at: next.at });
  }

  /** Tells everyone what the music box and Milo just did, and saves a copied tune. */
  function announceTune(events: readonly TuneEvent[], tune: TuneState | null): void {
    const world = currentWorld();
    for (const event of events) {
      switch (event.type) {
        case "note": {
          const stone = world.chimes.find((chime) => chime.note === event.note);
          if (stone) gameEvents.emit("tune-note", { id: stone.id, note: event.note, index: event.index });
          break;
        }
        case "turn":
          gameEvents.emit("tune-turn", { length: tune?.notes.length ?? 0, world: currentWorld().id });
          break;
        case "right":
          gameEvents.emit("tune-right", { note: event.note, index: event.index, length: tune?.notes.length ?? 0 });
          break;
        case "wrong":
          gameEvents.emit("tune-wrong", { note: event.note });
          break;
        case "copied": {
          // The rounds that count are saved; a tune played just for fun afterwards changes nothing.
          const forFun = event.round >= TUNE_ROUNDS;
          const rewards = forFun ? [] : applyProgress((p) => copyTune(p, world.id, event.round));
          const count = currentProgress()[world.id].tunes;
          gameEvents.emit("tune-copied", { round: event.round, count, total: TUNE_ROUNDS, forFun });
          if (!forFun) toast("music", `${count} / ${TUNE_ROUNDS}`);
          celebrate(rewards, afterMoment());
          break;
        }
        case "next":
          gameEvents.emit("tune-start", { round: event.round, length: tune?.notes.length ?? 0, again: false });
          break;
        case "end":
          gameEvents.emit("tune-end", {});
          break;
      }
    }
  }

  const newSeed = () => Math.floor(Math.random() * 2 ** 31);

  /** What the friend of the action game being played asked for last, and how long it has been quiet since. Nobody watches it, so it is no part of the state. */
  let asked: Asked = nothingAsked(0);

  function newActivity(id: ActionGameId, round: number): ActivitySession {
    asked = nothingAsked(runtime.time);
    return { id, round, game: startActivity(id, round, newSeed(), runtime.time), status: "playing", leaving: false };
  }

  /** Tells everyone what just happened in a mountain game, and picks up the stars Skye flies past. */
  function announceActivity(events: readonly ActivityEvent[]): void {
    for (const event of events) {
      gameEvents.emit("activity-event", event);
      if (event.game === "flying" && event.event.type === "star") get().collectStar(SKY_STAR_IDS[event.event.index]);
    }
  }

  /** Tells everyone what Milo and his kart just did, and puts him on his feet where he has got out. */
  function announceDrive(events: readonly DriveEvent[]): void {
    for (const event of events) {
      if (event.type === "in") {
        gameEvents.emit("kart-in", {});
      } else if (event.type === "out") {
        requestTeleport({ x: event.x, y: event.y, z: event.z, yaw: event.yaw });
        gameEvents.emit("kart-out", {});
      } else if (event.type === "engine") {
        gameEvents.emit("engine-event", event.event);
      } else if (event.type === "hover") {
        gameEvents.emit("hover-event", event.event);
      } else if (event.type === "pony") {
        gameEvents.emit("pony-event", event.event);
      } else if (event.type === "dig") {
        gameEvents.emit("free-dig", { does: event.does, x: event.x, z: event.z });
      } else if (event.type === "jump") {
        const { x, y, z, yaw, vx, vy, vz } = event;
        requestTeleport({ x, y, z, yaw, push: { vx, vy, vz } });
        gameEvents.emit("plane-jump", {});
      } else if (event.type === "plane") {
        gameEvents.emit("plane-event", event.event);
      } else {
        gameEvents.emit("kart-event", event.event);
      }
    }
  }

  /** Tells everyone what Milo and Shimmer just did, and puts him on his feet where she has set him down. */
  function announceShimmer(events: readonly ShimmerEvent[]): void {
    for (const event of events) {
      if (event.type === "in") {
        gameEvents.emit("wings-in", {});
      } else if (event.type === "out") {
        requestTeleport({ x: event.x, y: event.y, z: event.z, yaw: event.yaw });
        gameEvents.emit("wings-out", {});
      } else {
        gameEvents.emit("wings-event", event);
      }
    }
  }

  /**
   * The game is over. Milo is set down by the game's friend or, after a
   * driving game, stays at the wheel of the kart just where the game left it.
   * What was won by the very last tap is his, too.
   */
  function endActivity(): void {
    const session = get().activity;
    if (!session) return;
    keepWonRound();
    const kart = stillIn(session.game);
    const shimmer = activityShimmer(session.game);
    set(kart ? { activity: null, drive: drivenOn(session.game, kart) } : { activity: null });
    if (shimmer) set({ shimmer: { ...shimmer, time: runtime.time } });
    const spot = DROP_OFF[session.id];
    if (spot) requestTeleport(spot);
    gameEvents.emit("activity-ended", { id: session.id });
    cheerCardUp();
  }

  /**
   * A round is kept the moment it is won, while the friend still cheers, so a
   * child who leaves in the cheer, or closes the page, has it all the same.
   * Any card it brings waits its turn until the round is over.
   */
  function keepWonRound(): void {
    const session = get().activity;
    if (!session || !roundWon(session.game)) return;
    celebrate(applyProgress((p) => completePuzzleRound(p, session.id, session.round)));
  }

  /** Once a mountain game's round is over: cheered when it was done, or ready to play again. */
  function settleActivity(): void {
    const session = get().activity;
    if (!session || session.status !== "playing") return;
    const outcome = activityOutcome(session.game);
    if (outcome === null) return;
    if (outcome === "again") {
      // Brought home early: away, with nothing lost.
      if (session.leaving) {
        endActivity();
        return;
      }
      set({ activity: { ...session, status: "again" } });
      gameEvents.emit("activity-again", { id: session.id, round: session.round });
      cheerCardUp();
      return;
    }
    const finished = session.round >= MINIGAMES[session.id].rounds;
    set({ activity: { ...session, status: finished ? "finished" : "round-complete" } });
    gameEvents.emit("minigame-round-complete", { id: session.id, round: session.round, finished });
    // A card found during the round, or brought by it, comes up now, after the round's own cheer.
    cheerCardUp();
  }

  /** Milo gets into the cabin waiting at `stop`, and off it goes to the other station. */
  function boardCable(stop: CableStop): void {
    stopTune();
    const ride = startCableRide(stop, runtime.time);
    set({ ride });
    gameEvents.emit("cable-boarded", { from: ride.from, to: ride.to });
  }

  /** Milo gets into the bubble waiting in a hoop, and up it goes. */
  function boardBubble(stop: BubbleStopId): void {
    stopTune();
    const bubble = startBubble(stop, runtime.time);
    set({ bubble, nearBubble: null });
    gameEvents.emit("bubble-in", { from: bubble.from, to: bubble.to });
  }

  /** He asks to come down: at the next hoop on the way. */
  function bringBubbleDown(floating: BubbleRide): void {
    const bubble = comeDown(floating);
    set({ bubble });
    gameEvents.emit("bubble-down", { to: bubble.to });
  }

  /** How long the child on the mat has only looked, and what has been done about it. Kept outside the state, for it changes in every frame. */
  let matWait = newMatWait();
  /** A child who touched a place with nothing in hand has been told in this round what comes first. */
  let toldFirst = false;
  /** How long the party at the end of a round has been going on. */
  let partied = 0;
  let lastPraise = "";

  function newSession(id: MatPuzzleId, round: number): MinigameSession {
    return {
      id,
      round,
      sort: createSortState(buildRound(id, round, Math.random)),
      selected: null,
      status: "playing",
      hint: null,
      nudge: null,
      chosen: null,
      party: false,
      feedback: null,
      caption: null,
    };
  }

  /** Begins a round on a mat, with nothing done and nothing said in it yet. */
  function dealRound(id: MatPuzzleId, round: number): void {
    matWait = newMatWait();
    toldFirst = false;
    set({ minigame: newSession(id, round), dialog: null });
  }

  /** The party at the end of a round is over: now for the button, and for any card the round has earned. */
  function endParty(): void {
    const session = get().minigame;
    if (!session?.party) return;
    set({ minigame: { ...session, party: false } });
    gameEvents.emit("minigame-party-over", {});
    cheerCardUp();
  }

  /** Where `itemId` belongs, as a hint shows it. */
  function placeOf(sort: SortState, itemId: string): { itemId: string; targetId: string } | null {
    const target = correctTargetFor(sort.round, itemId);
    return target ? { itemId, targetId: target.id } : null;
  }

  return {
    phase: "menu",
    worldReady: false,
    panel: null,
    lastPanel: null,
    dialog: null,
    minigame: null,
    activity: null,
    nearbyNpc: null,
    heardOut: false,
    nearbyJob: null,
    nearBalloon: false,
    nearMusic: false,
    tune: null,
    nearCable: null,
    ride: null,
    nearFairRide: null,
    fairRide: null,
    fairSpin: leaveCarousel(null, 0),
    drive: null,
    nearKart: false,
    shimmer: null,
    nearShimmer: false,
    bubble: null,
    nearBubble: null,
    chapter: null,
    kept: [],
    flight: null,
    aloft: null,
    celebrations: [],
    toasts: [],

    setWorldReady: (worldReady) => set({ worldReady }),

    play: () => {
      set({ phase: "playing", panel: null, lastPanel: null });
      // A card still waiting from a game left for the menu comes up now.
      cheerCardUp();
    },

    pause: () => {
      if (get().phase === "playing") set({ phase: "paused" });
    },

    resume: () => {
      if (get().phase === "paused") set({ phase: "playing", panel: null, lastPanel: null });
    },

    quitToMenu: () => {
      const { activity, ride, bubble, fairRide, chapter, kept } = get();
      keepWonRound();
      if (chapter) {
        saveFlowers();
        // The menu shows the airfield itself, which has to be built again first.
        sendTo(currentWorld());
        set({ ...NOTHING_IN_FLIGHT, phase: "menu", chapter: null, kept: [], flight: null, worldReady: false });
        queueCard(kept);
        return;
      }
      setDown();
      // Milo is set down on his feet, rather than left on a sled, in the sky or in a cabin:
      // by the game's friend, at the station the cable car, the balcony the letter tube or the hoop the bubble was taking him to, or beside the fair's ride.
      const spot = activity ? DROP_OFF[activity.id] : ride ? rideLine(currentWorld().id).stops[ride.to] : bubble ? bubbleStand(bubble.to) : fairRide ? fairRideOff(fairRide, runtime.time) : null;
      set({ phase: "menu", panel: null, lastPanel: null, dialog: null, minigame: null, activity: null, ride: null, bubble: null, fairRide: null, tune: null });
      // Out of a driving game he stays in his kart, just where it was.
      const kart = activity ? stillIn(activity.game) : null;
      if (activity && kart) set({ drive: drivenOn(activity.game, kart) });
      const shimmer = activity ? activityShimmer(activity.game) : null;
      if (shimmer) set({ shimmer: { ...shimmer, time: runtime.time } });
      if (spot) requestTeleport({ x: spot.x, z: spot.z, yaw: spot.yaw });
    },

    openPanel: (panel) => set({ panel }),
    closePanel: () => set(({ panel }) => ({ panel: null, lastPanel: panel })),

    setNearbyNpc: (nearbyNpc) => {
      if (get().nearbyNpc !== nearbyNpc) set({ nearbyNpc, heardOut: false });
    },

    setNearbyJob: (nearbyJob) => {
      if (get().nearbyJob === nearbyJob) return;
      set({ nearbyJob });
      if (nearbyJob !== null) gameEvents.emit("job-near", { id: nearbyJob, kind: currentWorld().job.kind });
    },

    setNearBalloon: (nearBalloon) => {
      if (get().nearBalloon !== nearBalloon) set({ nearBalloon });
    },

    setNearMusic: (nearMusic) => {
      if (get().nearMusic === nearMusic) return;
      set({ nearMusic });
      // Walking round the box while copying a tune is no news.
      if (!nearMusic || get().tune) return;
      const world = currentWorld().id;
      gameEvents.emit("music-near", { world, done: allTunesCopied(currentProgress(), world) });
    },

    setNearCable: (nearCable) => {
      if (get().nearCable !== nearCable) set({ nearCable });
    },

    setNearBubble: (nearBubble) => {
      if (get().nearBubble !== nearBubble) set({ nearBubble });
    },

    interact: () => {
      const state = get();
      if (state.phase !== "playing" || state.flight !== null || state.ride !== null) return;
      if (state.fairRide) {
        if (actionNow(state) === "ride-out") state.hopFairRide();
        return;
      }
      if (state.dialog) {
        state.advanceDialog();
        return;
      }
      if (state.panel !== null || celebrationUp(state)) return;
      // Once a mountain game's round is over, E or Enter is its first choice: the next round, another go or the way back.
      if (state.activity) {
        if (state.activity.status !== "playing") {
          state.nextActivity();
          return;
        }
        // While one is played, it reads aloud what is there to be read, or says again what the friend asked for.
        const text = readAloud(state.activity.game) ?? asked.say;
        if (text) gameEvents.emit("say", { text });
        return;
      }
      if (state.minigame) return;
      const action = actionNow(state);
      if (state.bubble) {
        if (action === "bubble-down") bringBubbleDown(state.bubble);
        return;
      }
      if (action === "talk" && state.nearbyNpc) openDialog(state.chapter ? partyScript(state.nearbyNpc, currentProgress(), state.chapter.stage === "party" ? howManyHere(state.chapter.party) : undefined) : npcDialog(state.nearbyNpc, currentProgress(), visit.begun));
      else if (action === "job" && state.nearbyJob) state.doJob(state.nearbyJob);
      else if (action === "music") state.playMusicBox(runtime.time);
      else if (action === "cable" && state.nearCable) boardCable(state.nearCable);
      else if (action === "bubble-in" && state.nearBubble) boardBubble(state.nearBubble);
      else if (action === "ride-in") state.hopFairRide();
      else if (action === "balloon") set({ panel: "worlds" });
      else if (action === "kart-in" || action === "kart-out") state.hopKart();
      else if (action === "wings-in" || action === "wings-out") state.hopShimmer();
    },

    advanceDialog: () => {
      const dialog = get().dialog;
      if (!dialog) return;
      const { script, index } = dialog;
      if (index < script.lines.length - 1) {
        set({ dialog: { script, index: index + 1 } });
        gameEvents.emit("dialog-line", { speaker: script.speaker, text: script.lines[index + 1] });
        return;
      }

      set({ dialog: null, heardOut: true });
      gameEvents.emit("dialog-closed", {});
      const action = script.action;
      if (!action) return;
      // A mission belongs to the world of the friend who talks about it.
      const world = worldOfNpc(script.speaker).id;
      if (action.type === "start-rescue") {
        applyProgress((p) => startMission(p, world));
      } else if (action.type === "complete-rescue") {
        const rewards = applyProgress((p) => completeMission(p, world));
        if (currentProgress()[world].mission === "complete") gameEvents.emit("rescue-complete", { world });
        celebrate(rewards, { from: runtime.time + CARD_WAIT.home, most: runtime.time + CARD_WAIT.homeMost });
      } else if (action.type === "fly") {
        get().takeOff(action.to);
      } else if (action.type === "photograph") {
        const { chapter } = get();
        if (chapter?.stage === "party") set({ chapter: { stage: "party", party: askForPhoto(chapter.party) } });
      } else {
        get().startMinigame(action.puzzle);
      }
    },

    collectStar: (starId) => {
      const before = currentProgress();
      const rewards = applyProgress((p) => collectStar(p, starId));
      const world = changedWorld(before, currentProgress());
      if (!world) return;
      const count = currentProgress()[world.id].stars.length;
      const total = world.stars.length;
      gameEvents.emit("star-collected", { id: starId, count, total });
      toast("star", `${count} / ${total}`);
      celebrate(rewards, afterMoment());
    },

    collectTreasure: (treasureId) => {
      const before = currentProgress();
      const rewards = applyProgress((p) => collectTreasure(p, treasureId));
      const world = changedWorld(before, currentProgress());
      if (!world?.hunt) return;
      const count = currentProgress()[world.id].treasures.length;
      const total = world.hunt.items.length;
      gameEvents.emit("treasure-collected", { id: treasureId, kind: world.hunt.kind, count, total });
      toast(world.hunt.kind, `${count} / ${total}`);
      celebrate(rewards, afterMoment());
    },

    doJob: (spotId) => {
      const before = currentProgress();
      const rewards = applyProgress((p) => doJob(p, spotId));
      const world = changedWorld(before, currentProgress());
      if (!world) return;
      const { kind, spots } = world.job;
      const count = currentProgress()[world.id].jobs.length;
      // Nothing waits here any more.
      if (get().nearbyJob === spotId) set({ nearbyJob: null });
      gameEvents.emit("job-done", { id: spotId, kind, count, total: spots.length });
      toast(kind, `${count} / ${spots.length}`);
      celebrate(rewards, afterMoment());
    },

    findLittleOne: (littleId) => {
      const before = currentProgress();
      const rewards = applyProgress((p) => findLittleOne(p, littleId));
      const world = changedWorld(before, currentProgress());
      if (!world) return;
      const { kind, littleOnes } = world.mission;
      const count = currentProgress()[world.id].found.length;
      const total = littleOnes.length;
      const name = littleOnes.find((little) => little.id === littleId)?.name ?? `A ${kind}`;
      gameEvents.emit("little-one-found", { id: littleId, name, kind, count, total });
      toast(kind, `${name} found!  ${count} / ${total}`);
      celebrate(rewards, afterMoment());
    },

    playMusicBox: (now) => {
      const tune = get().tune;
      if (tune) {
        // Heard again from the beginning, while it is Milo's turn; never while the box is playing or cheering.
        if (tune.phase !== "copy") return;
        set({ tune: replayTune(tune, now) });
        gameEvents.emit("tune-start", { round: tune.round, length: tune.notes.length, again: true });
        return;
      }
      const world = currentWorld();
      // The next tune to copy, or, once all are copied, one more just for fun.
      const round = Math.min(currentProgress()[world.id].tunes, TUNE_ROUNDS);
      const next = startTune(round, world.chimes.length, Math.floor(Math.random() * 2 ** 31), now);
      set({ tune: next });
      gameEvents.emit("tune-start", { round, length: next.notes.length, again: false });
    },

    tickTune: (now, distance) => {
      const tune = get().tune;
      if (!tune) return;
      if (distance > TUNE_REACH) {
        stopTune();
        return;
      }
      const { state, events } = tickTune(tune, now, currentWorld().chimes.length);
      if (state !== tune) set({ tune: state });
      announceTune(events, state);
    },

    singStone: (note, now, still = true) => {
      const tune = get().tune;
      if (!tune) return true;
      const { state, events, settled } = stepOnStone(tune, note, now, still);
      if (state !== tune) set({ tune: state });
      announceTune(events, state);
      return settled;
    },

    reuniteLittleOnes: () => {
      const state = get();
      const progress = currentProgress();
      const world = currentWorld();
      if (progress[world.id].mission !== "active" || !allFound(progress, world.id)) return false;
      if (state.phase !== "playing" || state.dialog || state.minigame || state.activity || state.ride || state.bubble || state.fairRide) return false;
      openDialog(npcDialog(world.mission.host, progress));
      return true;
    },

    takeOff: (to) => {
      const { flight, drive, shimmer, phase, nearBalloon } = get();
      if (flight !== null || !canFlyTo(to)) return false;
      const { x, y, z, yaw } = runtime.player;
      // From beside it he is seen to hop in. From anywhere else on the island, and from the title screen, the veil closes at once.
      const hopsIn = phase === "playing" && nearBalloon && canHopIn({ x, y, z }, placeNow().balloon);
      // A kart or a digger Milo was sitting in is left standing where it is, with nobody in it.
      const vehicle = vehicleIn(currentWorld().id);
      const aloft: BalloonRide | null = hopsIn ? { way: "up", place: { x, y, z, yaw }, seen: true, hurried: false } : null;
      set({ ...NOTHING_IN_FLIGHT, flight: to, aloft, drive: drive && vehicle && leftStanding(drive, vehicle, runtime.time) });
      // The chapter has no title screen: chosen there, it starts at once.
      if (!isWorldPlace(to)) set({ phase: "playing" });
      // Shimmer flies no further than the garden: she waits on the nearest leaf.
      if (shimmer) set({ shimmer: restShimmer(shimmer, runtime.time, GARDEN_AIR) });
      return true;
    },

    travel: (to) => {
      if (!canFlyTo(to)) return false;
      saveFlowers();
      const progress = currentProgress();
      const world = isWorldPlace(to) ? to : "airfield";
      useProgressStore.getState().travel(world);
      if (to === "field") sendTo(FIELD_WORLD, { crowd: new FieldCrowd(), meadow: new Meadow(progress.chapter.field.open) });
      else sendTo(to === "party" ? PARTY_WORLD : getWorld(world));
      const chapter = isWorldPlace(to) ? null : newChapter(to, progress, runtime.time);
      // The new world has to be built before anyone can stand on it. The kart is back in its bay whenever Milo comes back.
      set({ ...NOTHING_IN_FLIGHT, chapter, worldReady: false, drive: null, shimmer: null });
      // A card that was still on its way need not tell him that the island is open on which he lands.
      set(({ celebrations }) => ({ celebrations: celebrations.flatMap((card) => withoutOpening(card, world) ?? []) }));
      if (isWorldPlace(to)) gameEvents.emit("travel", { world: to });
      else gameEvents.emit("chapter", { stage: to, again: { sea: isEverybodyHome(progress), party: isChapterComplete(progress), field: progress.chapter.field.followed }[to] });
      return true;
    },

    bringDown: () => {
      const { flight, phase, chapter } = get();
      if (flight === null || phase !== "playing" || chapter) return;
      const { spawn, groundHeight } = currentWorld();
      const place = { x: spawn.x, y: groundHeight(spawn.x, spawn.z), z: spawn.z, yaw: spawn.yaw };
      set({ aloft: { way: "down", place, seen: false, hurried: false } });
    },

    arrive: () => {
      const { aloft } = get();
      if (aloft?.way === "down") set({ aloft: { ...aloft, seen: true } });
      else get().land();
    },

    endRide: () => {
      const { aloft } = get();
      if (aloft?.way === "down") get().land();
      else if (aloft) set({ aloft: { ...aloft, seen: false } });
    },

    hurryRide: () => {
      const { aloft } = get();
      if (aloft?.seen) set({ aloft: { ...aloft, hurried: true } });
    },

    land: () => {
      const { flight, chapter } = get();
      setDown();
      // The last chapter begins as the veil lifts, however long it was got ready behind it.
      set({ flight: null, chapter: chapter && chapter.stage === flight ? newChapter(flight, currentProgress(), runtime.time) : chapter });
      cheerKept();
    },

    tickSea: (now, hands) => {
      const { chapter, phase, panel, flight } = get();
      if (chapter?.stage !== "sea" || phase !== "playing" || flight === "sea") return;
      // Behind a card, and while the balloon is fetching him away, she flies by herself.
      const { state, events } = tickSea(chapter.sea, now, panel === null && flight === null ? hands : null);
      if (state !== chapter.sea) set({ chapter: { stage: "sea", sea: state } });
      announceSea(events);
      if (state.phase === "done" && flight === null) get().takeOff("party");
    },

    tickParty: (now, input) => {
      const game = get();
      const { chapter } = game;
      if (chapter?.stage !== "party" || game.phase !== "playing" || game.flight === "party") return;
      const busy = game.panel !== null || game.dialog !== null || celebrationUp(game);
      const { state, events } = tickParty(chapter.party, now, { ...input, busy });
      set({ chapter: { stage: "party", party: state } });
      announceParty(events);
      cheerKept();
    },

    closeAlbum: () => {
      const { chapter } = get();
      if (chapter?.stage !== "party") return;
      const party = closeAlbum(chapter.party);
      if (party === chapter.party) return;
      set({ chapter: { stage: "party", party } });
    },

    tickField: (now, input) => {
      const game = get();
      const { chapter } = game;
      const { field: here } = runtime;
      if (chapter?.stage !== "field" || !here || game.phase !== "playing" || game.flight === "field") return;
      const { crowd, meadow } = here;
      const { milo } = input;
      const busy = game.panel !== null || celebrationUp(game);
      const { state, events } = tickField(chapter.field, now, { ...input, busy, view: runtime.camera, near: crowd.nearest(milo, chapter.field.near), open: meadow.share });
      const passed = clamp(now - chapter.field.now, 0, 0.1);
      crowd.go(state, milo, input.passed ?? passed);
      // Wherever he is and all who are with him, flowers open; and all of them, from him outwards, once there are enough.
      meadow.tread(milo.x, milo.z);
      for (const one of crowd.figures) if (one.sows) meadow.tread(one.x, one.z);
      if (state.painted) meadow.wave(state.painted, openedTo(state));
      meadow.go(passed);
      set({ chapter: { stage: "field", field: state } });
      announceField(events);
      if (now - sownAt >= FLOWERS_SAVED) saveFlowers();
      cheerKept();
    },

    callEverybody: (call) => {
      inTheField((field) => callAll(field, call, runtime.camera.yaw));
    },

    tapFriend: (who) => {
      inTheField((field) => tapOn(field, who));
    },

    lookFromAbove: () => {
      inTheField(lookFromAbove);
    },

    sowAgain: () => {
      const sows = inTheField(sowAgain).some((event) => event.type === "buds");
      if (sows && runtime.field) runtime.field.meadow = new Meadow();
    },

    startMinigame: (id) => {
      const progress = currentProgress();
      const round = nextPuzzleRound(progress, id);
      visit.begun.add(id);
      visit.playing = isPuzzleComplete(progress, id) ? null : id;
      // A plane still on her way home without Milo is home at once: she flies through nobody's game.
      const { drive } = get();
      const vehicle = vehicleIn(currentWorld().id);
      if (drive?.alone && vehicle) set({ drive: leftStanding(drive, vehicle, runtime.time) });
      if (isActionGame(id)) {
        stopTune();
        set({ activity: newActivity(id, round), dialog: null });
        // Milo plays the garden's other games on his feet, so Shimmer is left on a leaf to wait, out of sight until the game is over.
        const { shimmer } = get();
        if (shimmer && shimmer.mode !== "parked") set({ shimmer: restShimmer(shimmer, runtime.time, GARDEN_AIR) });
      } else {
        dealRound(id, round);
      }
      gameEvents.emit("minigame-started", { id, round, instruction: MINIGAMES[id].instruction });
    },

    tickActivity: (now, input) => {
      const session = get().activity;
      if (!session || get().phase !== "playing") return;
      if (session.status !== "playing") {
        const game = afterRound(session.game, now);
        if (game !== session.game) set({ activity: { ...session, game } });
        return;
      }
      const { game, events } = tickActivity(session.game, now, input);
      const quiet = tickAsked(heardAsked(asked, events, game), now, game, input.talking);
      asked = quiet.asked;
      if (game !== session.game) set({ activity: { ...session, game } });
      announceActivity(events);
      if (quiet.say) gameEvents.emit("ask-again", { text: quiet.say });
      keepWonRound();
      settleActivity();
    },

    pickHold: (column) => {
      const session = get().activity;
      if (!session || session.status !== "playing" || get().phase !== "playing") return;
      const { game, events } = pickActivityHold(session.game, column, runtime.time);
      if (game === session.game) return;
      asked = stirredAsked(heardAsked(asked, events, game));
      set({ activity: { ...session, game } });
      announceActivity(events);
    },

    nextActivity: () => {
      const session = get().activity;
      if (!session) return;
      if (session.status === "finished") {
        endActivity();
      } else if (session.status === "again") {
        const game = tryActivityAgain(session.game, newSeed(), runtime.time);
        asked = nothingAsked(runtime.time);
        set({ activity: { ...session, game, status: "playing", leaving: false } });
        gameEvents.emit("minigame-started", { id: session.id, round: session.round, instruction: MINIGAMES[session.id].instruction });
      } else if (session.status === "round-complete") {
        const round = session.round + 1;
        const game = startNextRound(session.game, round, newSeed(), runtime.time);
        set({ activity: { ...session, round, game, status: "playing", leaving: false } });
        gameEvents.emit("minigame-started", { id: session.id, round, instruction: `Round ${round}!` });
      }
    },

    answerActivity: (number) => {
      const session = get().activity;
      if (!session || session.status !== "playing" || get().phase !== "playing") return;
      const { game, events } = answerActivity(session.game, number);
      if (game === session.game) return;
      asked = stirredAsked(heardAsked(asked, events, game));
      set({ activity: { ...session, game } });
      announceActivity(events);
    },

    // A press that moves nothing can still be heard, as the crane's nudge
    // when there is nowhere further to swing.
    pressActivity: (press) => {
      const session = get().activity;
      if (!session || session.status !== "playing" || get().phase !== "playing") return;
      const { game, events } = pressActivity(session.game, press);
      asked = stirredAsked(heardAsked(asked, events, game));
      if (game !== session.game) set({ activity: { ...session, game } });
      announceActivity(events);
    },

    tapActivity: (cell) => {
      const session = get().activity;
      if (!session || session.status !== "playing" || get().phase !== "playing") return;
      const { game, events } = tapActivity(session.game, cell);
      asked = stirredAsked(heardAsked(asked, events, game));
      if (game !== session.game) set({ activity: { ...session, game } });
      announceActivity(events);
    },

    leaveActivity: () => {
      const session = get().activity;
      if (!session) return;
      const stop = session.status === "playing" ? stopActivity(session.game, runtime.time) : null;
      if (!stop) {
        endActivity();
        return;
      }
      set({ activity: { ...session, game: stop.game, leaving: true } });
      announceActivity(stop.events);
    },

    tickDrive: (now, input, milo) => {
      const state = get();
      const vehicle = vehicleIn(currentWorld().id);
      // Only where there is something to drive; and while one of the world's games is on, the game has it. In the last chapter she flies by other rules.
      if (state.activity !== null || !vehicle || state.chapter !== null) return;
      // The kart or the digger is in its bay from the world's first moment, also behind the menu.
      const drive = state.drive ?? waitingVehicle(vehicle, now);
      if (state.phase !== "playing") {
        if (drive !== state.drive) set({ drive });
        return;
      }
      // Whenever Milo himself would have to stand and wait, the kart pulls up by itself. Parked it is not moved on at all, but for a plane that flies home without him.
      const waits = drive.mode === "parked" && !drive.alone;
      // The digger's bucket comes down on none of the little ones, hidden or running along.
      const hands = isInputBlocked(state) ? null : input?.scoop ? { ...input, near: runtime.littleOnes } : input;
      const moved = waits ? { state: drive, events: [] } : tickVehicle(drive, now, hands, vehicle, milo.y === undefined ? null : { x: milo.x, y: milo.y, z: milo.z });
      const near = state.flight === null && withinReach(moved.state, milo, vehicle.reach);
      // A kart that only stands wakes nobody who is watching it.
      if (moved.state !== state.drive || near !== state.nearKart) set({ drive: moved.state, nearKart: near });
      announceDrive(moved.events);
    },

    hopKart: () => {
      const state = get();
      const { drive } = state;
      const vehicle = vehicleIn(currentWorld().id);
      // Not while a friend is talking or a card is up; and in one of the world's games the kart is the game's.
      if (!drive || !vehicle || isInputBlocked(state)) return;
      if (drive.mode === "parked" && !state.nearKart) return;
      const step = drive.mode === "parked" ? boardVehicle(drive, vehicle, runtime.time) : leaveVehicle(drive, vehicle);
      // In his kart Milo is no longer by the music box's barrels: a tune he was copying stops.
      if (drive.mode === "parked") stopTune();
      set({ drive: step.state, nearKart: false });
      announceDrive(step.events);
    },

    tickShimmer: (now, hands, milo) => {
      const state = get();
      if (state.activity !== null || currentWorld().id !== "garden") return;
      // She waits on her own leaf from the garden's first moment, also behind the menu.
      const shimmer = state.shimmer ?? startShimmer(GARDEN_AIR.landings[0], now);
      if (state.phase !== "playing") {
        if (shimmer !== state.shimmer) set({ shimmer });
        return;
      }
      const { state: moved, events } = tickShimmer(shimmer, now, isInputBlocked(state) ? null : hands, GARDEN_AIR, milo);
      const near = state.flight === null && besideShimmer(moved, milo);
      // While she only waits, nobody who is watching her is woken.
      const waiting = shimmer === state.shimmer && moved.mode === "parked" && shimmer.mode === "parked";
      if (!waiting || near !== state.nearShimmer) set({ shimmer: moved, nearShimmer: near });
      announceShimmer(events);
    },

    hopShimmer: () => {
      const state = get();
      const { shimmer } = state;
      if (!shimmer || isInputBlocked(state)) return;
      if (shimmer.mode === "parked" && !state.nearShimmer) return;
      const step = shimmer.mode === "parked" ? hopOnShimmer(shimmer, runtime.time) : hopOffShimmer(shimmer, GARDEN_AIR);
      if (shimmer.mode === "parked") stopTune();
      set({ shimmer: step.state, nearShimmer: false });
      announceShimmer(step.events);
    },

    tickRide: (now) => {
      const { ride, phase } = get();
      const line = rideLine(currentWorld().id);
      if (!ride || phase !== "playing" || !line.over(ride, now)) return;
      set({ ride: null });
      const stop = line.stops[ride.to];
      requestTeleport({ x: stop.x, z: stop.z, yaw: stop.yaw });
      gameEvents.emit("cable-arrived", { at: ride.to });
    },

    tickBubble: (now) => {
      const { bubble, phase } = get();
      if (!bubble || phase !== "playing") return;
      const step = tickBubble(bubble, now);
      if (!step.over) {
        if (step.ride !== bubble) set({ bubble: step.ride });
        return;
      }
      set({ bubble: null });
      const { x, z, yaw } = bubbleStand(bubble.to);
      requestTeleport({ x, z, yaw });
      gameEvents.emit("bubble-out", { at: bubble.to });
    },

    tickFairRide: (now, milo) => {
      const state = get();
      const { fairRide } = state;
      if (!fairRide) {
        // In his ball, or right beside it, he is at the ball.
        const near = currentWorld().id === "funfair" && state.flight === null ? fairRideNear(milo, state.drive?.kart) : null;
        if (near !== state.nearFairRide) set({ nearFairRide: near });
        return;
      }
      if (state.phase !== "playing") return;
      const { ride, events } = tickFairRide(fairRide, now);
      if (ride !== fairRide) set(ride || fairRide.id === "helter" ? { fairRide: ride } : { fairRide: ride, fairSpin: leaveCarousel(fairRide, now) });
      for (const event of events) gameEvents.emit("fair-ride", { id: fairRide.id, part: event.type === "part" ? event.part : event.type });
      if (!ride) requestTeleport(fairRideOff(fairRide, now));
    },

    hopFairRide: () => {
      const state = get();
      const { fairRide, nearFairRide } = state;
      if (fairRide) {
        if (state.phase !== "playing" || runtime.time - fairRide.since < RIDE_SETTLED) return;
        set(fairRide.id === "helter" ? { fairRide: null } : { fairRide: null, fairSpin: leaveCarousel(fairRide, runtime.time) });
        requestTeleport(fairRideOff(fairRide, runtime.time));
        gameEvents.emit("fair-ride", { id: fairRide.id, part: "off" });
        return;
      }
      if (nearFairRide === null || isInputBlocked(state)) return;
      stopTune();
      const ride = startFairRide(nearFairRide, runtime.player, runtime.time, spinNow(state.fairSpin, runtime.time));
      set({ fairRide: ride, nearFairRide: null });
      gameEvents.emit("fair-ride", { id: ride.id, part: ride.told });
    },

    selectItem: (itemId) => {
      const session = get().minigame;
      if (!session || session.status !== "playing") return;
      touchWait(matWait);
      if (itemId === null || itemId === session.selected || itemId in session.sort.placed) {
        if (session.selected !== null || session.chosen !== null) set({ minigame: { ...session, selected: null, chosen: null } });
        return;
      }
      const item = session.sort.round.items.find((candidate) => candidate.id === itemId);
      if (!item) return;
      const line = pickUpLine(session.id, item);
      const caption = line === null ? session.caption : { serial: nextId(), line };
      // Help that is up is for the piece in hand.
      const hint = session.hint && placeOf(session.sort, itemId);
      set({ minigame: { ...session, selected: itemId, chosen: null, caption, hint } });
      gameEvents.emit("minigame-select", { itemId, line });
    },

    placeItem: (itemId, targetId) => {
      const session = get().minigame;
      if (!session || session.status !== "playing") return;
      touchWait(matWait);
      const { state: sort, result } = attemptPlace(session.sort, itemId, targetId);
      if (result === "ignored") return;

      const item = sort.round.items.find((i) => i.id === itemId)!;
      const target = sort.round.targets.find((t) => t.id === targetId)!;
      const helped = result === "wrong" && sort.missStreak >= HINT_AFTER_MISSES;
      // Help that has come stays until a piece is in its place.
      const hint = hintFor(sort, itemId) ?? (result === "wrong" && session.hint ? placeOf(sort, itemId) : null);
      const detail = { itemKind: item.kind, targetKind: target.kind, itemShows: item.shows, targetShows: target.shows };
      const right = correctTargetFor(sort.round, itemId) ?? target;
      const line = !helped
        ? feedbackLine(session.id, result, { ...detail, lastPraise })
        : sort.missStreak === HINT_AFTER_MISSES
          ? lookLine(session.id)
          : showLine(session.id, { ...detail, targetKind: right.kind, targetShows: right.shows });
      if (result === "correct") lastPraise = line;
      const complete = isRoundComplete(sort);
      const finished = complete && session.round >= MINIGAMES[session.id].rounds;

      partied = 0;
      set({
        minigame: {
          ...session,
          sort,
          // After a miss the child keeps holding the item, ready to try another target.
          selected: result === "correct" ? null : itemId,
          chosen: null,
          hint,
          party: complete,
          feedback: { serial: nextId(), result, itemId, targetId, line },
          status: complete ? (finished ? "finished" : "round-complete") : "playing",
        },
      });
      gameEvents.emit("minigame-result", { id: session.id, result, itemId, targetId, line });

      if (complete) {
        const rewards = applyProgress((p) => completePuzzleRound(p, session.id, session.round));
        gameEvents.emit("minigame-round-complete", { id: session.id, round: session.round, finished });
        celebrate(rewards);
      }
    },

    tickMinigame: (dt) => {
      const state = get();
      const session = state.minigame;
      if (!session || state.phase !== "playing" || state.panel !== null || celebrationUp(state)) return;
      if (session.party) {
        partied += dt;
        if (partied >= PARTY.seconds) endParty();
        return;
      }
      if (session.status !== "playing") return;
      const due = passWait(matWait, dt);
      if (due === null) return;
      const itemId = session.selected ?? remainingItems(session.sort)[0]?.id;
      const place = itemId === undefined ? null : placeOf(session.sort, itemId);
      if (!place) return;
      if (due === "help") {
        set({ minigame: { ...session, hint: place } });
        return;
      }
      set({ minigame: { ...session, nudge: { serial: nextId(), ...place } } });
      if (due === "again") gameEvents.emit("minigame-again", { id: session.id, line: MINIGAMES[session.id].instruction, asked: false });
    },

    hearTask: () => {
      const session = get().minigame;
      if (!session || session.status !== "playing") return;
      touchWait(matWait);
      gameEvents.emit("minigame-again", { id: session.id, line: MINIGAMES[session.id].instruction, asked: true });
    },

    touchMat: (what) => {
      const session = get().minigame;
      if (!session || session.status !== "playing") return;
      touchWait(matWait);
      const line = what === "place" && session.selected === null && !toldFirst ? pickFirstLine(session.id) : null;
      if (line !== null) {
        toldFirst = true;
        set({ minigame: { ...session, caption: { serial: nextId(), line } } });
      }
      gameEvents.emit("minigame-touch", { what, line });
    },

    hurryParty: () => {
      if (partied >= PARTY.least) endParty();
    },

    pressMatKey: (key) => {
      const state = get();
      const session = state.minigame;
      if (!session || state.phase !== "playing" || state.panel !== null || celebrationUp(state)) return false;
      if (session.party) {
        if (key !== "go") return false;
        state.hurryParty();
        return true;
      }
      if (session.status !== "playing") {
        if (key !== "go") return false;
        state.nextRound();
        return true;
      }
      const { selected, chosen, sort } = session;
      const choose = (next: string | null) => set(({ minigame }) => (minigame && minigame.status === "playing" ? { minigame: { ...minigame, chosen: next } } : {}));
      if (key === "letGo") {
        if (selected === null) return false;
        state.selectItem(null);
        choose(selected);
        return true;
      }
      if (key !== "go" || chosen === null) {
        touchWait(matWait);
        choose(stepChoice(sort, selected, chosen, key === "back" ? "back" : "on"));
        return true;
      }
      if (selected === null) {
        state.selectItem(chosen);
        choose(choices(sort, chosen)[0] ?? null);
        return true;
      }
      state.placeItem(selected, chosen);
      const after = get().minigame;
      // In its place: on to the next loose piece. Not yet: the same place stays chosen, and the arrows go on from there.
      if (after) choose(after.selected === null ? (choices(after.sort, null)[0] ?? null) : chosen);
      return true;
    },

    nextRound: () => {
      const session = get().minigame;
      if (!session) return;
      endParty();
      if (session.status === "finished") {
        get().exitMinigame();
        return;
      }
      if (session.status !== "round-complete") return;
      const round = session.round + 1;
      dealRound(session.id, round);
      gameEvents.emit("minigame-started", { id: session.id, round, instruction: `Round ${round}!` });
    },

    exitMinigame: () => {
      if (!get().minigame) return;
      set({ minigame: null });
      gameEvents.emit("minigame-left", {});
      // A card that waited for the party comes up now.
      cheerCardUp();
    },

    tickCards: (now) => {
      const state = get();
      tellWhatIsNext(state);
      const [card] = state.celebrations;
      if (card?.from === undefined || state.phase !== "playing" || !mayComeUp(card, now, runtime.homing)) return;
      const busy =
        state.panel !== null || state.flight !== null || state.dialog !== null || state.ride !== null || state.bubble !== null || state.fairRide !== null ||
        state.minigame?.status === "playing" || (state.tune !== null && state.tune.phase !== "cheer");
      if (!busy) letCardUp();
    },

    dismissCelebration: () => {
      set((state) => ({ celebrations: state.celebrations.slice(1) }));
      // The game stays dimmed from one card to the next.
      letCardUp();
    },

    dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

    resetProgress: () => changeAdventure(useProgressStore.getState().reset),

    bringAdventureBack: () => changeAdventure(useProgressStore.getState().bringBack),
  };
});

/** The words under a play mat: the name of a piece just picked up, or what was said about the last try. */
export interface MinigameWords {
  /** Changes with every new line, also when the same words are said again. */
  serial: number;
  line: string;
  tone: "name" | MinigameFeedback["result"];
}

/** The newest words of a game, or null while nothing has been said in this round. */
export function minigameWords(session: Pick<MinigameSession, "feedback" | "caption">): MinigameWords | null {
  const { feedback, caption } = session;
  if (caption && (!feedback || caption.serial > feedback.serial)) return { serial: caption.serial, line: caption.line, tone: "name" };
  return feedback ? { serial: feedback.serial, line: feedback.line, tone: feedback.result } : null;
}

/** A card has been earned and still leaves the picture to the moment that earned it. */
const isCardComing = ({ celebrations }: Pick<GameState, "celebrations">): boolean => celebrations[0]?.from !== undefined;

/**
 * A card is up for the child to see: one is waiting, its moment has come, and no mountain game is
 * on the move under it. A card found during a race, a flight, a climb or a
 * round-up waits, with its fanfare and words, until the round is over or Milo
 * is set down, so it never covers the game or talks over the friend playing it.
 * So does one that was still waiting when he set out into the last chapter, and
 * one a round on a mat has earned, until the party at its end is over.
 */
export function celebrationUp(state: Pick<GameState, "activity" | "celebrations" | "chapter"> & Partial<Pick<GameState, "minigame">>): boolean {
  return state.celebrations.length > 0 && !isCardComing(state) && state.activity?.status !== "playing" && !state.minigame?.party && !cardsWait(state.chapter);
}

/** Whether the veil is before the world: while it is got ready, and on a flight whenever the balloon is not to be seen. */
export const isVeiled = ({ worldReady, flight, aloft }: Pick<GameState, "worldReady" | "flight" | "aloft">): boolean => !worldReady || (flight !== null && !aloft?.seen);

/**
 * Whether Escape or P pauses the game: while he plays, and neither a panel nor
 * a card is up, which Escape closes. Up in the balloon there is nothing to pause.
 */
export function mayPause(state: Pick<GameState, "phase" | "panel" | "activity" | "celebrations" | "chapter" | "flight" | "worldReady"> & Partial<Pick<GameState, "minigame">>): boolean {
  const lastCard = state.chapter?.stage === "party" && state.chapter.party.stage === "end";
  return state.phase === "playing" && state.panel === null && !celebrationUp(state) && !lastCard && state.flight === null && state.worldReady;
}

/**
 * The notes for things just found wait their turn while something else holds
 * the screen: a menu, a card or a panel, or one of the mountain's games, whose
 * name plate stays up, round after round, just where a note would go. A star
 * found mid-race or flown past on Skye's back is cheered there and then; its
 * note comes up once Milo is set down, and after any card waiting for him or
 * on its way.
 */
export function notesWait(state: Pick<GameState, "phase" | "panel" | "activity" | "celebrations" | "chapter"> & Partial<Pick<GameState, "minigame">>): boolean {
  return state.phase !== "playing" || state.panel !== null || state.activity !== null || celebrationUp(state) || isCardComing(state);
}

/** What Milo still sits in when he leaves a game: what it was driven in, unless his friend has him back on his feet. */
const stillIn = (game: ActivityGame): Kart | null => (DROP_OFF[game.id] ? null : activityKart(game));

/** What Milo sits in as a driving game leaves him, just where it is: the engine on its rails, Domino, or the kart. */
function drivenOn(game: ActivityGame, kart: Kart): DriveState {
  const engine = activityEngine(game);
  // Domino keeps what is on her mind, so that a leap she is in the middle of is finished.
  const pony = activityPony(game);
  if (pony) return { ...drivenKart(kart, runtime.time), pony: pony.mind };
  return engine ? drivenEngine(engine, ENGINE_LINE, runtime.time) : drivenKart(kart, runtime.time);
}

/**
 * What there is to drive in a world as it is to be seen: the kart, digger,
 * engine or boat a game is being played in or, between the games, Milo's own.
 * None while a game is played standing up, at the crane or on the quay: one
 * left near there would hide what the game is played with, so it is out of
 * sight until the game is over, and then just where it was left.
 */
export function kartNow(state: Pick<GameState, "activity" | "drive">): Kart | null {
  return state.activity ? activityKart(state.activity.game) : (state.drive?.kart ?? null);
}

/** Milo is sitting in what he drives: in a game that is played in it, or driving about between the games. */
export function atTheWheel(state: Pick<GameState, "activity" | "drive">): boolean {
  if (state.activity) return activityKart(state.activity.game) !== null;
  return state.drive !== null && state.drive.mode !== "parked";
}

/**
 * Shimmer as she is to be seen in the garden: the one Pond Laps is being flown
 * on or, between the games, the one about the garden. None while a game is
 * played standing up: left by Anton's patch she would hide some of the seeds
 * to be counted, so like a parked digger (see `kartNow`) she is out of sight
 * until the game is over.
 */
export function shimmerNow(state: Pick<GameState, "activity" | "shimmer">): ShimmerState | null {
  return state.activity ? activityShimmer(state.activity.game) : state.shimmer;
}

/** Milo is on Shimmer's back: in Pond Laps, or flying about between the games. */
export function onWings(state: Pick<GameState, "activity" | "shimmer">): boolean {
  if (state.activity) return activityShimmer(state.activity.game) !== null;
  return state.shimmer !== null && (state.shimmer.mode === "flying" || state.shimmer.mode === "landing");
}

/** What pressing E, Enter or the action button does while Milo is out and about. */
export type PlayAction = "talk" | "job" | "music" | "cable" | "balloon" | "kart-in" | "kart-out" | "wings-in" | "wings-out" | "bubble-in" | "bubble-down" | "ride-in" | "ride-out";

/**
 * What the action does now, so that the button on screen always shows what E
 * would do: a friend comes first, then a helping job, the music box, the cable
 * car, the fair's rides, the balloon and, last, Milo's kart, to hop into when he is beside it and
 * out of from the seat. Whoever sits in one can get out beside a friend as well, once that friend
 * has said everything. A tune is copied by hopping from one note to the next on
 * foot, and a ride is got into on foot, so from the seat the music box and the
 * cable car are passed over and the button lets him out instead. Once he has
 * asked to get out of a moving kart it stays the way out until the kart has
 * pulled up and set him down. On a ride at the fair it is the way off, all the
 * way. Null when there is nothing to do, and whenever the button has other
 * work: in a game, or with a card up.
 */
export function actionNow(
  state: Pick<
    GameState,
    "phase" | "dialog" | "minigame" | "activity" | "ride" | "celebrations" | "panel" | "flight" | "chapter" | "nearbyNpc" | "heardOut" | "nearbyJob" | "nearMusic" | "nearCable" | "nearBalloon" | "drive" | "nearKart" | "shimmer" | "nearShimmer" | "bubble" | "nearBubble" | "fairRide" | "nearFairRide"
  >,
): PlayAction | null {
  // Up in the bubble there is only one thing to ask for: to come down sooner, while there is a hoop on the way.
  if (state.bubble && !isInputBlocked({ ...state, bubble: null })) return earlyStop(state.bubble) ? "bubble-down" : null;
  if (state.fairRide) return state.phase === "playing" && state.panel === null && !celebrationUp(state) ? "ride-out" : null;
  if (isInputBlocked(state) || state.activity !== null) return null;
  // While the photograph is being taken he only has to run to his place in it.
  if (state.chapter?.stage === "party" && state.chapter.party.stage !== "party") return null;
  // Nobody is talked to in flying past: the way out is what the button is for up there.
  const flying = atTheWheel(state) && state.drive?.kart.airborne === true;
  const seated = atTheWheel(state) || onWings(state);
  if (state.nearbyNpc && !flying && !(seated && state.heardOut)) return "talk";
  if (state.nearbyJob) return "job";
  if (state.nearMusic && !atTheWheel(state) && !onWings(state)) return "music";
  if (state.nearCable && !atTheWheel(state)) return "cable";
  if (state.nearBubble && !atTheWheel(state)) return "bubble-in";
  if (state.nearFairRide) return "ride-in";
  if (state.nearBalloon) return "balloon";
  if (onWings(state)) return "wings-out";
  if (state.nearShimmer) return "wings-in";
  if (state.drive?.mode === "parked") return state.nearKart ? "kart-in" : null;
  return state.drive ? "kart-out" : null;
}

/** Over the sea he sits in his plane; at the party he is held still only while the photograph is taken, and in the field while it is looked at from high above. */
function isHeld(chapter: Chapter | null): boolean {
  if (chapter === null) return false;
  switch (chapter.stage) {
    case "sea":
      return true;
    case "party":
      return !isFree(chapter.party);
    case "field":
      return !isFieldFree(chapter.field);
  }
}

/** True while nothing of the world is seen to move: it is paused, or the storybook covers it. Then nothing of it need be drawn, which saves the battery. */
export const isWorldResting = ({ phase, panel }: Pick<GameState, "phase" | "panel">): boolean => phase === "paused" || panel === "storybook";

type AtHand = Pick<GameState, "phase" | "dialog" | "minigame" | "activity" | "ride" | "bubble" | "fairRide" | "celebrations" | "panel" | "flight" | "chapter">;

/** True whenever Milo should not respond to movement input. */
export function isInputBlocked(state: AtHand): boolean {
  return hasOtherThings(state) || celebrationUp(state);
}

/**
 * True while something else has Milo's attention: a talk, a game, a ride, a
 * page or a pause. Whatever he was on his way to is forgotten then. A reward
 * card is none of these: it only holds him up, and he goes on after it.
 */
export function hasOtherThings(state: Omit<AtHand, "celebrations">): boolean {
  return (
    state.phase !== "playing" ||
    state.flight !== null ||
    isHeld(state.chapter) ||
    state.ride !== null ||
    state.bubble !== null ||
    state.fairRide !== null ||
    state.dialog !== null ||
    state.minigame !== null ||
    // Among the lambs Milo walks about himself; sledding, flying and climbing, the game moves him.
    (state.activity !== null && (state.activity.id !== "herding" || state.activity.status !== "playing")) ||
    state.panel !== null
  );
}
