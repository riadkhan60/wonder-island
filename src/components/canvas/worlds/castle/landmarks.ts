/**
 * Everything of Storybook Castle that is built once and stands still, put in
 * its place on the map and joined into one piece for each part of the park:
 * the gate, the hall, the library, the den, and so on. Small enough that what
 * is behind the camera need not be drawn, and what is far from Milo not drawn
 * a second time for its shadow; few enough that a phone does not mind. The
 * models are in `castleModels.ts` and `parkModels.ts`; what stops Milo at
 * them is in `solids.ts`.
 */
import type { FenceRun } from "@/game/world/types";
import {
  ARCHES,
  ARMOUR,
  AVENUE,
  BANNER_TOWER,
  BUBBLE_POOL,
  BUBBLE_STOPS,
  type BubbleStop,
  COURSE_HURDLES,
  DEN,
  DRAGONET_BEDS,
  DRAGONET_NEST,
  HOME,
  type LandmarkSpec,
  MAZE_HEDGE,
  MAZE_HEDGES,
  MEADOW_FENCES,
  MEADOW_THINGS,
  ORDER_POLES,
  STABLES,
  STAR_HURDLES,
  TOWERS,
  WALLS,
  WELL,
} from "@/game/world/castle/layout";
import { bubbleTo } from "@/game/logic/bubbleRide";
import { CASTLE, GATE_TOWERS, HALL_SITE, KITCHEN_GARDEN, LIBRARY_SITE, MAZE_SITE } from "@/game/world/castle/sites";
import { terrainHeight } from "@/game/world/castle/terrain";
import { at } from "../../lib/geometry";
import { FLAGS, SIZES, buildArmour, buildBannerTower, buildGatehouse, buildHall, buildKitchenGarden, buildLibrary, buildPennant, buildTower, buildWall, buildWell } from "./castleModels";
import { type Geo, whole } from "./masonry";
import { CLOTH } from "./palette";
import { buildArch, buildBarrel, buildDen, buildFlagPole, buildGardenArch, buildHay, buildHedge, buildHome, buildHoop, buildHurdle, buildNest, buildPool, buildShed, buildStables, buildTopiary, signPost } from "./parkModels";

/** A model put where the map has it, turned the way it looks there. */
const placed = (g: Geo, x: number, z: number, yaw = 0, y = terrainHeight(x, z)): Geo => at(g, { p: [x, y, z], r: [0, yaw, 0] });
const standing = (g: Geo, spot: LandmarkSpec): Geo => placed(g, spot.x, spot.z, spot.yaw, spot.y);

/** Which way a run of wall or hedge lies: turned so far, a model along x goes from its one end to the other. */
export const runYaw = (run: FenceRun) => Math.atan2(run.az - run.bz, run.bx - run.ax);
export const runLength = (run: FenceRun) => Math.hypot(run.bx - run.ax, run.bz - run.az);

/** The stretches of low wall that are drawn: all but the one behind the great hall, whose own back wall stands there and is higher. */
export function drawnWalls(): FenceRun[] {
  const [west, east] = [HALL_SITE.x - HALL_SITE.halfX, HALL_SITE.x + HALL_SITE.halfX];
  return WALLS.flatMap((wall) => {
    const behind = wall.az === CASTLE.north && wall.bz === CASTLE.north && Math.min(wall.ax, wall.bx) < west && Math.max(wall.ax, wall.bx) > east;
    if (!behind) return [wall];
    return [
      { ...wall, bx: west },
      { ...wall, ax: east },
    ];
  });
}

/** The way a hoop looks: towards the place its bubble flies to. */
export function hoopYaw(stop: BubbleStop): number {
  const to = bubbleTo(stop.id);
  const other = BUBBLE_STOPS.find((s) => s.id === to)!;
  return Math.atan2(other.x - stop.x, other.z - stop.z);
}

/** The places the landmarks are drawn by, each with its middle: whatever stands nearest to it is part of it. */
const PLACES = {
  gate: { x: 0, z: 13 },
  hall: { x: -14, z: -18 },
  library: { x: 17, z: -10 },
  den: { x: -62, z: -4 },
  meadow: { x: -25, z: 43 },
  home: { x: -2, z: 60 },
  stables: { x: 33, z: 48 },
  maze: { x: 66, z: -16 },
  north: { x: -30, z: -56 },
} as const;
type Place = keyof typeof PLACES;

/** One thing that stands in the park, and where: built only when its place is. */
interface Standing {
  x: number;
  z: number;
  build: () => Geo;
}

/** Everything that stands once, in the order of the map: the castle on its island in the moat, the west of the park, the south and east of it, and the arches of the course. */
function allThatStands(): Standing[] {
  const all: Standing[] = [];
  /** A model put where the map has it, turned the way it looks there. */
  const put = (x: number, z: number, yaw: number, build: () => Geo) => all.push({ x, z, build: () => placed(build(), x, z, yaw) });
  const spot = (at: LandmarkSpec, build: () => Geo) => all.push({ x: at.x, z: at.z, build: () => standing(build(), at) });
  /** A run of something built along x, laid from one end of it to the other. */
  const along = (run: FenceRun, build: () => Geo) => put((run.ax + run.bx) / 2, (run.az + run.bz) / 2, runYaw(run), build);

  // The castle. Percy's tower looks in over the courtyard.
  drawnWalls().forEach((run, i) => along(run, () => buildWall(runLength(run), 300 + i)));
  TOWERS.forEach((tower, i) => put(tower.x, tower.z, [0.6, 2.4, -2.4][i], () => buildTower(i)));
  put(BANNER_TOWER.x, BANNER_TOWER.z, Math.PI / 2, buildBannerTower);
  put(0, GATE_TOWERS[0].z, 0, buildGatehouse);
  put(HALL_SITE.x, HALL_SITE.z, 0, buildHall);
  put(LIBRARY_SITE.x, LIBRARY_SITE.z, 0, buildLibrary);
  spot(WELL, buildWell);
  for (const suit of ARMOUR) spot(suit, buildArmour);
  put(KITCHEN_GARDEN.x, KITCHEN_GARDEN.z, 0, buildKitchenGarden);
  // Pennants along the top of the south wall and the two beside it.
  const { south, west, east, high } = CASTLE;
  [[-10.6, south], [-16.4, south], [10.4, south], [16.4, south], [west, 7.6], [west, -14.8], [west, -21.6], [east, 6.6], [east, -4]].forEach(([x, z], i) => {
    all.push({ x, z, build: () => placed(buildPennant(FLAGS[i % 3]), x, z, 0.4 + i, terrainHeight(x, z) + high - 0.42) });
  });

  // Esme's den with its pool, its basket and its sign, and the riding meadow.
  const { shed, barrel, hay, archNorth, archSouth } = MEADOW_THINGS;
  spot(DEN, buildDen);
  put(DEN.x + 5.4, DEN.z - 2.3, Math.PI / 2, () => whole(signPost("den", 0.62, CLOTH.gold)));
  spot(BUBBLE_POOL, buildPool);
  put(DRAGONET_NEST.x, DRAGONET_NEST.z, 0, () => buildNest(DRAGONET_BEDS));
  spot(shed, buildShed);
  spot(barrel, buildBarrel);
  put(hay.x, hay.z, 0.5, buildHay);
  put(archNorth.x, (archNorth.z + archSouth.z) / 2, Math.PI / 2, () => buildGardenArch((archSouth.z - archNorth.z) / 2));
  for (const pole of ORDER_POLES) put(pole.x, pole.z, 0, buildFlagPole);
  for (const h of [...MEADOW_FENCES, ...STAR_HURDLES]) put(h.x, h.z, h.yaw, () => buildHurdle(h));

  // Milo's house, the bushes along the drive, the stables and the maze.
  const { thick, high: hedge } = MAZE_HEDGE;
  put(HOME.x, HOME.z, HOME.yaw, buildHome);
  AVENUE.forEach((bush, i) => put(bush.x, bush.z, 0, () => buildTopiary(Math.floor(i / 2))));
  spot(STABLES, buildStables);
  MAZE_HEDGES.forEach((run, i) => along(run, () => buildHedge(runLength(run) + thick, thick, hedge, 500 + i)));
  put(MAZE_SITE.x - MAZE_SITE.half - 1.4, MAZE_SITE.z + 2.7, -Math.PI / 2, () => whole(signPost("maze", 0.7)));

  // The hoops of the bubble and the arches over the course.
  for (const stop of BUBBLE_STOPS) put(stop.x, stop.z, hoopYaw(stop), buildHoop);
  for (const arch of ARCHES) put(arch.x, arch.z, arch.yaw, () => buildArch(arch));
  return all;
}

/** The place something belongs to: the one whose middle is nearest. */
function placeOf({ x, z }: { x: number; z: number }): Place {
  const far = (name: Place) => Math.hypot(PLACES[name].x - x, PLACES[name].z - z);
  return (Object.keys(PLACES) as Place[]).reduce((best, name) => (far(name) < far(best) ? name : best));
}

const buildPlace = (name: Place) => (): Geo => whole(allThatStands().flatMap((thing) => (placeOf(thing) === name ? [thing.build()] : [])));

/** The landmarks in the pieces they are drawn in. */
export const LANDMARK_PIECES = Object.fromEntries((Object.keys(PLACES) as Place[]).map((name) => [name, buildPlace(name)])) as Record<Place, () => Geo>;

/** All of them in one. */
export const buildLandmarks = (): Geo => whole(Object.values(LANDMARK_PIECES).map((build) => build()));

/** The races the jumps of the course come out in, counted from 0. Each group is drawn on its own, as the first two races do not have them all. */
export const HURDLE_GROUPS = [0, 1, 2] as const;
export const buildCourseHurdles = (from: number): Geo => whole(COURSE_HURDLES.filter((h) => h.from === from && h.kind !== "brook").map((h) => placed(buildHurdle(h), h.x, h.z, h.yaw)));

/** How many of those groups are out on the course: in a race those of its round, and the rest of the time all of them. */
export const hurdlesOut = (game: { id: string; state: { round: number } } | null | undefined): number => (game?.id === "galloping" ? Math.min(HURDLE_GROUPS.length, game.state.round) : HURDLE_GROUPS.length);

export { SIZES };
