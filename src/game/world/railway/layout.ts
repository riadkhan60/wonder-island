/**
 * Everything hand-placed at Whistle Junction, resolved against the terrain:
 * the station, the clock tower, the engine shed and its water tower, the
 * signal box, the hill the tunnel goes through, the viaduct, the seven halts,
 * the crossing's gate posts, the trunks to climb and the mailbags to bounce
 * on, Milo's carriage house, the stars, the gems, the singing sleepers, the
 * brass bells to polish, the friends and Daphne's five fawns.
 */
import { musicBox } from "../music";
import { hideGem, jobSpot, propHeightAt } from "../props";
import type {
  BalloonSpec,
  BouncerSpec,
  BridgeSpec,
  ChimeSpec,
  ClearZone,
  HomeSpec,
  JobSpotSpec,
  LittleOneSpec,
  MusicSpec,
  NpcSpec,
  Point2,
  Point3,
  StarSpec,
  StepSpec,
  TreasureSpec,
} from "../types";
import {
  BALLOON as BALLOON_SITE,
  CARRIAGE,
  CLOCK_TOWER as TOWER_SITE,
  CROSSING,
  ENGINE_SHED as SHED_SITE,
  FERN_BED as FERN_SITE,
  FRIEND_SPOTS,
  HEATHER_HILL,
  LEVEL_RECTS,
  MAILBAGS as MAILBAG_SITE,
  MUSIC_CORNER,
  POND,
  SIGNAL_BOX as BOX_SITE,
  SIGNPOST as SIGNPOST_SITE,
  SPAWN,
  STATION as STATION_SITE,
  TRUNKS as TRUNK_SITE,
  TUNNEL,
  TURNTABLE,
  VIADUCT as VIADUCT_SITE,
  WATER_TOWER as WATER_SITE,
} from "./sites";
import { coastRadius, terrainHeight } from "./terrain";
import { HALT_IDS, LOOP, RAILS } from "./tracks";

// ---------------------------------------------------------------------------
// Landmarks
// ---------------------------------------------------------------------------

/** Something that stands on the island and takes up a round patch of ground. */
export interface LandmarkSpec extends Point3 {
  yaw: number;
  /** How far it reaches from its middle, on the ground. */
  radius: number;
}

function landmark(site: Point2 & { radius: number }, yaw: number): LandmarkSpec {
  return { x: site.x, z: site.z, y: terrainHeight(site.x, site.z), yaw, radius: site.radius };
}

function facing(from: Point2, to: Point2): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

/** The station house, its front to the platform and the loop. */
export const STATION: LandmarkSpec = landmark(STATION_SITE, 0);

/** Gilbert's clock tower, its big clock looking south at the line. */
export const CLOCK_TOWER: LandmarkSpec = landmark(TOWER_SITE, 0);

/** The engine shed, its doors open to the turntable. */
export const ENGINE_SHED: LandmarkSpec = landmark(SHED_SITE, facing(SHED_SITE, TURNTABLE));

/** The signal box, its windows looking west over the points. */
export const SIGNAL_BOX: LandmarkSpec = landmark(BOX_SITE, -Math.PI / 2);

/** The water tower beside the loop. */
export const WATER_TOWER: LandmarkSpec = landmark(WATER_SITE, -Math.PI / 2);

/** How thick the hill is either side of the tunnel, as rounds in a row. */
const WALL_RADIUS = 3.9;

/**
 * The hill the tunnel goes through, as what stops Milo: a row of rounds on
 * each side of the way through. The way itself stays open, wide enough for
 * both tracks and for a bunny on foot beside them.
 */
export const TUNNEL_WALLS: readonly (Point2 & { radius: number })[] = [-1, 1].flatMap((side) => {
  const ends = TUNNEL.halfLength - WALL_RADIUS;
  const row = Array.from({ length: 7 }, (_, i) => ({
    x: TUNNEL.x + side * (TUNNEL.halfBore + WALL_RADIUS),
    z: TUNNEL.z - ends + (2 * ends * i) / 6,
    radius: WALL_RADIUS,
  }));
  // A smaller round at each end fills the corner beside the stone arch.
  const corners = [-1, 1].map((end) => ({
    x: TUNNEL.x + side * (TUNNEL.halfBore + 1.3),
    z: TUNNEL.z + end * (TUNNEL.halfLength - 1.3),
    radius: 1.3,
  }));
  return [...row, ...corners];
});

/** The four posts of the level crossing's gates, at the corners where the footpath meets the rails. */
export const GATE_POSTS: readonly (Point3 & { radius: number })[] = [LOOP.south - 2.6, LOOP.south + LOOP.gap + 2.6].flatMap((z) =>
  [-1, 1].map((side) => {
    const x = CROSSING.x + side * (CROSSING.halfWidth + 0.3);
    return { x, z, y: terrainHeight(x, z), radius: 0.2 };
  }),
);

/** A little halt at the end of a branch: a name board with its number beside the buffers. */
export interface HaltSpec extends Point3 {
  id: string;
  /** Its number, from 1 in the west to 7 in the east. */
  number: number;
  radius: number;
}

/** The boards of the seven halts, just past where each line ends. */
export const HALTS: readonly HaltSpec[] = HALT_IDS.map((id, i) => {
  const end = RAILS.nodes[id];
  const z = end.z - 2.6;
  return { id, number: i + 1, x: end.x, z, y: terrainHeight(end.x, z), radius: 0.5 };
});

// ---------------------------------------------------------------------------
// Things to climb, bounce on and walk over
// ---------------------------------------------------------------------------

/** How far each travelling trunk reaches from its middle. */
const TRUNK_REACH = 0.95;

function trunk(n: number, z: number, height: number): StepSpec {
  return { id: `railway-trunk-${n}`, x: TRUNK_SITE.x, z, y: terrainHeight(TRUNK_SITE.x, z), radius: TRUNK_REACH, height };
}

/** Three piles of travelling trunks side by side, each a hop up from the one before, the lowest nearest the path. */
export const STEPS: readonly StepSpec[] = [
  trunk(1, TRUNK_SITE.z + 2, 0.6),
  trunk(2, TRUNK_SITE.z, 1.2),
  trunk(3, TRUNK_SITE.z - 2, 1.8),
];

/** The viaduct over the stream: one flat deck, north to south, that carries both tracks and anybody on foot. */
export const BRIDGES: readonly BridgeSpec[] = [
  {
    id: "railway-viaduct",
    x: VIADUCT_SITE.x,
    z: VIADUCT_SITE.z,
    dirX: 0,
    dirZ: 1,
    yaw: 0,
    length: VIADUCT_SITE.length,
    width: VIADUCT_SITE.width,
    startHeight: terrainHeight(VIADUCT_SITE.x, VIADUCT_SITE.z - VIADUCT_SITE.length / 2),
    endHeight: terrainHeight(VIADUCT_SITE.x, VIADUCT_SITE.z + VIADUCT_SITE.length / 2),
    arch: 0,
  },
];

/** Height of a trunk or the viaduct's deck at a point, or -Infinity where there is only ground. */
export function propHeight(x: number, z: number): number {
  return propHeightAt(STEPS, BRIDGES, x, z);
}

/** Height of the surface Milo would stand on at a point. */
export function supportHeight(x: number, z: number): number {
  return Math.max(terrainHeight(x, z), propHeight(x, z));
}

/** A heap of soft mailbags waiting for the next train, springy enough to bounce on. */
export const MAILBAGS: readonly BouncerSpec[] = [
  {
    id: "railway-mailbags",
    x: MAILBAG_SITE.x,
    z: MAILBAG_SITE.z,
    y: terrainHeight(MAILBAG_SITE.x, MAILBAG_SITE.z),
    capRadius: 1.3,
    capHeight: 0.55,
    bounceSpeed: 12.5,
  },
];

/** How far above the mailbags their star hangs: out of reach of a jump, right in the way of a bounce. */
const MAILBAG_STAR_LIFT = 3.5;

// ---------------------------------------------------------------------------
// The singing sleepers
// ---------------------------------------------------------------------------

/** The arc the sleepers lie on: open to the south, where Milo comes from. */
export const SLEEPER_ARC = MUSIC_CORNER;

/**
 * Eight old wooden sleepers laid in an arc, from its west end round through
 * the north to its east: lowest note on Milo's left as he faces them.
 * Stepping onto a sleeper makes it sing.
 */
export const CHIMES: readonly ChimeSpec[] = Array.from({ length: 8 }, (_, note) => {
  const angle = Math.PI + (note * Math.PI) / 7;
  const x = SLEEPER_ARC.x + Math.cos(angle) * SLEEPER_ARC.radius;
  const z = SLEEPER_ARC.z + Math.sin(angle) * SLEEPER_ARC.radius;
  return { id: `railway-sleeper-${note + 1}`, x, z, y: terrainHeight(x, z), radius: 0.75, note, yaw: Math.atan2(Math.cos(angle), Math.sin(angle)) };
});

/** The music box stands on the open side of the arc. */
export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, SLEEPER_ARC.x, SLEEPER_ARC.z + 1.5, 0, "By the singing sleepers, past the signal box.");

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hint: string): StarSpec {
  return { id: `railway-star-${id}`, x, z, y: supportHeight(x, z) + 1.2, hint };
}

/** A star on the ground near the edge of the island, in a direction given in degrees (0 = east, 90 = south). */
function edgeStar(id: string, degrees: number, hint: string): StarSpec {
  const angle = (degrees * Math.PI) / 180;
  const reach = coastRadius(angle) * 0.75;
  return star(id, Math.cos(angle) * reach, Math.sin(angle) * reach, hint);
}

const mailbags = MAILBAGS[0];
const topTrunk = STEPS[STEPS.length - 1];

/** The twenty stars of the railway. The first waits a few steps up the path from where Milo starts. */
export const STARS: readonly StarSpec[] = [
  star("path", 0, 52, "On the path from Milo's carriage."),
  {
    id: "railway-star-mailbags",
    x: mailbags.x,
    z: mailbags.z,
    y: mailbags.y + mailbags.capHeight + MAILBAG_STAR_LIFT,
    hint: "High above the soft mailbags. Bounce!",
  },
  star("trunks", topTrunk.x, topTrunk.z, "On top of the traveling trunks. Hop up!"),
  star("platform", -22, 34.2, "On the station platform."),
  star("sleepers", SLEEPER_ARC.x, SLEEPER_ARC.z, "In the middle of the singing sleepers."),
  star("viaduct", VIADUCT_SITE.x, VIADUCT_SITE.z + 5.5, "On the viaduct, high over the stream."),
  star("tunnel", TUNNEL.x, TUNNEL.z, "Inside the tunnel, between the tracks."),
  star("hill", HEATHER_HILL.x, HEATHER_HILL.z, "On top of the heather hill."),
  star("shed", -27, 1, "Behind the engine shed."),
  star("turntable", TURNTABLE.x, TURNTABLE.z, "On the engine's turntable."),
  star("clock", -38, 31, "Beside the clock tower."),
  star("signal", 30, 21, "Near the signal box."),
  star("pond", 36, -31, "On the far side of the pond."),
  star("number-line", -42.5, -39, "Where the number line begins."),
  star("halts", 4, -34, "Behind halt number three."),
  star("yard", -47, 26, "In the corner past the train yard."),
  star("north", 0, -64, "Among the trees, far behind the 50 on the number line."),
  edgeStar("sea-e", 0, "By the sea, past the end of the viaduct."),
  edgeStar("sea-se", 45, "By the sea, past the traveling trunks."),
  edgeStar("sea-w", 180, "By the sea, past the water tower."),
];

// ---------------------------------------------------------------------------
// Milo's carriage house and the gems
// ---------------------------------------------------------------------------

/** Milo's house here is an old railway carriage, its door towards where he starts. */
export const HOME: HomeSpec = {
  x: CARRIAGE.x,
  z: CARRIAGE.z,
  y: terrainHeight(CARRIAGE.x, CARRIAGE.z),
  yaw: facing(CARRIAGE, SPAWN),
  radius: CARRIAGE.radius,
};

const gem = (id: string, x: number, z: number, hint: string) => hideGem(supportHeight, `railway-gem-${id}`, x, z, hint);

/** A gem straight out from a building's back wall, a step and a half beyond it. */
function gemBehind(id: string, thing: Point2 & { yaw: number; radius: number }, hint: string): TreasureSpec {
  const out = thing.radius + 1.5;
  return gem(id, thing.x - Math.sin(thing.yaw) * out, thing.z - Math.cos(thing.yaw) * out, hint);
}

/** Eight gems, each tucked away behind something a child can name. */
export const GEMS: readonly TreasureSpec[] = [
  gemBehind("carriage", HOME, "Behind Milo's carriage."),
  gemBehind("station", STATION, "Behind the station house."),
  gemBehind("clock", CLOCK_TOWER, "Behind the clock tower."),
  gemBehind("signal", SIGNAL_BOX, "Behind the signal box."),
  gemBehind("water", WATER_TOWER, "Behind the water tower."),
  gem("trunks", topTrunk.x, topTrunk.z - 4.5, "Behind the traveling trunks."),
  gem("viaduct", VIADUCT_SITE.x + 7, VIADUCT_SITE.z + 13, "Beside the end of the viaduct."),
  gem("tunnel", TUNNEL.x - TUNNEL.halfWidth - 2.2, TUNNEL.z, "Behind the hill with the tunnel."),
];

// ---------------------------------------------------------------------------
// The bells to polish
// ---------------------------------------------------------------------------

const bell = (n: number, x: number, z: number, hint: string) => jobSpot(terrainHeight, `railway-bell-${n}`, x, z, hint);

/** Milo's helping job here: six brass bells, gone dull, each on its own little stand. */
export const BELLS: readonly JobSpotSpec[] = [
  bell(1, 7.5, 47, "Where the path crosses the train tracks."),
  bell(2, -9.5, 24, "Beside the station house."),
  // Its broad side to the turntable, where Milo comes from: seen from its end, a bell's stand is a post.
  { ...bell(3, -44, -5.5, "Between the tunnel and the turntable."), turn: facing({ x: -44, z: -5.5 }, TURNTABLE) },
  bell(4, 47, 14, "Past the singing sleepers."),
  bell(5, 47, -36, "Near the pond, by the big bend."),
  bell(6, -17, -30, "Between the first two halts."),
];

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

function friend(id: keyof typeof FRIEND_SPOTS, name: string, species: NpcSpec["species"], lookAt: Point2): NpcSpec {
  const spot = FRIEND_SPOTS[id];
  return { id, name, species, x: spot.x, z: spot.z, y: terrainHeight(spot.x, spot.z), yaw: facing(spot, lookAt) };
}

/** Where Milo comes over the crossing. */
const OVER_CROSSING: Point2 = { x: 0, z: 35 };

/**
 * The seven friends of the railway. None of them has a play mat: their games
 * are played on the rails and beside them. Daphne waits by the ferns for her
 * fawns; Freddie and Maggie stand where Milo comes over the crossing; each of
 * the others stands beside the place their game is played.
 */
export const NPCS: readonly NpcSpec[] = [
  friend("daphne", "Daphne the Deer", "deer", { x: -27, z: -12 }),
  friend("freddie", "Freddie the Ferret", "ferret", OVER_CROSSING),
  friend("maggie", "Maggie the Magpie", "magpie", OVER_CROSSING),
  friend("clyde", "Clyde the Horse", "horse", { x: -27, z: -12 }),
  friend("pippa", "Pippa the Porcupine", "porcupine", { x: -16, z: 10 }),
  friend("gilbert", "Gilbert the Rooster", "rooster", { x: -21, z: 31.4 }),
  friend("angus", "Angus the Moose", "moose", OVER_CROSSING),
];

/** The bed of ferns by Daphne, where her fawns curl up once they are all home. */
export const FERN_BED = FERN_SITE;

/** A bed in the ferns for each fawn, in a ring. */
export const FAWN_PLACES: readonly Point2[] = Array.from({ length: 5 }, (_, i) => {
  const angle = 0.3 + (i * Math.PI * 2) / 5;
  return { x: FERN_BED.x + Math.cos(angle) * 1.05, z: FERN_BED.z + Math.sin(angle) * 1.05 };
});

function fawn(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/** Daphne's five fawns, who wandered off in five directions to watch the trains. */
export const FAWNS: readonly LittleOneSpec[] = [
  fawn("dapple", "Dapple", -68, 26),
  fawn("thistle", "Thistle", 47, 3),
  fawn("heather", "Heather", -52, 57),
  fawn("conker", "Conker", 26, -62),
  fawn("bracken", "Bracken", 67, 20),
];

// ---------------------------------------------------------------------------
// Signpost, balloon
// ---------------------------------------------------------------------------

export const SIGNPOST: Point3 = { x: SIGNPOST_SITE.x, z: SIGNPOST_SITE.z, y: terrainHeight(SIGNPOST_SITE.x, SIGNPOST_SITE.z) };

/** The balloon comes down beside the path, across from the carriage house. */
export const BALLOON: BalloonSpec = { x: BALLOON_SITE.x, z: BALLOON_SITE.z, y: terrainHeight(BALLOON_SITE.x, BALLOON_SITE.z), radius: 3.4 };

// ---------------------------------------------------------------------------
// Keep-clear zones for procedural scenery
// ---------------------------------------------------------------------------

/** Every building and everything else that stands by hand and is hard to the touch. */
export const STANDING: readonly (Point2 & { radius: number })[] = [
  STATION,
  CLOCK_TOWER,
  ENGINE_SHED,
  SIGNAL_BOX,
  WATER_TOWER,
  ...TUNNEL_WALLS,
  ...GATE_POSTS,
  ...HALTS,
];

/**
 * Circles where trees, bushes, rocks and the railway's odds and ends must not
 * be, so nothing important is hidden or blocked. The rails, the platform and
 * the yards are kept clear by their own distances in `scenery.ts`.
 */
export function buildClearZones(): ClearZone[] {
  const zones: ClearZone[] = [
    { x: SPAWN.x, z: SPAWN.z, radius: 6.5 },
    { x: HOME.x, z: HOME.z, radius: HOME.radius + 2 },
    { x: SIGNPOST.x, z: SIGNPOST.z, radius: 1.8 },
    { x: BALLOON.x, z: BALLOON.z, radius: BALLOON.radius + 1.8 },
    { x: MUSIC_BOX.x, z: MUSIC_BOX.z, radius: 5.5 },
    { x: FERN_BED.x, z: FERN_BED.z, radius: FERN_BED.radius + 1.2 },
    { x: POND.x, z: POND.z, radius: POND.radius + POND.shore + 1 },
    { x: HEATHER_HILL.x, z: HEATHER_HILL.z, radius: HEATHER_HILL.radius },
    { x: TURNTABLE.x, z: TURNTABLE.z, radius: TURNTABLE.radius + 2.5 },
  ];
  // The camera starts behind Milo, looking over his shoulder: nothing tall may stand in its way, nor right behind it.
  for (const back of [6, 10.5, 14]) {
    zones.push({ x: SPAWN.x - Math.sin(SPAWN.yaw) * back, z: SPAWN.z - Math.cos(SPAWN.yaw) * back, radius: 5.2 });
  }
  for (const s of STARS) zones.push({ x: s.x, z: s.z, radius: 2.4 });
  for (const g of GEMS) zones.push({ x: g.x, z: g.z, radius: 2 });
  for (const little of FAWNS) zones.push({ x: little.x, z: little.z, radius: 2.6 });
  for (const b of BELLS) zones.push({ x: b.x, z: b.z, radius: 4.5 });
  for (const m of MAILBAGS) zones.push({ x: m.x, z: m.z, radius: m.capRadius + 3.3 });
  for (const s of STEPS) zones.push({ x: s.x, z: s.z, radius: s.radius + 2.2 });
  for (const c of CHIMES) zones.push({ x: c.x, z: c.z, radius: 2.2 });
  for (const npc of NPCS) zones.push({ x: npc.x, z: npc.z, radius: 4.5 });
  for (const thing of STANDING) zones.push({ x: thing.x, z: thing.z, radius: thing.radius + 2 });
  return zones;
}

/** Every patch of ground paved or gravelled by hand. */
export const PAVED = LEVEL_RECTS;
