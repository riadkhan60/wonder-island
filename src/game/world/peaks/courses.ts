/**
 * The courses of the four games of Breezy Peaks, and the cable car: the sled
 * run and its forks, the eagle's loop and what she flies past, the climbing
 * rock, the lambs' meadow and its pens, and the cable that runs up the
 * mountain. All resolved against the terrain.
 */
import { poseAt, skyLoop, type Track } from "../track";
import type { CableCarSpec, ClimbingWallSpec, Courses, PaddockSpec, Point3, SkyRouteSpec, SkySiteSpec, SledRunSpec } from "../types";
import { RUN_FINISH, RUN_FORKS } from "./run";
import { CABLE_LINE, CRAG, CREST_EAST, MEADOW, SKY_LOOP, SLED_LINE, SLED_RUN, STATIONS } from "./sites";
import { terrainHeight } from "./terrain";

// ---------------------------------------------------------------------------
// The sled run
// ---------------------------------------------------------------------------

export const SLED_RUN_SPEC: SledRunSpec = {
  line: SLED_LINE,
  halfWidth: SLED_RUN.halfWidth,
  forkHalfWidth: SLED_RUN.forkHalfWidth,
  forks: RUN_FORKS,
  finish: RUN_FINISH,
};

// ---------------------------------------------------------------------------
// The eagle's loop
// ---------------------------------------------------------------------------

/** The eagle's loop as a track through the sky. */
export const SKY_TRACK: Track = skyLoop(SKY_LOOP, 16);

/** Skye's nest on the east end of the crest, where she perches, and takes off and lands with Milo on her back. */
export const NEST = {
  x: CREST_EAST.x,
  z: CREST_EAST.z,
  y: terrainHeight(CREST_EAST.x, CREST_EAST.z),
  /** Facing south-west, towards the cable car's top station, where Milo comes from. */
  yaw: Math.atan2(CABLE_LINE.top.x - CREST_EAST.x, CABLE_LINE.top.z - CREST_EAST.z),
  /** How high the rim of the nest is above the crest, which is where Skye stands. */
  height: 0.5,
} as const;

/** How far round the loop the point nearest the nest is: where a flight joins the loop and leaves it again. */
export const SKY_JOIN: number = (() => {
  let best = 0;
  let bestDistance = Infinity;
  for (let i = 0; i < SKY_TRACK.along.length; i++) {
    const d = Math.hypot(SKY_TRACK.xs[i] - NEST.x, SKY_TRACK.zs[i] - NEST.z, SKY_TRACK.ys[i] - NEST.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = SKY_TRACK.along[i];
    }
  }
  return best;
})();

/**
 * How far from the middle of the loop Skye can be steered: up, down and to
 * either side. Nothing below the loop reaches into this, with room to spare.
 */
export const SKY_CORRIDOR = { up: 3.2, down: 3.2, side: 4 } as const;

/** Room kept clear round the corridor: for Skye's wings, Milo on her back, and a little more. */
export const SKY_CLEARANCE = { below: 2, side: 1.5 } as const;

/** A distance round the loop, counted from where a flight joins it. */
function fromJoin(share: number): number {
  return (SKY_JOIN + SKY_TRACK.length * share) % SKY_TRACK.length;
}

/**
 * What the eagle flies past, in the order she meets them after taking off:
 * pairs of hoops, one high and one low, every other time, and between them a
 * rainbow or a cloud to fly over or under.
 */
export const SKY_SITES: readonly SkySiteSpec[] = (
  [
    ["sky-hoops-1", "hoops"],
    ["sky-rainbow-1", "rainbow"],
    ["sky-hoops-2", "hoops"],
    ["sky-cloud-1", "cloud"],
    ["sky-hoops-3", "hoops"],
    ["sky-rainbow-2", "rainbow"],
    ["sky-hoops-4", "hoops"],
    ["sky-cloud-2", "cloud"],
  ] as const
).map(([id, kind], i) => ({ id, kind, at: fromJoin((i + 1) / 9.5) }));

/** Where the three stars in the sky are: halfway between sites, as shares of the loop counted from the join. */
export const SKY_STAR_SHARES = [1.5 / 9.5, 4.5 / 9.5, 7.5 / 9.5] as const;

/** A point on the eagle's loop, as a share of the way round it from where a flight joins it. */
export function skyPointAt(share: number): Point3 {
  const pose = poseAt(SKY_TRACK, fromJoin(share));
  return { x: pose.x, y: pose.y, z: pose.z };
}

export const SKY_ROUTE: SkyRouteSpec = {
  loop: SKY_LOOP,
  sites: SKY_SITES,
  perch: { x: NEST.x, y: NEST.y + NEST.height, z: NEST.z, yaw: NEST.yaw },
};

// ---------------------------------------------------------------------------
// The climbing rock
// ---------------------------------------------------------------------------

/** The climbing face turns towards the middle of Gus's clearing. */
const CRAG_YAW = Math.atan2(STATIONS.gus.x - CRAG.x, STATIONS.gus.z - CRAG.z);

export const CLIMBING_WALL: ClimbingWallSpec = {
  x: CRAG.x,
  z: CRAG.z,
  y: terrainHeight(CRAG.x, CRAG.z),
  yaw: CRAG_YAW,
  width: 6,
  height: 9.6,
  rowGap: 1.2,
  columnGap: 1.6,
};

// ---------------------------------------------------------------------------
// The lambs' meadow
// ---------------------------------------------------------------------------

/** Two pens along the meadow's north fence, their gates opening south into the meadow. */
export const PADDOCK: PaddockSpec = {
  x: MEADOW.x,
  z: MEADOW.z,
  y: terrainHeight(MEADOW.x, MEADOW.z),
  halfWidth: MEADOW.halfWidth,
  halfDepth: MEADOW.halfDepth,
  pens: [
    { id: "pen-west", x: MEADOW.x - 4.8, z: MEADOW.z - MEADOW.halfDepth + 2.2, halfWidth: 2.6, halfDepth: 2.2 },
    { id: "pen-east", x: MEADOW.x + 4.8, z: MEADOW.z - MEADOW.halfDepth + 2.2, halfWidth: 2.6, halfDepth: 2.2 },
  ],
};

// ---------------------------------------------------------------------------
// The cable car
// ---------------------------------------------------------------------------

/** How far above its floor a cabin hangs from the cable. */
export const CABIN_HANGER = 3;
/** How high a cabin's floor is above the ground of a station, where it stops for Milo. */
export const DOCK_FLOOR = 0.3;

function onGround(x: number, z: number, lift: number): Point3 {
  return { x, y: terrainHeight(x, z) + lift, z };
}

/**
 * The path of a cabin's floor, from the bottom station over the two towers to
 * the top station: straight between them, high over the slope.
 */
export const CABIN_PATH: readonly Point3[] = [
  onGround(CABLE_LINE.bottom.x, CABLE_LINE.bottom.z, DOCK_FLOOR),
  onGround(CABLE_LINE.towers[0].x, CABLE_LINE.towers[0].z, 7),
  onGround(CABLE_LINE.towers[1].x, CABLE_LINE.towers[1].z, 3.6),
  onGround(CABLE_LINE.top.x, CABLE_LINE.top.z, DOCK_FLOOR),
];

/** The cable itself, above the cabin's floor. */
const CABLE: readonly Point3[] = CABIN_PATH.map((p) => ({ x: p.x, y: p.y + CABIN_HANGER, z: p.z }));

/** Where Milo steps into a cabin and out of it: just outside each station, facing away from it. */
export const CABLE_CAR: CableCarSpec = {
  cable: CABLE,
  bottom: { ...onGround(CABLE_LINE.bottom.x, CABLE_LINE.bottom.z + 2.6, 0), yaw: 0 },
  top: { ...onGround(CABLE_LINE.top.x, CABLE_LINE.top.z - 2.6, 0), yaw: Math.PI },
};

export const COURSES: Courses = {
  sledRun: SLED_RUN_SPEC,
  skyRoute: SKY_ROUTE,
  climbingWall: CLIMBING_WALL,
  paddock: PADDOCK,
  cableCar: CABLE_CAR,
};
