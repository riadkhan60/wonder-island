/**
 * Everything of Storybook Castle that is built once and stands still, put in
 * its place on the map and joined into a few big pieces: the castle on its
 * island, the west of the park, the east of it with the maze, and the arches
 * over the course. More pieces than one, so that what is behind the camera
 * need not be drawn; few enough that a phone does not mind. The models are in
 * `castleModels.ts` and `parkModels.ts`; what stops Milo at them is in
 * `solids.ts`.
 */
import type * as THREE from "three";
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
  STABLES,
  STAR_HURDLES,
  TOWERS,
  WALLS,
  WELL,
} from "@/game/world/castle/layout";
import { bubbleTo } from "@/game/logic/bubbleRide";
import { CASTLE, GATE_TOWERS, HALL_SITE, KITCHEN_GARDEN, LIBRARY_SITE, MAZE_SITE } from "@/game/world/castle/sites";
import { terrainHeight } from "@/game/world/castle/terrain";
import { at, merge } from "../../lib/geometry";
import { FLAGS, SIZES, buildArmour, buildBannerTower, buildGatehouse, buildHall, buildKitchenGarden, buildLibrary, buildPennant, buildTower, buildWall, buildWell } from "./castleModels";
import { type Geo, whole } from "./masonry";
import { CLOTH } from "./palette";
import { buildArch, buildBarrel, buildDen, buildGardenArch, buildHay, buildHedge, buildHome, buildHoop, buildHurdle, buildNest, buildPool, buildShed, buildStables, buildTopiary, signPost } from "./parkModels";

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

/** A run of something built along x, laid from one end of it to the other. */
const along = (run: FenceRun, g: Geo): Geo => placed(g, (run.ax + run.bx) / 2, (run.az + run.bz) / 2, runYaw(run));

/** The way a hoop looks: towards the place its bubble flies to. */
export function hoopYaw(stop: BubbleStop): number {
  const to = bubbleTo(stop.id);
  const other = BUBBLE_STOPS.find((s) => s.id === to)!;
  return Math.atan2(other.x - stop.x, other.z - stop.z);
}

/** The castle on its island in the moat. */
function buildCastle(): Geo[] {
  const parts: Geo[] = [
    ...drawnWalls().map((run, i) => along(run, buildWall(runLength(run), 300 + i))),
    ...TOWERS.map((tower, i) => placed(buildTower(i), tower.x, tower.z, [0.6, 2.4, -2.4][i])),
    // Percy's tower looks in over the courtyard.
    placed(buildBannerTower(), BANNER_TOWER.x, BANNER_TOWER.z, Math.PI / 2),
    placed(buildGatehouse(), 0, GATE_TOWERS[0].z),
    placed(buildHall(), HALL_SITE.x, HALL_SITE.z),
    placed(buildLibrary(), LIBRARY_SITE.x, LIBRARY_SITE.z),
    standing(buildWell(), WELL),
    ...ARMOUR.map((suit) => standing(buildArmour(), suit)),
    placed(buildKitchenGarden(), KITCHEN_GARDEN.x, KITCHEN_GARDEN.z),
    placed(buildHoop(), BUBBLE_STOPS[1].x, BUBBLE_STOPS[1].z, hoopYaw(BUBBLE_STOPS[1])),
  ];
  // Pennants along the top of the south wall and the west one.
  const { south, west, east, high } = CASTLE;
  [[-10.6, south], [-16.4, south], [10.4, south], [16.4, south], [west, 7.6], [west, -14.8], [west, -21.6], [east, 6.6], [east, -4]].forEach(([x, z], i) => {
    parts.push(at(buildPennant(FLAGS[i % 3]), { p: [x, terrainHeight(x, z) + high - 0.42, z], r: [0, 0.4 + i, 0] }));
  });
  return parts;
}

/** The west of the park: Esme's den with its pool, its basket and its hoop, the riding meadow, and the star hedges on that side. */
function buildWest(): Geo[] {
  const { shed, barrel, hay, archNorth, archSouth } = MEADOW_THINGS;
  return [
    standing(buildDen(), DEN),
    placed(whole(signPost("den", 0.62, CLOTH.gold)), DEN.x + 5.4, DEN.z - 2.3, Math.PI / 2),
    standing(buildPool(), BUBBLE_POOL),
    placed(buildNest(DRAGONET_BEDS), DRAGONET_NEST.x, DRAGONET_NEST.z),
    placed(buildHoop(), BUBBLE_STOPS[0].x, BUBBLE_STOPS[0].z, hoopYaw(BUBBLE_STOPS[0])),
    standing(buildShed(), shed),
    standing(buildBarrel(), barrel),
    placed(buildHay(), hay.x, hay.z, 0.5),
    placed(buildGardenArch((archSouth.z - archNorth.z) / 2), archNorth.x, (archNorth.z + archSouth.z) / 2, Math.PI / 2),
    ...[...MEADOW_FENCES, ...STAR_HURDLES.filter((h) => h.x < 0)].map((h) => placed(buildHurdle(h), h.x, h.z, h.yaw)),
  ];
}

/** The south and the east of the park: Milo's house, the bushes along the drive, the stables, the maze and the last star hedge. */
function buildEast(): Geo[] {
  const { thick, high } = MAZE_HEDGE;
  const gate = { x: MAZE_SITE.x - MAZE_SITE.half - 1.4, z: MAZE_SITE.z + 2.7 };
  return [
    placed(buildHome(), HOME.x, HOME.z, HOME.yaw),
    ...AVENUE.map((bush, i) => placed(buildTopiary(Math.floor(i / 2)), bush.x, bush.z)),
    standing(buildStables(), STABLES),
    ...MAZE_HEDGES.map((run, i) => along(run, buildHedge(runLength(run) + thick, thick, high, 500 + i))),
    placed(whole(signPost("maze", 0.7)), gate.x, gate.z, -Math.PI / 2),
    placed(buildHoop(), BUBBLE_STOPS[2].x, BUBBLE_STOPS[2].z, hoopYaw(BUBBLE_STOPS[2])),
    ...STAR_HURDLES.filter((h) => h.x >= 0).map((h) => placed(buildHurdle(h), h.x, h.z, h.yaw)),
  ];
}

/** The nine arches over the course. */
const buildArches = (): Geo[] => ARCHES.map((arch) => placed(buildArch(arch), arch.x, arch.z, arch.yaw));

/** The races the jumps of the course come out in, counted from 0. Each group is drawn on its own, as the first two races do not have them all. */
export const HURDLE_GROUPS = [0, 1, 2] as const;
export const buildCourseHurdles = (from: number): Geo => merge(COURSE_HURDLES.filter((h) => h.from === from && h.kind !== "brook").map((h) => placed(buildHurdle(h), h.x, h.z, h.yaw)));

/** How many of those groups are out on the course: in a race those of its round, and the rest of the time all of them. */
export const hurdlesOut = (game: { id: string; state: { round: number } } | null | undefined): number => (game?.id === "galloping" ? Math.min(HURDLE_GROUPS.length, game.state.round) : HURDLE_GROUPS.length);

/** The landmarks in the pieces they are drawn in. */
export const LANDMARK_PIECES = {
  castle: () => merge(buildCastle()),
  west: () => merge(buildWest()),
  east: () => merge(buildEast()),
  arches: () => merge(buildArches()),
} as const;

/** All of them in one. */
export const buildLandmarks = (): THREE.BufferGeometry => merge(Object.values(LANDMARK_PIECES).map((build) => build()));

export { SIZES };
