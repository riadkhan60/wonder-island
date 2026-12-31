/**
 * Everything hand-placed on Breezy Peaks, resolved against the terrain:
 * stars, gems, Milo's chalet, the lookout on the summit, trampolines, the
 * jetty on the lake, the cowbells, the kites, the animal friends, the red
 * panda cubs and the landmarks of the four games and the cable car.
 */
import { ahead } from "../looking";
import { musicBox } from "../music";
import { hideGem, jobSpot, propHeightAt } from "../props";
import { poseAt } from "../track";
import type {
  BalloonSpec,
  BouncerSpec,
  BridgeSpec,
  ChimeSpec,
  ClearZone,
  FenceRun,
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
import { CABIN_PATH, CABLE_CAR, CLIMBING_WALL, NEST, PADDOCK, SKY_STAR_SHARES, skyPointAt } from "./courses";
import { RUN_FINISH, RUN_FORKS, RUN_TRACK, runHalfWidth } from "./run";
import { BAMBOO, CABLE_LINE, CREST_WEST, LAKE, LANDS, MEADOW, PATHS, SPAWN, STATIONS, type StationId } from "./sites";
import { coastRadius, terrainHeight } from "./terrain";

// ---------------------------------------------------------------------------
// Landmarks
// ---------------------------------------------------------------------------

/** Something that stands on the mountain and takes up a round patch of ground. */
export interface LandmarkSpec extends Point3 {
  yaw: number;
  /** How far it reaches from its middle, on the ground. */
  radius: number;
}

function landmark(x: number, z: number, radius: number, yaw: number): LandmarkSpec {
  return { x, z, y: terrainHeight(x, z), yaw, radius };
}

/** The way the climbing face looks out, and the way across it, left to right as Milo faces it. */
const FACE_X = Math.sin(CLIMBING_WALL.yaw);
const FACE_Z = Math.cos(CLIMBING_WALL.yaw);
const ACROSS_X = Math.cos(CLIMBING_WALL.yaw);
const ACROSS_Z = -Math.sin(CLIMBING_WALL.yaw);

/** How far behind its climbing face the middle of Gus's rock is, and how far it reaches from there. */
export const CRAG_DEPTH = 2.2;
export const CRAG_ROCK: LandmarkSpec = landmark(
  CLIMBING_WALL.x - FACE_X * CRAG_DEPTH,
  CLIMBING_WALL.z - FACE_Z * CRAG_DEPTH,
  3.4,
  CLIMBING_WALL.yaw,
);

/** The start gate of the sled run on the crest, and the finish arch over the run in the meadow. */
export const START_GATE: LandmarkSpec = (() => {
  const pose = poseAt(RUN_TRACK, 0.5);
  return landmark(pose.x, pose.z, 3.4, Math.atan2(pose.dirX, pose.dirZ));
})();

export const FINISH_ARCH: LandmarkSpec = (() => {
  const pose = poseAt(RUN_TRACK, RUN_FINISH);
  return landmark(pose.x, pose.z, 3.4, Math.atan2(pose.dirX, pose.dirZ));
})();

/** How far out from the edge of the run the posts of the start gate and the finish arch stand. */
export const POST_OUT = 0.6;

/** The two posts of the start gate and the two of the finish arch, either side of the run. */
export const GATE_POSTS: readonly LandmarkSpec[] = [0.5, RUN_FINISH].flatMap((along) => {
  const pose = poseAt(RUN_TRACK, along);
  const out = runHalfWidth(along) + POST_OUT;
  // The right of the way down is (-dirZ, dirX).
  return [-1, 1].map((side) => landmark(pose.x - pose.dirZ * out * side, pose.z + pose.dirX * out * side, 0.35, Math.atan2(pose.dirX, pose.dirZ)));
});

/** A little flag on a pole beside the sled run. It flies downhill, the way `yaw` faces. */
export interface RunFlagSpec extends Point3 {
  yaw: number;
  colour: "red" | "blue";
}

/** About how far apart the flags stand down each side of the run, and how far out past its edge. */
const FLAG_GAP = 5;
const FLAG_OUT = 0.5;

/**
 * The little flags that mark both edges of the sled run, from just below the
 * start gate to just above the finish line: red and blue by turns down each
 * side, with one of the other colour across the run from each.
 */
export const RUN_FLAGS: readonly RunFlagSpec[] = (() => {
  const first = 3;
  const last = RUN_FINISH - 2.5;
  const count = Math.floor((last - first) / FLAG_GAP) + 1;
  const flags: RunFlagSpec[] = [];
  for (let k = 0; k < count; k++) {
    const along = first + ((last - first) * k) / (count - 1);
    const pose = poseAt(RUN_TRACK, along);
    const out = runHalfWidth(along) + FLAG_OUT;
    // The right of the way down is (-dirZ, dirX).
    for (const side of [-1, 1]) {
      const x = pose.x - pose.dirZ * out * side;
      const z = pose.z + pose.dirX * out * side;
      flags.push({ x, z, y: terrainHeight(x, z), yaw: Math.atan2(pose.dirX, pose.dirZ), colour: (k + (side > 0 ? 1 : 0)) % 2 ? "blue" : "red" });
    }
  }
  return flags;
})();

/** What stands in the middle of each fork of the run: a snowman, a rock or a little pine, with the run passing either side. */
export interface ForkMarkerSpec extends LandmarkSpec {
  id: string;
  kind: "snowman" | "rock" | "pine";
}

export const FORK_MARKERS: readonly ForkMarkerSpec[] = RUN_FORKS.map((fork) => {
  const pose = poseAt(RUN_TRACK, fork.at);
  return { ...landmark(pose.x, pose.z, 1.1, Math.atan2(pose.dirX, pose.dirZ)), id: fork.id, kind: fork.kind };
});

/** Which way the mouth of the crystal grotto looks: down the trail that comes from Gus. */
const GROTTO_MOUTH = (() => {
  const end = PATHS[6][PATHS[6].length - 1];
  return Math.atan2(end.x - STATIONS.grotto.x, end.z - STATIONS.grotto.z);
})();

/** The crystal grotto: a hollow of glittering rock at the foot of the mountain, in the east, its mouth towards the trail. */
export const GROTTO: LandmarkSpec = landmark(STATIONS.grotto.x, STATIONS.grotto.z, 4.6, GROTTO_MOUTH);

/** The way into the grotto, as a direction on the ground. */
const MOUTH_X = Math.sin(GROTTO_MOUTH);
const MOUTH_Z = Math.cos(GROTTO_MOUTH);

/** How far either side of its mouth the grotto is open, in radians. */
const GROTTO_OPENING = (70 * Math.PI) / 180;

/**
 * The grotto's walls: a horseshoe of tall rocks round a floor of glittering
 * sand, open at the mouth and to the sky, so the camera can follow Milo in.
 */
export const GROTTO_WALLS: readonly LandmarkSpec[] = Array.from({ length: 7 }, (_, i) => {
  const angle = GROTTO_MOUTH + GROTTO_OPENING + ((2 * Math.PI - 2 * GROTTO_OPENING) * i) / 6;
  return landmark(GROTTO.x + Math.sin(angle) * 4.2, GROTTO.z + Math.cos(angle) * 4.2, 1.3, angle + Math.PI);
});

/** The lambs' meadow, fence and all, as one round patch of ground. */
export const MEADOW_FIELD: LandmarkSpec = landmark(MEADOW.x, MEADOW.z, Math.hypot(MEADOW.halfWidth, MEADOW.halfDepth), 0);

/** Where the gate in the meadow's fence is: in the east fence, beside Lola. */
export const MEADOW_GATE = { x: MEADOW.x + MEADOW.halfWidth, z: MEADOW.z + 0.5, width: 3 } as const;

/**
 * The fence round the lambs' meadow, with the gate in its east side, and the
 * sides of the two pens along its north fence. The pens are open to the
 * south, into the meadow, where the lambs come in. A low fence joins the
 * pens' fronts to each other and to the meadow's sides, so there is no
 * corner beside a pen for a lamb to hide in: the only way past the pens'
 * fronts is into a pen.
 */
export const MEADOW_FENCE: readonly FenceRun[] = (() => {
  const west = MEADOW.x - MEADOW.halfWidth;
  const east = MEADOW.x + MEADOW.halfWidth;
  const north = MEADOW.z - MEADOW.halfDepth;
  const south = MEADOW.z + MEADOW.halfDepth;
  const runs: FenceRun[] = [
    { ax: west, az: north, bx: east, bz: north },
    { ax: west, az: south, bx: east, bz: south },
    { ax: west, az: north, bx: west, bz: south },
    { ax: east, az: north, bx: east, bz: MEADOW_GATE.z - MEADOW_GATE.width / 2 },
    { ax: east, az: MEADOW_GATE.z + MEADOW_GATE.width / 2, bx: east, bz: south },
  ];
  let from = west;
  for (const pen of [...PADDOCK.pens].sort((a, b) => a.x - b.x)) {
    const front = pen.z + pen.halfDepth;
    for (const side of [-1, 1]) {
      const x = pen.x + side * pen.halfWidth;
      runs.push({ ax: x, az: north, bx: x, bz: front });
    }
    if (pen.x - pen.halfWidth > from) runs.push({ ax: from, az: front, bx: pen.x - pen.halfWidth, bz: front });
    from = pen.x + pen.halfWidth;
  }
  const front = PADDOCK.pens[0].z + PADDOCK.pens[0].halfDepth;
  if (east > from) runs.push({ ax: from, az: front, bx: east, bz: front });
  return runs;
})();

/** Ruby's bamboo grove, in the east of the village. */
export const GROVE: LandmarkSpec = landmark(BAMBOO.x, BAMBOO.z, BAMBOO.radius, 0);

/** Skye's nest: a big ring of twigs on the east end of the crest. */
export const NEST_RING: LandmarkSpec = landmark(NEST.x, NEST.z, 1.4, NEST.yaw);

/** The cable car's two stations, each a little house the cabin rides into, and its two towers. */
export const CABLE_STATIONS: readonly LandmarkSpec[] = [
  landmark(CABLE_LINE.bottom.x, CABLE_LINE.bottom.z, 2.2, Math.atan2(CABLE_LINE.towers[0].x - CABLE_LINE.bottom.x, CABLE_LINE.towers[0].z - CABLE_LINE.bottom.z)),
  landmark(CABLE_LINE.top.x, CABLE_LINE.top.z, 2.2, Math.atan2(CABLE_LINE.top.x - CABLE_LINE.towers[1].x, CABLE_LINE.top.z - CABLE_LINE.towers[1].z)),
];

export const CABLE_TOWERS: readonly LandmarkSpec[] = CABLE_LINE.towers.map((t) => landmark(t.x, t.z, 0.8, 0));

/** The summit cairn: a pile of stones with a flag, in the middle of the crest. */
export const CAIRN: LandmarkSpec = landmark(1.5, -27.5, 1.1, 0.3);

// ---------------------------------------------------------------------------
// Things to climb and bounce on
// ---------------------------------------------------------------------------

/** How much higher each stone of the lookout is than the one before: an easy hop. */
const LOOKOUT_RISE = 1;

/**
 * The lookout on the summit: four round stones curling up beside the cairn,
 * each a hop higher than the last, with a star on the top one, the highest
 * place on the mountain.
 */
export const LOOKOUT: readonly StepSpec[] = Array.from({ length: 4 }, (_, i) => {
  const angle = 3.6 + i * 0.95;
  const x = -5 + Math.cos(angle) * 2.3;
  const z = -29.6 + Math.sin(angle) * 2.3;
  return { id: `peaks-lookout-${i + 1}`, x, z, y: terrainHeight(x, z), radius: 1, height: LOOKOUT_RISE * (i + 1) };
});

/** Two big round bales of hay, one on the other, by the lambs' meadow. */
export const HAY: readonly StepSpec[] = [
  { id: "peaks-hay-low", x: -20.6, z: 56, y: terrainHeight(-20.6, 56), radius: 1, height: 0.9 },
  { id: "peaks-hay-high", x: -19.2, z: 57.4, y: terrainHeight(-19.2, 57.4), radius: 0.9, height: 1.8 },
];

/** Everything round Milo can stand on: the lookout first, highest first of all, then the hay. */
export const STEPS: readonly StepSpec[] = [...LOOKOUT, ...HAY];

/** A wooden jetty from the east shore of the lake out over the water: a level deck, as high as the shore it starts from. */
export const JETTY: BridgeSpec = (() => {
  const shoreX = LAKE.x + 9.5;
  const z = LAKE.z + 0.5;
  const length = 6.6;
  const shore = terrainHeight(shoreX, z);
  return {
    id: "peaks-jetty",
    x: shoreX - length / 2,
    z,
    dirX: -1,
    dirZ: 0,
    yaw: -Math.PI / 2,
    length,
    width: 1.8,
    startHeight: shore,
    endHeight: shore,
    arch: 0,
  };
})();

export const BRIDGES: readonly BridgeSpec[] = [JETTY];

/** Height of a stone of the lookout, a bale of hay or the jetty at a point, or -Infinity where there is only ground. */
export function propHeight(x: number, z: number): number {
  return propHeightAt(STEPS, BRIDGES, x, z);
}

/** Height of the surface Milo would stand on at a point. */
export function supportHeight(x: number, z: number): number {
  return Math.max(terrainHeight(x, z), propHeight(x, z));
}

function trampoline(id: string, x: number, z: number): BouncerSpec {
  return { id, x, z, y: terrainHeight(x, z), capRadius: 1.2, capHeight: 0.55, bounceSpeed: 12.5 };
}

/** Two round trampolines: one in Milo's garden and one beside Gus's climbing rock. */
export const TRAMPOLINES: readonly BouncerSpec[] = [trampoline("peaks-trampoline-garden", 13, 58.5), trampoline("peaks-trampoline-crag", 48.5, 1)];

/** How far above a trampoline its star hangs: out of reach of a jump, right in the way of a bounce. */
const TRAMPOLINE_STAR_LIFT = 3.5;

// ---------------------------------------------------------------------------
// The cowbells
// ---------------------------------------------------------------------------

/** The arc the cowbells stand on: open to the east, towards the chalet, where Milo comes from. */
export const BELL_ARC = { x: STATIONS.chimes.x, z: STATIONS.chimes.z, radius: 4.5 } as const;

/**
 * Eight cowbells, each hanging from a little post at the back of a round
 * stone, from the south end of the arc round through the west to its north
 * end: lowest note on Milo's left as he faces them. Stepping onto a stone
 * rings its bell.
 */
export const CHIMES: readonly ChimeSpec[] = Array.from({ length: 8 }, (_, note) => {
  const angle = Math.PI / 2 + (note * Math.PI) / 7;
  const x = BELL_ARC.x + Math.cos(angle) * BELL_ARC.radius;
  const z = BELL_ARC.z + Math.sin(angle) * BELL_ARC.radius;
  // The post stands on the side away from the middle of the arc, so the bells ring out round the star there.
  const yaw = Math.atan2(Math.cos(angle), Math.sin(angle));
  return { id: `peaks-bell-${note + 1}`, x, z, y: terrainHeight(x, z), radius: 0.75, note, yaw };
});

/** The music box stands on the open side of the arc, facing the chalet, so Milo sees the bells swing behind it as it plays. */
export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, BELL_ARC.x + 1.5, BELL_ARC.z, Math.PI / 2, "By the cowbells, near the chalet.");

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hover: number, hint: string): StarSpec {
  return { id, x, z, y: supportHeight(x, z) + hover, hint };
}

function trampolineStar(id: string, index: number, hint: string): StarSpec {
  const t = TRAMPOLINES[index];
  return { id, x: t.x, z: t.z, y: t.y + t.capHeight + TRAMPOLINE_STAR_LIFT, hint };
}

/** A star on the ground near the edge of the island, in a direction given in degrees (0 = east, 90 = south). */
function edgeStar(id: string, degrees: number, hint: string): StarSpec {
  const angle = (degrees * Math.PI) / 180;
  const reach = coastRadius(angle) * 0.75;
  return star(id, Math.cos(angle) * reach, Math.sin(angle) * reach, 1.2, hint);
}

/** A star in the sky on the eagle's loop: only Skye flies that high. */
function skyStar(id: string, index: number, hint: string): StarSpec {
  const p = skyPointAt(SKY_STAR_SHARES[index]);
  return { id, x: p.x, y: p.y, z: p.z, hint, ride: "flying" };
}

/** A star over the middle of the sled run, a distance along it. */
function runStar(id: string, along: number, hint: string): StarSpec {
  const pose = poseAt(RUN_TRACK, along);
  return star(id, pose.x, pose.z, 1.1, hint);
}

const topLookout = LOOKOUT[LOOKOUT.length - 1];
const topHay = HAY[HAY.length - 1];
const jettyEnd = JETTY.length / 2 - 1;
const trailBend = PATHS[8][2];

/** The twenty stars of Breezy Peaks. The first one is right in front of Milo's chalet. */
export const STARS: readonly StarSpec[] = [
  star("peaks-star-chalet", ...ahead(LANDS, 4.8), 1.2, "Right in front of Milo's chalet."),
  trampolineStar("peaks-star-garden", 0, "High above the trampoline by the chalet."),
  star("peaks-star-jetty", JETTY.x + JETTY.dirX * jettyEnd, JETTY.z + JETTY.dirZ * jettyEnd, 1.2, "At the end of the jetty on the lake."),
  star("peaks-star-hay", topHay.x, topHay.z, 1.2, "On top of the hay bales. Hop up!"),
  star("peaks-star-meadow", MEADOW.x - 5, MEADOW.z + 3.5, 1.2, "In the lambs' meadow, among the lambs."),
  runStar("peaks-star-run", 25, "On the sled run, halfway down the mountain."),
  star("peaks-star-lookout", topLookout.x, topLookout.z, 1.2, "On the lookout at the very top. Hop up!"),
  star("peaks-star-trail", trailBend.x, trailBend.z, 1.2, "Halfway up the zigzag trail."),
  star("peaks-star-north", 24, -55, 1.2, "Right behind the mountain. Walk all the way around it!"),
  star("peaks-star-pines", -47, -38, 1.2, "On the far side of the pine woods, behind the mountain."),
  star("peaks-star-grotto", GROTTO.x + MOUTH_X * 2.6, GROTTO.z + MOUTH_Z * 2.6, 1.2, "At the mouth of the crystal grotto."),
  trampolineStar("peaks-star-crag", 1, "High above the trampoline by Gus's rock."),
  star("peaks-star-bamboo", BAMBOO.x, BAMBOO.z, 1.2, "In the middle of Ruby's bamboo grove."),
  edgeStar("peaks-star-north-east", -42, "By the sea, far past the crystal grotto."),
  edgeStar("peaks-star-west", 160, "By the sea, past the end of the sled run."),
  star("peaks-star-bells", BELL_ARC.x, BELL_ARC.z, 1.2, "In the middle of the cowbells."),
  star("peaks-star-cable", CABLE_LINE.bottom.x + 5.5, CABLE_LINE.bottom.z + 1, 1.2, "Beside the cable car at the bottom."),
  skyStar("peaks-star-sky-crag", 0, "High in the sky over Gus's rock. Fly with Skye!"),
  skyStar("peaks-star-sky-meadow", 1, "High in the sky by the lambs' meadow. Fly with Skye!"),
  skyStar("peaks-star-sky-north", 2, "High in the sky behind the mountain. Fly with Skye!"),
];

// ---------------------------------------------------------------------------
// The gem hunt
// ---------------------------------------------------------------------------

const gem = (id: string, x: number, z: number, hint: string) => hideGem(supportHeight, id, x, z, hint);

/** Milo's house here is a wooden chalet with a steep roof, its door towards where he starts. */
export const HOME: HomeSpec = {
  x: 7.5,
  z: 62.5,
  y: terrainHeight(7.5, 62.5),
  yaw: Math.atan2(SPAWN.x - 7.5, SPAWN.z - 62.5),
  radius: 2.8,
};

/** Eight rainbow gems, each tucked away somewhere with a name a child can remember. */
export const GEMS: readonly TreasureSpec[] = [
  gem("peaks-gem-chalet", 11.8, 64, "Behind Milo's chalet."),
  gem("peaks-gem-grotto", GROTTO.x - MOUTH_X * 1.7, GROTTO.z - MOUTH_Z * 1.7, "Deep inside the crystal grotto."),
  gem("peaks-gem-bamboo", BAMBOO.x + 3.6, BAMBOO.z + 3.2, "Among the bamboo, behind Ruby's grove."),
  gem("peaks-gem-lake", LAKE.x - 10.6, LAKE.z + 2, "On the far shore of the lake."),
  gem("peaks-gem-gate", CREST_WEST.x - 5.5, CREST_WEST.z + 0.5, "By the start gate of the sled run."),
  gem("peaks-gem-pens", MEADOW.x, MEADOW.z - MEADOW.halfDepth - 2.6, "Behind the lambs' pens."),
  gem("peaks-gem-pines", -54, -22, "Under the pine trees past the sled run."),
  gem("peaks-gem-crag", CRAG_ROCK.x - FACE_X * 4.4, CRAG_ROCK.z - FACE_Z * 4.4, "Round the back of Gus's climbing rock."),
];

// ---------------------------------------------------------------------------
// The helping job
// ---------------------------------------------------------------------------

const kite = (id: string, x: number, z: number, hint: string) => jobSpot(terrainHeight, id, x, z, hint);

/**
 * The breeze on the mountain blows from the west, a little north of west, so
 * every kite flies out to the east of its peg, a little south: that way, each
 * of them has open sky, clear of every tree, building and the eagle's loop.
 */
export const BREEZE = 1.75;

/**
 * Six kites lying in the grass, each tied to a peg. Milo gives each one a
 * toss into the breeze and it climbs up and up, and flies there for good.
 */
export const KITES: readonly JobSpotSpec[] = [
  kite("peaks-kite-garden", 17, 63.5, "In the garden, near the trampoline by the chalet."),
  kite("peaks-kite-lake", -38.5, 17, "On the grass by the lake."),
  kite("peaks-kite-summit", -8, -22.5, "On top of the mountain."),
  kite("peaks-kite-crag", 58, 26, "In the grass, on the way from Ruby to Gus."),
  kite("peaks-kite-bamboo", 29, 52.5, "In the grass near Ruby's den."),
  kite("peaks-kite-west", -48, 41, "In the grass, past Yuki the Snow Leopard."),
];

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

function friend(id: NpcSpec["id"], name: string, species: NpcSpec["species"], x: number, z: number, yaw: number): NpcSpec {
  return { id, name, species, x, z, y: terrainHeight(x, z), yaw };
}

function facing(from: { x: number; z: number }, to: { x: number; z: number }): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

const RUBY_AT = { x: 32.5, z: 39.5 };
/** Ruby faces the end of the trail from the village, where Milo comes from. */
const RUBY_YAW = facing(RUBY_AT, PATHS[4][PATHS[4].length - 1]);
const YUKI_AT = { x: -33.5, z: 31.6 };
/** Gus waits beside the foot of his rock, to the right of its face. */
const GUS_AT = {
  x: CLIMBING_WALL.x + FACE_X * 1.8 + ACROSS_X * 4.6,
  z: CLIMBING_WALL.z + FACE_Z * 1.8 + ACROSS_Z * 4.6,
};
const LOLA_AT = { x: MEADOW_GATE.x + 2.4, z: MEADOW_GATE.z - 2.4 };

/**
 * The five mountain friends. None of them has a play mat: their games are
 * played out on the mountain itself. Ruby waits by her den, Yuki at the
 * bottom of the sled run, Skye in her nest on the summit, Gus by his climbing
 * rock and Lola at the gate of the lambs' meadow.
 */
export const NPCS: readonly NpcSpec[] = [
  friend("ruby", "Ruby the Red Panda", "redpanda", RUBY_AT.x, RUBY_AT.z, RUBY_YAW),
  friend("yuki", "Yuki the Snow Leopard", "snowleopard", YUKI_AT.x, YUKI_AT.z, facing(YUKI_AT, PATHS[2][PATHS[2].length - 1])),
  friend("skye", "Skye the Eagle", "eagle", NEST.x, NEST.z, NEST.yaw),
  friend("gus", "Gus the Goat", "goat", GUS_AT.x, GUS_AT.z, facing(GUS_AT, STATIONS.gus)),
  friend("lola", "Lola the Llama", "llama", LOLA_AT.x, LOLA_AT.z, facing(LOLA_AT, PATHS[1][0])),
];

function cub(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/**
 * A soft bed of bamboo leaves on Ruby's left, a little behind her, where her
 * cubs curl up once they are all home: on the flat ground of her clearing,
 * off the trail, and in sight of Milo as he walks up to her.
 */
export const CUB_BED = {
  x: RUBY_AT.x + Math.cos(RUBY_YAW) * 2.6 - Math.sin(RUBY_YAW) * 0.8,
  z: RUBY_AT.z - Math.sin(RUBY_YAW) * 2.6 - Math.cos(RUBY_YAW) * 0.8,
  radius: 1.7,
} as const;

/** A place on the bed for each cub, in a ring. */
export const CUB_PLACES: readonly Point2[] = Array.from({ length: 5 }, (_, i) => {
  const angle = 0.3 + (i * Math.PI * 2) / 5;
  return { x: CUB_BED.x + Math.cos(angle) * 0.95, z: CUB_BED.z + Math.sin(angle) * 0.95 };
});

/** Ruby's five cubs, who wandered off to play in five directions. */
export const CUBS: readonly LittleOneSpec[] = [
  cub("ginger", "Ginger", -60, -8),
  cub("nutmeg", "Nutmeg", 64, 21),
  cub("toffee", "Toffee", -30, 64),
  cub("cocoa", "Cocoa", -47, 32),
  cub("fudge", "Fudge", 8.5, -30.5),
];

// ---------------------------------------------------------------------------
// Signpost, balloon
// ---------------------------------------------------------------------------

export const SIGNPOST: Point3 = { x: -3, z: 55, y: terrainHeight(-3, 55) };

/** The balloon comes down on the right, a little way ahead of the chalet. */
export const BALLOON: BalloonSpec = { x: 8.5, z: 51, y: terrainHeight(8.5, 51), radius: 3.4 };

// ---------------------------------------------------------------------------
// Keep-clear zones for procedural scenery
// ---------------------------------------------------------------------------

/** Circles where trees, rocks and bushes must not be, so nothing important is hidden or blocked. */
export function buildClearZones(): ClearZone[] {
  const zones: ClearZone[] = [
    { x: SPAWN.x, z: SPAWN.z, radius: 6.5 },
    { x: HOME.x, z: HOME.z, radius: HOME.radius + 2 },
    { x: SIGNPOST.x, z: SIGNPOST.z, radius: 1.8 },
    { x: BALLOON.x, z: BALLOON.z, radius: BALLOON.radius + 1.8 },
    { x: MUSIC_BOX.x, z: MUSIC_BOX.z, radius: 5.5 },
    { x: CABLE_CAR.bottom.x, z: CABLE_CAR.bottom.z, radius: 3 },
    { x: CABLE_CAR.top.x, z: CABLE_CAR.top.z, radius: 3 },
  ];
  // The camera starts behind Milo, looking over his shoulder: nothing tall may stand in its way, nor right behind it.
  for (const back of [6, 10.5, 14]) {
    zones.push({ x: SPAWN.x - Math.sin(SPAWN.yaw) * back, z: SPAWN.z - Math.cos(SPAWN.yaw) * back, radius: 5.2 });
  }
  for (const key in STATIONS) {
    const station = STATIONS[key as StationId];
    zones.push({ x: station.x, z: station.z, radius: station.inner + 1.5 });
  }
  // The whole sled run is open snow, and so is a strip each side of it.
  for (let along = 0; along <= RUN_TRACK.length; along += 2.5) {
    const pose = poseAt(RUN_TRACK, along);
    zones.push({ x: pose.x, z: pose.z, radius: 7.5 });
  }
  // Nothing tall grows under the cable car's cable.
  for (let i = 0; i < CABIN_PATH.length - 1; i++) {
    const a = CABIN_PATH[i];
    const b = CABIN_PATH[i + 1];
    const span = Math.hypot(b.x - a.x, b.z - a.z);
    for (let s = 0; s <= span; s += 2) {
      zones.push({ x: a.x + ((b.x - a.x) * s) / span, z: a.z + ((b.z - a.z) * s) / span, radius: 4 });
    }
  }
  // The crest of the mountain stays open, to walk along and look out from.
  for (let x = -18; x <= 18; x += 3) zones.push({ x, z: -27 + ((x + 12) / 24) * 2, radius: 7 });
  for (const s of STARS) if (!s.ride) zones.push({ x: s.x, z: s.z, radius: 2.4 });
  for (const g of GEMS) zones.push({ x: g.x, z: g.z, radius: 2 });
  for (const little of CUBS) zones.push({ x: little.x, z: little.z, radius: 2.6 });
  zones.push({ x: CUB_BED.x, z: CUB_BED.z, radius: CUB_BED.radius + 1 });
  for (const k of KITES) zones.push({ x: k.x, z: k.z, radius: 4.5 });
  for (const t of TRAMPOLINES) zones.push({ x: t.x, z: t.z, radius: 4.6 });
  for (const s of STEPS) zones.push({ x: s.x, z: s.z, radius: s.radius + 2.2 });
  for (const c of CHIMES) zones.push({ x: c.x, z: c.z, radius: 2.2 });
  for (let s = -JETTY.length / 2 - 2; s <= JETTY.length / 2; s += 2) {
    zones.push({ x: JETTY.x + JETTY.dirX * s, z: JETTY.z + JETTY.dirZ * s, radius: 3 });
  }
  for (const thing of [CRAG_ROCK, START_GATE, FINISH_ARCH, GROTTO, ...GROTTO_WALLS, NEST_RING, CAIRN, ...CABLE_STATIONS, ...CABLE_TOWERS, ...FORK_MARKERS]) {
    zones.push({ x: thing.x, z: thing.z, radius: thing.radius + 2 });
  }
  // In front of the climbing face, where Milo climbs and Gus watches, is open ground.
  zones.push({ x: CLIMBING_WALL.x + FACE_X * 4, z: CLIMBING_WALL.z + FACE_Z * 4, radius: 5 });
  // The lambs' meadow and its fence, and the bamboo grove, which grows its own bamboo.
  zones.push({ x: MEADOW_FIELD.x, z: MEADOW_FIELD.z, radius: MEADOW_FIELD.radius + 2.5 });
  zones.push({ x: GROVE.x, z: GROVE.z, radius: GROVE.radius + 1 });
  // The lake and its shore.
  zones.push({ x: LAKE.x, z: LAKE.z, radius: LAKE.radius + 2 });
  return zones;
}
