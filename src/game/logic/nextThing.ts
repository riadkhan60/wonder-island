/**
 * The one thing that a child can do next on an island, in one short sentence:
 * said at the start of a visit, and by a friend whose game is finished, who
 * looks to where it is.
 */
import type { LittleKind, Point2, TreasureKind, WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { MINIGAMES } from "./minigames";
import { capitalised, jobsWaiting, numberWord, welcomeLine } from "./narration";
import { allFound, goals, hasStarted, isPuzzleComplete, puzzleRounds, type GoalId, type Progress, type PuzzleId } from "./progression";

export interface NextThing {
  goal: GoalId;
  line: string;
  /** Where it is, or where the nearest of them is. */
  at: Point2;
}

/** What the little ones are called, one of them and several. */
export const LITTLE_ONES: Record<LittleKind, readonly [string, string]> = {
  duckling: ["duckling", "ducklings"],
  chick: ["chick", "chicks"],
  hatchling: ["baby turtle", "baby turtles"],
  hoglet: ["hoglet", "hoglets"],
  trike: ["baby dino", "baby dinos"],
  calf: ["calf", "calves"],
  pup: ["pup", "pups"],
  mouseling: ["baby mouse", "baby mice"],
  seafoal: ["baby seahorse", "baby seahorses"],
  cub: ["cub", "cubs"],
  kit: ["kit", "kits"],
  beaverkit: ["beaver kit", "beaver kits"],
  fawn: ["fawn", "fawns"],
  puffling: ["puffling", "pufflings"],
  buglet: ["buglet", "buglets"],
  joey: ["joey", "joeys"],
  dragonet: ["dragonet", "dragonets"],
  batling: ["batling", "batlings"],
  glider: ["glider", "gliders"],
};

const TREASURES: Record<TreasureKind, readonly [string, string]> = { gem: ["gem", "gems"] };

/** What a friend is called: Dottie, not Dottie the Duck. */
const firstName = ({ name }: { name: string }) => name.split(" ")[0];

const hiding = (left: number, [one, many]: readonly [string, string]) =>
  left === 1 ? `One ${one} is still hiding.` : `${capitalised(numberWord(left))} ${many} are still hiding.`;

/** What to do for one of the open goals, and where, for somebody who stands at `from`. */
function describe(goal: GoalId, progress: Progress, world: WorldId, from: Point2): NextThing {
  const def = getWorld(world);
  const page = progress[world];
  const far = ({ x, z }: Point2) => Math.hypot(x - from.x, z - from.z);
  const nearest = (places: readonly (Point2 & { id: string })[], been: readonly string[]): Point2 =>
    places.filter(({ id }) => !been.includes(id)).reduce<Point2 | null>((best, place) => (best && far(best) <= far(place) ? best : place), null) ?? from;
  if (goal === "stars") return { goal, line: hiding(def.stars.length - page.stars.length, ["star", "stars"]), at: nearest(def.stars, page.stars) };
  if (goal === "rescue") {
    const { littleOnes, kind, host } = def.mission;
    const grownUp = def.npc(host);
    if (page.mission !== "active") return { goal, line: `${firstName(grownUp)} needs your help.`, at: grownUp };
    if (allFound(progress, world)) return { goal, line: `Now bring them all home to ${firstName(grownUp)}.`, at: grownUp };
    return { goal, line: hiding(littleOnes.length - page.found.length, LITTLE_ONES[kind]), at: nearest(littleOnes, page.found) };
  }
  if (goal === "hunt") return { goal, line: hiding(def.hunt!.items.length - page.treasures.length, TREASURES[def.hunt!.kind]), at: nearest(def.hunt!.items, page.treasures) };
  if (goal === "job") return { goal, line: jobsWaiting(def.job.kind, def.job.spots.length - page.jobs.length), at: nearest(def.job.spots, page.jobs) };
  if (goal === "tunes") return { goal, line: page.tunes === 0 ? "The music box has a tune for you." : "The music box has another tune for you.", at: def.music };
  const friend = def.npc(MINIGAMES[goal].host);
  return { goal, line: puzzleRounds(progress, goal) > 0 ? `${firstName(friend)} has another round for you.` : `${firstName(friend)} wants to play with you.`, at: friend };
}

/** The first thing that is still open on an island: the little ones who are being looked for, and then whatever comes first in the sticker book. Null where everything is done. */
export function nextThing(progress: Progress, world: WorldId, from: Point2): NextThing | null {
  const open = goals(progress, world).filter(({ done }) => !done);
  const first = (progress[world].mission === "active" && open.find(({ id }) => id === "rescue")) || open[0];
  return first ? describe(first.id, progress, world, from) : null;
}

/** Said as a child begins to play: who has been on this island before hears one thing to do next. What a newcomer hears of the ways to move fits a finger, or a keyboard without `touch`. */
export function helloLine(progress: Progress, world: WorldId, touch = true): string {
  if (!hasStarted(progress, world)) return welcomeLine(world, progress, touch);
  const next = nextThing(progress, world, getWorld(world).spawn);
  return next ? `Hello again! ${next.line}` : "Hello again! What shall we play today?";
}

/** Whether a friend's game is under way: begun in this visit, or some of its rounds played before. */
export const isUnderWay = (progress: Progress, puzzle: PuzzleId, begun: boolean) => !isPuzzleComplete(progress, puzzle) && (begun || puzzleRounds(progress, puzzle) > 0);
