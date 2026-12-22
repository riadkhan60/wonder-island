/**
 * Puffin Harbour as a place to sail: where the water ends, what lies in it,
 * where the boat ties up, the courses of the two games that are sailed, and
 * where Milo stands to play the four on the quay. The games' own rules know
 * nothing of the harbour; this is where they meet.
 */
import { JETTIES, LANDINGS, ROCK_BRIDGE, WHARF_EAST, WHARF_WEST } from "@/game/world/harbour/layout";
import { CHART, ROCK } from "@/game/world/harbour/sites";
import { bayDistance } from "@/game/world/harbour/terrain";
import { bridgeLocal } from "@/game/world/props";
import type { BridgeSpec } from "@/game/world/types";
import { BOAT, type BoatWater } from "./boat";
import type { CompassCourse } from "./captainsCompass";
import type { RegattaCourse } from "./regatta";

/** How far a point is from the edge of a deck: less than nothing on it. */
function deckDistance(b: BridgeSpec, x: number, z: number, wider = 0): number {
  const { s, w } = bridgeLocal(b, x, z);
  const ds = Math.abs(s) - b.length / 2;
  const dw = Math.abs(w) - b.width / 2 - wider;
  return Math.hypot(Math.max(ds, 0), Math.max(dw, 0)) + Math.min(Math.max(ds, dw), 0);
}

/** How far out from the wharves the other boats lie: the water there is theirs. */
export const WHARF_BERTHS = 5;

/** How far a point is from the nearest thing that ends the water: the shore, Puffin Rock, a jetty, the footbridge, or the boats lying at the wharves. */
export function waterEdge(x: number, z: number): number {
  let edge = Math.max(bayDistance(x, z), ROCK.radius - Math.hypot(x - ROCK.x, z - ROCK.z));
  for (const jetty of JETTIES) edge = Math.max(edge, -deckDistance(jetty, x, z));
  edge = Math.max(edge, -deckDistance(ROCK_BRIDGE, x, z));
  for (const wharf of [WHARF_WEST, WHARF_EAST]) edge = Math.max(edge, -deckDistance(wharf, x, z, WHARF_BERTHS));
  return edge;
}

/** The harbour's water. To anything that takes it for a kart's ground, it is level and open wherever the boat's middle can go, and shut everywhere else. */
export const HARBOUR_WATER: BoatWater = {
  edge: waterEdge,
  support: () => 0,
  ground: (x, z) => (waterEdge(x, z) <= -BOAT.reach + 1e-3 ? 0 : -9),
  surface: () => "water",
  deepWater: -1,
  obstacles: [],
};

/** Where the boat can tie up, and where it waits for Milo when he comes to the harbour: at the end of the harbour jetty. */
export const MOORINGS = LANDINGS;
export const BOAT_HOME = LANDINGS[0].boat;

/** How wide a buoy is to a boat that runs into it. */
const BUOY_REACH = 0.45;

const FOUR = [
  { x: 22, z: 4 },
  { x: 33, z: -32 },
  { x: -4, z: -42 },
  { x: -4, z: -4 },
] as const;
const SIX = [
  { x: 22, z: 4 },
  { x: 35, z: -32 },
  { x: 18, z: -45 },
  { x: -8, z: -42 },
  { x: -4, z: -22 },
  { x: -18, z: 2 },
] as const;

const regatta = (buoys: readonly { x: number; z: number }[]): RegattaCourse => ({
  water: { ...HARBOUR_WATER, obstacles: buoys.map((buoy) => ({ ...buoy, reach: BUOY_REACH })) },
  buoys,
  // In a slanting line, facing east, all well clear of the first buoys and of one another; Milo's place is the first.
  grid: [
    { x: -9, z: 4.5, yaw: Math.PI / 2 },
    { x: -6, z: 0.5, yaw: Math.PI / 2 },
    { x: -12, z: 9, yaw: Math.PI / 2 },
    { x: -3, z: -9.5, yaw: Math.PI / 2 },
  ],
  home: [
    { x: 8, z: 2 },
    { x: 12, z: 8 },
    { x: 14, z: -4 },
  ],
});

/** The regatta's course in each round. */
export const REGATTA_COURSES: readonly RegattaCourse[] = [regatta(FOUR), regatta(SIX), regatta(SIX)];

/** The bay as Sylvie's chart has it. */
export const COMPASS_COURSE: CompassCourse = {
  water: HARBOUR_WATER,
  columns: CHART.columns,
  rows: CHART.rows,
  size: CHART.size,
  shut: [{ col: 0, row: 2 }],
  start: BOAT_HOME,
};

/** Where Milo stands to play each game of the quay: at the shop's counter, on the west wharf by the crates, on the east wharf by its boat, and at the market table. */
export const QUAY_SPOTS: Readonly<Record<"paying" | "sharing" | "mooring" | "tallying", { x: number; z: number; yaw: number }>> = {
  paying: { x: 22, z: 31.8, yaw: 0 },
  sharing: { x: -24, z: 24.6, yaw: Math.PI },
  mooring: { x: 26, z: 24.6, yaw: Math.PI },
  tallying: { x: 40, z: 32, yaw: 0 },
};
