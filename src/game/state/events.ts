/**
 * A tiny typed event bus. Game logic announces what happened here; sound,
 * voice and particle effects listen. Logic never calls presentation code.
 */
import type { Chapter } from "@/game/chapter/chapter";
import type { FieldEvent } from "@/game/chapter/field";
import type { PartyEvent } from "@/game/chapter/party";
import type { SeaEvent } from "@/game/chapter/rescue";
import type { ActivityEvent } from "@/game/logic/activities";
import type { RideMoment } from "@/game/logic/balloonRide";
import type { CableStop } from "@/game/logic/cableRide";
import type { BubbleStopId } from "@/game/logic/bubbleRide";
import type { KartEvent } from "@/game/logic/kart";
import type { HoverEvent } from "@/game/logic/hover";
import type { PlaneEvent } from "@/game/logic/plane";
import type { PonyEvent } from "@/game/logic/pony";
import type { EngineEvent } from "@/game/logic/railEngine";
import type { FairRideId, FairRidePart } from "@/game/logic/fairRides";
import type { TouchedKind } from "@/game/logic/touched";
import type { ShimmerEvent } from "@/game/logic/dragonflyFlight";
import type { ToyKind } from "@/game/world/toys";
import type { ActionGameId, JobKind, LittleKind, NpcId, Point2, PuzzleId, Surface, TreasureKind, WorldId } from "@/game/world/types";

export interface GameEventMap {
  /** `count` of `total` stars found in the star's own world. */
  "star-collected": { id: string; count: number; total: number };
  /** A duckling or a chick starts following Milo. */
  "little-one-found": { id: string; name: string; kind: LittleKind; count: number; total: number };
  /** `count` of `total` hidden treasures found in the treasure's own world. */
  "treasure-collected": { id: string; kind: TreasureKind; count: number; total: number };
  /** Milo has come up to a place where the world's job is waiting. */
  "job-near": { id: string; kind: JobKind };
  /** The job is done at one more place: `count` of `total` in the world it belongs to. */
  "job-done": { id: string; kind: JobKind; count: number; total: number };
  /** Milo has stepped on a singing stone. `note` counts up the scale from 0. */
  chime: { id: string; note: number };
  /** Milo has come up to the music box, with no tune going; `done` once all its tunes are copied. */
  "music-near": { world: WorldId; done: boolean };
  /** The music box starts a tune of `length` notes, or plays it `again` from the beginning. */
  "tune-start": { round: number; length: number; again: boolean };
  /** The music box plays one note of its tune, on the stone `id`. */
  "tune-note": { id: string; note: number; index: number };
  /** The tune has been played: Milo's turn to copy it. */
  "tune-turn": { length: number; world: WorldId };
  /** Milo hopped on the right stone: note `index` of `length`. */
  "tune-right": { note: number; index: number; length: number };
  /** Milo hopped on another stone: the box plays the same tune again. */
  "tune-wrong": { note: number };
  /** A whole tune copied: `count` of `total` tunes in this world, or one more just for fun. */
  "tune-copied": { round: number; count: number; total: number; forFun: boolean };
  /** The music box has played its last tune for now. */
  "tune-end": Record<string, never>;
  /** Milo wandered off, and the tune stopped. */
  "tune-stop": Record<string, never>;
  "rescue-complete": { world: WorldId };
  /** The last chapter: Milo has come out over the wide sea, to the party, or to Friendship Field; `again` if he has been there with everything done before. */
  chapter: { stage: Chapter["stage"]; again: boolean };
  /** Something happened over the sea: a snore popped, a cloud woke up, a friend hopped aboard. */
  "sea-event": SeaEvent;
  /** Something happened at the party: a family landed, somebody said their name, the camera clicked. */
  "party-event": PartyEvent;
  /** Something happened in Friendship Field: a family came running, everybody answered a call, a flower picture opened. */
  "field-event": FieldEvent;
  /** On the last card somebody's name is pressed: who they are, and what is read of them. */
  "name-read": { who: string; line: string };
  /** The balloon has landed in another world. */
  travel: { world: WorldId };
  "dialog-line": { speaker: NpcId; text: string };
  "dialog-closed": Record<string, never>;
  "minigame-started": { id: PuzzleId; round: number; instruction: string };
  /** A piece was picked up. `line` names it, in the games where hearing its name is part of the game. */
  "minigame-select": { itemId: string; line: string | null };
  "minigame-result": {
    id: PuzzleId;
    result: "correct" | "wrong";
    itemId: string;
    targetId: string;
    line: string;
  };
  /** The task of a game on a mat is to be heard again: because the child asked for it, or because they have only looked for a while. */
  "minigame-again": { id: PuzzleId; line: string; asked: boolean };
  /** A place, or the mat itself, was touched where nothing could be put down; `line` says what comes first, once a round. */
  "minigame-touch": { what: "place" | "mat"; line: string | null };
  /** The small party at the end of a round on a mat is over. */
  "minigame-party-over": Record<string, never>;
  /** Milo has left the mat. */
  "minigame-left": Record<string, never>;
  "minigame-round-complete": { id: PuzzleId; round: number; finished: boolean };
  /** One that is still hiding calls softly, so loud from where Milo is. */
  "little-one-calls": { kind: LittleKind; volume: number };
  /** A friend whose game was just finished tells of one thing to do next, and looks to where it is. */
  "next-thing": { npc: NpcId; line: string; at: Point2 };
  /** Something happened in one of Breezy Peaks' games out in the world: a call, a whoosh, a lamb trotting in. */
  "activity-event": ActivityEvent;
  /** A mountain game's round is over without being done: it is played again, with nothing lost. */
  "activity-again": { id: ActionGameId; round: number };
  /** Milo has left a mountain game. */
  "activity-ended": { id: ActionGameId };
  /** Milo has hopped into his kart, between the canyon's games. */
  "kart-in": Record<string, never>;
  /** Milo has hopped out of his kart, and stands beside it. */
  "kart-out": Record<string, never>;
  /** Something happened to the kart as Milo drove it about: a soft bump, a splash, a hop off a ramp. */
  "kart-event": KartEvent;
  /** The digger's arm as Milo drives it about: the bucket goes in, starts to tip and pours, at this place; or there is no room for it to come down. */
  "free-dig": { does: "scoop" | "tip" | "pour" | "tight"; x: number; z: number };
  /** Something happened to the steam engine as Milo drove it about: a whistle, a wobble, the turntable turning. */
  "engine-event": EngineEvent;
  /** Something happened to the hover racer in Cogwheel City as Milo drove it about: a hop, a boost, a splash, a soft bump. */
  "hover-event": HoverEvent;
  /** Something happened to Domino as Milo rode her about: another gait, a leap, a landing, a soft stop. */
  "pony-event": PonyEvent;
  /** Something happened to Buttercup the plane as Milo flew her about, or as she flew home by herself: a take-off, a landing, a loop, a waggle of her wings, a soft bump, the wind at the edge of the sky. */
  "plane-event": PlaneEvent;
  /** Milo has jumped out of her in the air, with his parachute open over him. */
  "plane-jump": Record<string, never>;
  /** Milo's parachute has opened by itself: he has stepped off a cloud, or the big fan's wind has lifted him, which it says. */
  "chute-open": { lifted: boolean };
  /** A plane that was called down at High and Low touches the runway. */
  "plane-down": Record<string, never>;
  /** Milo has hopped onto Shimmer in Dewdrop Garden, or off her again; and what happens as she flies: a brush, the edge of the sky, setting out by herself. */
  "wings-in": Record<string, never>;
  "wings-out": Record<string, never>;
  "wings-event": ShimmerEvent;
  /** Milo's ride at Lantern Fair begins its next part, is over, or he has got off before its end. */
  "fair-ride": { id: FairRideId; part: FairRidePart | "over" | "off" };
  /** Milo hops into the balloon's basket or out of it, comes down in it or on the ground, or is lifted off with it. */
  "balloon-ride": { moment: Exclude<RideMoment, "over"> };
  /** Milo has got into the cable car, which is taking him up or down the mountain. */
  "cable-boarded": { from: CableStop; to: CableStop };
  /** The cable car has stopped at a station, and Milo steps out. */
  "cable-arrived": { at: CableStop };
  /** Milo has got into Esme's bubble; has asked to come down sooner; and has been set down at a hoop. */
  "bubble-in": { from: BubbleStopId; to: BubbleStopId };
  "bubble-down": { to: BubbleStopId };
  "bubble-out": { at: BubbleStopId };
  celebration: { kind: "badge" | "level-up" | "world-open" | "world-complete" | "chapter-open"; title: string; subtitle: string; /** The names of the stickers it brings besides. */ stickers?: readonly string[] };
  /** Physical things Milo does, reported by the character controller. */
  jump: Record<string, never>;
  /** Milo kicked upwards in the middle of the water. */
  paddle: Record<string, never>;
  /** He comes down, in shallow water or a pool if it says so. */
  land: { speed: number; wet?: "water" | "mud" };
  step: { surface: Surface; running: boolean };
  /** He is sent up by something springy: which. */
  bounce: { on: string };
  rescued: Record<string, never>;
  /** Milo has bumped into something that answers: what it is made of, and which of several alike. */
  bump: { kind: ToyKind; note: number };
  /** Milo has run into a bush, or among leaves as big as he is. */
  rustle: Record<string, never>;
  /** Milo has swum through one of the reef's hoops, counted from 0; `all` if it was the last of all of them in one go. */
  hoop: { index: number; all: boolean };
  /** A UI button was pressed. */
  "ui-tap": Record<string, never>;
  /** Another page of the storybook, or its list of everybody, is opened. */
  "story-turn": Record<string, never>;
  /** The picture of `who` in the storybook has been tapped. */
  "story-hello": { who: string };
  /** The 3D view was tapped, in one place: from -1 to 1 across it and up it. */
  "view-tap": { x: number; y: number };
  /** Somebody or something in the picture has been touched, and answers: Milo himself, a friend, a star, a little one or the balloon. Of Milo the `id` says what he does: "wave" or "giggle". */
  touched: { kind: TouchedKind; id: string };
  /** A friend who still wants something calls to Milo as he comes nearer. */
  "friend-calls": { id: NpcId };
  /** Milo has bumped into a friend, who finds it funny. */
  "friend-bumped": { id: NpcId };
  /** The nearest star that is still there shows itself, some moments after another one has been caught. */
  "star-calls": { id: string };
  /** Milo is held back where the water is too deep for him. */
  deep: Record<string, never>;
  /** A word of help while Milo is on foot, to be read aloud and shown for as long. */
  tip: { line: string };
  /** Say something aloud (if voice is on). */
  say: { text: string };
  /** What a friend asked for is said once more to a child who has gone quiet: only when nobody else is talking. */
  "ask-again": { text: string };
}

type Handler<T> = (payload: T) => void;

export interface Emitter<Events> {
  on<K extends keyof Events>(type: K, handler: Handler<Events[K]>): () => void;
  emit<K extends keyof Events>(type: K, payload: Events[K]): void;
  /** Removes every listener. */
  clear(): void;
}

export function createEmitter<Events>(): Emitter<Events> {
  const handlers = new Map<keyof Events, Set<Handler<never>>>();
  return {
    on(type, handler) {
      let set = handlers.get(type);
      if (!set) {
        set = new Set();
        handlers.set(type, set);
      }
      set.add(handler as Handler<never>);
      return () => {
        set.delete(handler as Handler<never>);
      };
    },
    emit(type, payload) {
      const set = handlers.get(type);
      if (!set) return;
      for (const handler of [...set]) (handler as Handler<typeof payload>)(payload);
    },
    clear() {
      handlers.clear();
    },
  };
}

export const gameEvents = createEmitter<GameEventMap>();
