/**
 * Gets the shapes of the last chapter ready: nineteen little islands and
 * everybody of every one of them, in all more than a phone could make at once.
 * So they are made one after another, a few milliseconds at a time, and always
 * next whatever will be seen soonest from where she is and whichever way she
 * flies. They are kept for as long as the chapter goes on, so that everybody
 * who flew in on their clouds is there at the party as well, and in the field.
 */
import type { Chapter } from "@/game/chapter/chapter";
import { GUEST_WORLDS, isGuestWorld } from "@/game/chapter/cast";
import { COMING } from "@/game/chapter/party";
import type { SeaState } from "@/game/chapter/rescue";
import { HOME_ISLET, isletOf, wayTo } from "@/game/chapter/sea";
import { angleDelta } from "@/game/core/math";
import { PLANE } from "@/game/logic/plane";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import { workFor } from "../lib/background";
import { propMaterial } from "../lib/materials";
import { CrowdMeshes } from "./crowdMeshes";
import { familySteps } from "./families";
import { IsletMeshes } from "./isletMeshes";
import { isletSteps } from "./islets";

/** Something that is made in one piece of work: an island, or everybody who comes from one. */
export interface Piece {
  kind: "islet" | "family";
  world: WorldId;
}
export const nameOf = ({ kind, world }: Piece): string => `${kind} ${world}`;

const WORLDS: readonly WorldId[] = [HOME_ISLET.world, ...GUEST_WORLDS];
const AT_SEA: readonly Piece[] = [...WORLDS.map((world): Piece => ({ kind: "islet", world })), ...GUEST_WORLDS.map((world): Piece => ({ kind: "family", world }))];
/** In the order in which they come. Those who live there are about from the beginning, so that nobody but the very first comes before them. */
const AT_THE_PARTY: readonly Piece[] = [COMING[0], HOME_ISLET.world, ...COMING.slice(1)].map((world): Piece => ({ kind: "family", world }));
/** To the field they come running as Milo met them, island after island. */
const IN_THE_FIELD: readonly Piece[] = WORLD_IDS.map((world): Piece => ({ kind: "family", world }));
/** Wherever they come one after another. */
const COMERS = { party: AT_THE_PARTY, field: IN_THE_FIELD } as const;

/** What lies this far to either side of the way she flies, in radians, is in the picture. */
const BEFORE_HER = 1.05;
/** An island in the picture is wanted before one that she would have to turn round for: as if she were there in such a part of the time. */
const SEEN = { before: 0.5, behind: 1.2 } as const;
/** Everybody she flies to is wanted a little after their island, and those of any other island long after it, in seconds; whoever flies behind her may be in the picture at any time. */
const FAMILY = { next: 3, other: 18, aboard: 5 } as const;
/** Whatever is wanted sooner than this has to be there for the picture to begin. */
const AT_FIRST = 9;

/** In how many seconds a piece is wanted, more or less. */
function wantedIn({ kind, world }: Piece, { plane, islands, target }: SeaState): number {
  const islet = isletOf(world);
  const way = wayTo(plane, islet);
  const there = Math.max(0, way.far - islet.radius) / PLANE.cruise;
  if (kind === "islet") return there * (Math.abs(angleDelta(plane.yaw, way.yaw)) < BEFORE_HER ? SEEN.before : SEEN.behind);
  if (!isGuestWorld(world)) return Infinity;
  const { stage } = islands[world];
  if (stage === "asleep") return there + (world === target ? FAMILY.next : FAMILY.other);
  return stage === "following" ? FAMILY.aboard : 0;
}

function next(chapter: Chapter, done: ReadonlySet<string>): { piece: Piece; soon: number } | null {
  if (chapter.stage !== "sea") {
    const comers = COMERS[chapter.stage];
    const left = comers.findIndex((piece) => !done.has(nameOf(piece)));
    // The first of them come while the picture begins; the others may be a while.
    return left < 0 ? null : { piece: comers[left], soon: left === 0 ? 0 : Infinity };
  }
  let best: { piece: Piece; soon: number } | null = null;
  for (const piece of AT_SEA) {
    if (done.has(nameOf(piece))) continue;
    const soon = wantedIn(piece, chapter.sea);
    if (best === null || soon < best.soon) best = { piece, soon };
  }
  return best;
}

/** What should be made next, of all that is not `done`; nothing where all of it is. */
export const nextPiece = (chapter: Chapter, done: ReadonlySet<string>): Piece | null => next(chapter, done)?.piece ?? null;

/** Whether there is enough of it for the picture to begin. */
export const isEnough = (chapter: Chapter, done: ReadonlySet<string>): boolean => (next(chapter, done)?.soon ?? Infinity) >= AT_FIRST;

/** Makes a piece, a step at a time, and gives a way to hand it over at the end. */
type Maker = (piece: Piece, simpler: boolean, stock: ChapterStock) => Iterator<void, (now: number) => void, void>;

function* make({ kind, world }: Piece, simpler: boolean, stock: ChapterStock): Generator<void, (now: number) => void, void> {
  if (kind === "family") {
    // At the party whoever stands between the camera and Milo melts away, as everything does.
    const family = yield* familySteps(world, simpler, propMaterial);
    return (now) => stock.crowd.add(family, now);
  }
  const levels = yield* isletSteps(isletOf(world), simpler);
  return (now) => stock.islets.add(world, levels, now);
}

export class ChapterStock {
  readonly crowd = new CrowdMeshes();
  readonly islets = new IsletMeshes();
  /** What is being made just now. */
  making: Piece | null = null;
  private steps: Iterator<void, (now: number) => void, void> | null = null;
  private readonly done = new Set<string>();

  constructor(private readonly maker: Maker = make) {}

  /** Whether a piece is ready, or never will be. */
  has(piece: Piece): boolean {
    return this.done.has(nameOf(piece));
  }

  /** Whether there is enough of it for the picture to begin. */
  isEnoughFor(chapter: Chapter): boolean {
    return isEnough(chapter, this.done);
  }

  /** Takes a turn of `budget` milliseconds at what is wanted next. True once there is nothing more to do for as long as the chapter goes on where it is. Wait for `simplifierReady` before the first. */
  turn(chapter: Chapter, simpler: boolean, budget: number, now: number, clock: () => number = () => performance.now()): boolean {
    const until = clock() + budget;
    for (;;) {
      this.making ??= nextPiece(chapter, this.done);
      if (!this.making) return true;
      try {
        this.steps ??= this.maker(this.making, simpler, this);
        let hand: ((now: number) => void) | null = null;
        const steps = this.steps;
        const work: Iterator<void, void, void> = {
          next: () => {
            const step = steps.next();
            if (step.done) hand = step.value;
            return step.done ? { done: true, value: undefined } : { done: false, value: undefined };
          },
        };
        if (!workFor(work, until - clock(), clock)) return false;
        (hand as ((now: number) => void) | null)?.(now);
      } catch (error) {
        // The others go on without it.
        console.error(`Not ready to draw in the last chapter: ${nameOf(this.making)}.`, error);
      }
      this.done.add(nameOf(this.making));
      this.making = this.steps = null;
      if (clock() >= until) return false;
    }
  }

  dispose(): void {
    this.crowd.dispose();
    this.islets.dispose();
    this.done.clear();
    this.making = this.steps = null;
  }
}
