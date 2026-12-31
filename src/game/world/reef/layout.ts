/**
 * Everything hand-placed on Sparkle Reef, resolved against the sea floor:
 * stars, gems, the sunken ship, table corals, bubble vents, shells that sing,
 * animal friends, wandering baby seahorses and the landmarks they drift to.
 */
import { ahead } from "../looking";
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
  Species,
  StarSpec,
  StepSpec,
  TreasureSpec,
} from "../types";
import { HILLS, KELP_FOREST, LANDS, PATHS, RIDGE, SHIP_BED, SPAWN, STATIONS, type StationId } from "./sites";
import { coastRadius, terrainHeight } from "./terrain";

// ---------------------------------------------------------------------------
// Things to climb: table corals and the giant clam
// ---------------------------------------------------------------------------

/** How much higher each table coral is than the one before: too tall a step on dry land, an easy, floaty hop under the sea. */
const TABLE_RISE = 1.7;

/**
 * Four table corals in a curve south-west of the submarine, each a hop higher
 * than the last, like a staircase. Milo sinks so slowly that landing on the
 * next one is easy, and a star waits on the highest.
 */
export const TABLE_CORALS: readonly StepSpec[] = Array.from({ length: 4 }, (_, i) => {
  const angle = -0.2 - i * 0.7;
  const x = -24 + Math.cos(angle) * 5;
  const z = 62 + Math.sin(angle) * 5;
  return { id: `reef-table-${i + 1}`, x, z, y: terrainHeight(x, z), radius: 1.5, height: TABLE_RISE * (i + 1) };
});

/**
 * The giant clam, east of Simon: as wide as Milo's submarine and wide open,
 * with a pearl as big as a beach ball inside. Its shell is low enough to hop
 * onto from anywhere round it.
 */
export const GIANT_CLAM: StepSpec = { id: "reef-giant-clam", x: 40, z: 28, y: terrainHeight(40, 28), radius: 2, height: 0.9 };

/** Everything round that Milo can stand on: the table corals, then the giant clam. */
export const STEPS: readonly StepSpec[] = [...TABLE_CORALS, GIANT_CLAM];

// ---------------------------------------------------------------------------
// The sunken ship
// ---------------------------------------------------------------------------

/**
 * The sunken ship, in the middle of the reef. It lies level on its bed of
 * sand with its bow to the west and its stern to the east, so a child coming
 * up the trail from the submarine sees the whole ship side on. Distances
 * along it are measured from its middle, towards the stern.
 */
export const SHIP = {
  x: 3,
  z: -12.5,
  y: SHIP_BED.height,
  /** The stern points east. */
  yaw: Math.PI / 2,
  dirX: 1,
  dirZ: 0,
  /** Half the width of the decks. */
  halfBeam: 2.4,
  /** The tip of the bow. */
  bow: -9,
  /** The main deck runs from here... */
  deckFrom: -6,
  /** ...to here, where the higher deck at the stern begins... */
  deckTo: 3.5,
  /** ...and the stern ends here. */
  sternTo: 8,
  /** How high the main deck is above the sand. */
  deckHeight: 3,
  /** How high the deck at the stern is: one easy hop up from the main deck. */
  sternHeight: 4.4,
} as const;

function deck(id: string, from: number, to: number, height: number): BridgeSpec {
  return {
    id,
    x: SHIP.x + ((from + to) / 2) * SHIP.dirX,
    z: SHIP.z + ((from + to) / 2) * SHIP.dirZ,
    dirX: SHIP.dirX,
    dirZ: SHIP.dirZ,
    yaw: SHIP.yaw,
    length: to - from,
    width: SHIP.halfBeam * 2,
    startHeight: SHIP.y + height,
    endHeight: SHIP.y + height,
    arch: 0,
  };
}

/** The main deck: flat boards to walk on, as high as a table coral. */
export const SHIP_DECK: BridgeSpec = deck("reef-ship-deck", SHIP.deckFrom, SHIP.deckTo, SHIP.deckHeight);

/** The deck at the stern, where the ship's wheel stands. */
export const STERN_DECK: BridgeSpec = deck("reef-ship-stern", SHIP.deckTo, SHIP.sternTo, SHIP.sternHeight);

/** How far south of the ship's side the gangplank comes down onto the sand. */
const GANGPLANK_REACH = 6.4;

/**
 * The gangplank: a wide board from the sand south of the ship up to the main
 * deck. Milo can swim up onto the ship from anywhere, but a child who has not
 * found that out yet can simply walk aboard.
 */
export const GANGPLANK: BridgeSpec = (() => {
  const head = SHIP.z + SHIP.halfBeam;
  const foot = head + GANGPLANK_REACH;
  return {
    id: "reef-ship-gangplank",
    x: SHIP.x,
    z: (head + foot) / 2,
    // From its foot on the sand, north, up to the deck.
    dirX: 0,
    dirZ: -1,
    yaw: Math.PI,
    length: GANGPLANK_REACH,
    width: 1.8,
    startHeight: terrainHeight(SHIP.x, foot),
    endHeight: SHIP.y + SHIP.deckHeight,
    arch: 0,
  };
})();

/** Everything flat that Milo can stand on: the two decks of the ship and its gangplank. */
export const BRIDGES: readonly BridgeSpec[] = [SHIP_DECK, STERN_DECK, GANGPLANK];

export interface MastSpec extends Point3 {
  radius: number;
  /** How high its top is above the sand. */
  height: number;
  /** How high the lookout's basket is. */
  nest: number;
}

/** The ship's mast, still standing: it reaches up towards the light, with a star at its top. */
export const MAST: MastSpec = { x: SHIP.x - 1.5, z: SHIP.z, y: SHIP.y, radius: 0.3, height: 9.2, nest: 7.5 };

/** Height of a table coral's top, the clam's shell or a deck at a point, or -Infinity where there is only sand. */
export function propHeight(x: number, z: number): number {
  return propHeightAt(STEPS, BRIDGES, x, z);
}

/** Height of the surface Milo would stand on at a point: the sand, a coral, the clam or a deck. */
export function supportHeight(x: number, z: number): number {
  return Math.max(terrainHeight(x, z), propHeight(x, z));
}

// ---------------------------------------------------------------------------
// Bubble vents
// ---------------------------------------------------------------------------

function vent(id: string, x: number, z: number): BouncerSpec {
  return { id, x, z, y: terrainHeight(x, z), capRadius: 1.3, capHeight: 0.5, bounceSpeed: 12.5 };
}

/**
 * Bubble vents: low rings of rock where warm bubbles stream up out of the
 * sand. Stepping onto one sends Milo up through the water as high as a tree.
 */
export const VENTS: readonly BouncerSpec[] = [
  vent("vent-home", -10, 59),
  vent("vent-west", -36, 19),
  vent("vent-east", 54, 24),
  vent("vent-north", 24, -38),
];

/** How far above a vent its star hangs: out of reach of a jump, right in the way of anyone riding the bubbles. */
const VENT_STAR_LIFT = 5.4;

// ---------------------------------------------------------------------------
// Hoops that show the way up
// ---------------------------------------------------------------------------

/** A hoop of woven sea grass that hangs in the water. Nothing holds Milo back from swimming through it. */
export interface RingSpec extends Point3 {
  id: string;
  /** How wide the opening is, from its middle to its rim. */
  radius: number;
}

/** How high above the sand the first star to swim up to floats: twice as high as a jump goes. */
export const SWIM_HEIGHT = 7.2;

/**
 * Three hoops over the main trail, each further along and higher than the
 * one before, and the star just beyond the last. They show, without a word,
 * that under the sea there is a way up.
 */
export const RINGS: readonly RingSpec[] = [2.3, 4, 5.7].map((hover, i) => {
  const z = 38 - i * 2.7;
  // The trail drifts a little to the east as it goes north.
  const x = 0.5 + i * 0.15;
  return { id: `reef-ring-${i + 1}`, x, z, y: terrainHeight(x, z) + hover, radius: 1.25 };
});

// ---------------------------------------------------------------------------
// Shells that sing
// ---------------------------------------------------------------------------

/** The arc the singing shells lie on: open to the south, where Milo comes from. */
export const CHIME_ARC = { x: STATIONS.chimes.x, z: STATIONS.chimes.z + 1.5, radius: 4.5 } as const;

/**
 * Eight flat scallop shells set into the sand, each singing one note higher
 * than the one to its west and glowing as Milo walks over it. Every shell is
 * turned to fan out from the middle of the arc, its hinge towards the star
 * there, so together they spread like one big fan.
 */
export const CHIMES: readonly ChimeSpec[] = Array.from({ length: 8 }, (_, note) => {
  const angle = Math.PI - (note * Math.PI) / 7;
  const x = CHIME_ARC.x + Math.cos(angle) * CHIME_ARC.radius;
  const z = CHIME_ARC.z - Math.sin(angle) * CHIME_ARC.radius;
  // A shell fans out along its own +z; this turn points that straight away from the middle.
  const yaw = Math.atan2(Math.cos(angle), -Math.sin(angle));
  return { id: `reef-shell-${note + 1}`, x, z, y: terrainHeight(x, z), radius: 0.8, note, yaw };
});

/** The music box stands on the open side of the arc, so Milo sees the shells light up behind it as it plays. */
export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, CHIME_ARC.x, CHIME_ARC.z + 1.5, 0, "By the singing shells.");

// ---------------------------------------------------------------------------
// Landmarks
// ---------------------------------------------------------------------------

/** Something that stands on the reef and takes up a round patch of sand. */
export interface LandmarkSpec extends Point3 {
  yaw: number;
  /** How far it reaches from its middle, on the ground. */
  radius: number;
}

/** A landmark tall enough to get in the camera's way. */
export interface TallLandmarkSpec extends LandmarkSpec {
  height: number;
}

function landmark(x: number, z: number, radius: number, yaw: number): LandmarkSpec {
  return { x, z, y: terrainHeight(x, z), yaw, radius };
}

export interface NurserySpec extends Point3 {
  radius: number;
}

/** Simon's nursery: a round bed of soft sea grass beside him, with a little coral cradle for each of his babies. */
export const NURSERY: NurserySpec = (() => {
  const x = STATIONS.simon.x + 2.4;
  const z = STATIONS.simon.z + 0.9;
  return { x, z, y: terrainHeight(x, z), radius: 2 };
})();

/** Opal's den: a snug dome of stones beside her, with a round doorway. She has laid shells all round it. */
export const DEN: TallLandmarkSpec = { ...landmark(STATIONS.opal.x + 4.4, STATIONS.opal.z - 3.3, 1.4, -0.6), height: 1.7 };

/** How far south of a host's station the middle of their play mat lies. */
const MAT_AHEAD = 1.6;

/**
 * The finish flag of Della's races, beside her play mat on the side away from
 * the trails. Its cloth flies out along its own +x, so its checks face along
 * its own z: it is turned to show them to the play mat, with the cloth flying
 * out on the side away from Della.
 */
export const FINISH_FLAG: TallLandmarkSpec = (() => {
  const della = STATIONS.della;
  const x = della.x - 3.8;
  const z = della.z - 3;
  const toMat = Math.atan2(della.x - x, della.z + MAT_AHEAD - z);
  return { ...landmark(x, z, 0.7, toMat + Math.PI), height: 2.6 };
})();

/** A big old anchor, dropped long ago, leaning in the sand between the trails east of the ship. */
export const ANCHOR: LandmarkSpec = landmark(27, 4, 1.5, 0.9);

/**
 * A treasure chest and, beside it, an old diving helmet as tall as Milo:
 * somebody came looking for treasure once, and left in a hurry.
 */
export const CHEST: LandmarkSpec = landmark(-26.2, 24, 1.3, 0.7);
export const HELMET: LandmarkSpec = landmark(-21.2, 24.8, 1.2, -0.4);

/** A big round coral, grooved like a walnut. */
export interface BrainCoralSpec extends Point3 {
  id: string;
  radius: number;
  /** How tall it stands. */
  height: number;
  yaw: number;
}

function brainCoral(id: string, x: number, z: number, radius: number, height: number, yaw: number): BrainCoralSpec {
  return { id, x, z, y: terrainHeight(x, z), radius, height, yaw };
}

/** The middle of the four brain corals. */
const CORALS_MIDDLE: Point2 = { x: -57, z: -5 };

/** Four big brain corals north of Otis, huddled round a gem. */
export const BRAIN_CORALS: readonly BrainCoralSpec[] = [
  brainCoral("brain-coral-south-west", CORALS_MIDDLE.x - 2.4, CORALS_MIDDLE.z + 2.3, 1.05, 1.7, 0.4),
  brainCoral("brain-coral-south-east", CORALS_MIDDLE.x + 2.4, CORALS_MIDDLE.z + 2.1, 0.9, 1.4, 1.9),
  brainCoral("brain-coral-north-east", CORALS_MIDDLE.x + 2.2, CORALS_MIDDLE.z - 2.5, 1.1, 1.9, 3.1),
  brainCoral("brain-coral-north-west", CORALS_MIDDLE.x - 2.2, CORALS_MIDDLE.z - 2.2, 0.85, 1.35, 4.4),
];

/** One of the two legs of the stone arch. */
export interface PillarSpec extends Point3 {
  id: string;
  radius: number;
}

/**
 * The stone arch, east of Della: two legs of rock with a span across the top,
 * tall and wide enough to swim through. A star hangs under it. The way
 * through faces the trail from Della to Polly, where Milo first sees it.
 */
export const ARCH = (() => {
  const x = 50;
  const z = -31;
  const [, trailBend] = PATHS[10];
  /** From the arch towards the trail it is seen from. */
  const through = Math.atan2(trailBend.x - x, trailBend.z - z);
  return {
    x,
    z,
    y: terrainHeight(x, z),
    /** Turns the arch so that the way through it points along this direction. */
    yaw: through,
    /** From the middle of one leg to the middle of the other. */
    span: 6,
    pillarRadius: 1.2,
    /** How high the underside of the span is above the sand. */
    height: 7.6,
    /** How thick the span is. */
    thickness: 1.4,
  } as const;
})();

/** The two legs of the arch, one on each side of the way through. */
export const ARCH_PILLARS: readonly PillarSpec[] = [-1, 1].map((side) => {
  // Across the way through.
  const x = ARCH.x + Math.cos(ARCH.yaw) * (ARCH.span / 2) * side;
  const z = ARCH.z - Math.sin(ARCH.yaw) * (ARCH.span / 2) * side;
  return { id: side < 0 ? "arch-pillar-west" : "arch-pillar-east", x, z, y: terrainHeight(x, z), radius: ARCH.pillarRadius };
});

/** How high above the sand the star under the arch hangs: no jump reaches it, and the stone is well above it. */
const ARCH_STAR_HEIGHT = 5.8;

/** A sea anemone as tall as Milo's submarine, waving its soft arms. It tickles and never stings. */
export interface GiantAnemoneSpec extends Point3 {
  id: string;
  radius: number;
  height: number;
  yaw: number;
  /** Which of the anemone colours it wears. */
  tint: number;
}

/** The garden of giant anemones, north-east of Della, at the end of the trail. */
export const GARDEN = { x: 43, z: -43, radius: 3.4, anemones: 5 } as const;

/**
 * Five giant anemones round a star. They stand evenly round the garden, with
 * the widest gap where the trail arrives, so the way in is plain to see.
 */
export const GIANT_ANEMONES: readonly GiantAnemoneSpec[] = (() => {
  const trailEnd = PATHS[11][PATHS[11].length - 1];
  const wayIn = Math.atan2(trailEnd.z - GARDEN.z, trailEnd.x - GARDEN.x);
  return Array.from({ length: GARDEN.anemones }, (_, i) => {
    const angle = wayIn + ((i + 0.5) / GARDEN.anemones) * Math.PI * 2;
    const x = GARDEN.x + Math.cos(angle) * GARDEN.radius;
    const z = GARDEN.z + Math.sin(angle) * GARDEN.radius;
    return { id: `giant-anemone-${i + 1}`, x, z, y: terrainHeight(x, z), radius: 0.75, height: 2.2 + ((i * 3) % 5) * 0.25, yaw: angle * 1.7, tint: i };
  });
})();

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hover: number, hint: string): StarSpec {
  return { id, x, z, y: supportHeight(x, z) + hover, hint };
}

/** A star high above a bubble vent. */
function ventStar(id: string, index: number, hint: string): StarSpec {
  const v = VENTS[index];
  return { id, x: v.x, z: v.z, y: v.y + v.capHeight + VENT_STAR_LIFT, hint };
}

/** A star on the sand near the edge of the reef, in a direction given in degrees (0 = east, 90 = south), still well above the deep. */
function edgeStar(id: string, degrees: number, hint: string): StarSpec {
  const angle = (degrees * Math.PI) / 180;
  const reach = coastRadius(angle) * 0.86;
  return star(id, Math.cos(angle) * reach, Math.sin(angle) * reach, 1.2, hint);
}

const topTable = TABLE_CORALS[TABLE_CORALS.length - 1];
const [sandyMound, farMound] = HILLS;
const ridgeTop = PATHS[PATHS.length - 1][PATHS[PATHS.length - 1].length - 1];

/** The twenty stars of Sparkle Reef. The first one is right in front of Milo's submarine. */
export const STARS: readonly StarSpec[] = [
  star("reef-star-submarine", ...ahead(LANDS, 7), 1.2, "Right in front of Milo's submarine."),
  ventStar("reef-star-vent", 0, "High above the bubble vent by the submarine."),
  star("reef-star-mound", sandyMound.x, sandyMound.z, 1.4, "On top of the sandy mound, near the seahorse nursery."),
  edgeStar("reef-star-south", 88, "On the sandy edge behind the submarine."),
  star("reef-star-shells", CHIME_ARC.x, CHIME_ARC.z, 1.2, "In the middle of the singing shells."),
  star("reef-star-rings", 0.9, 30, SWIM_HEIGHT, "High over the trail. Swim up through the hoops!"),
  star("reef-star-tables", topTable.x, topTable.z, 1.2, "On top of the table corals. Hop up, up, up!"),
  star("reef-star-jellies", -52, 28, 8.4, "High up among the jellyfish, not far from Otis. Swim up!"),
  star("reef-star-pearl", GIANT_CLAM.x, GIANT_CLAM.z, 1.6, "Over the giant clam's pearl. Hop onto the clam!"),
  ventStar("reef-star-vent-east", 2, "High above the bubble vent near the giant clam."),
  edgeStar("reef-star-east", -3, "Where the sand ends, past Polly the Pufferfish."),
  edgeStar("reef-star-west", 176, "Where the sand ends, past Otis the Otter."),
  { id: "reef-star-mast", x: MAST.x, z: MAST.z, y: MAST.y + MAST.height + 1.2, hint: "At the top of the ship's mast. Swim up!" },
  star("reef-star-arch", ARCH.x, ARCH.z, ARCH_STAR_HEIGHT, "Under the stone arch, past Della. Swim up!"),
  star("reef-star-ridge", ridgeTop.x, ridgeTop.z, 1.3, "On top of the coral ridge, where the trail ends."),
  star("reef-star-kelp", KELP_FOREST.x, KELP_FOREST.z, 7.6, "High in the middle of the kelp forest. Swim up!"),
  edgeStar("reef-star-north", 278, "Where the sand ends, far past Opal's garden."),
  star("reef-star-garden", GARDEN.x, GARDEN.z, 1.2, "Among the giant anemones, past Della."),
  ventStar("reef-star-vent-west", 1, "High above the bubble vent near Otis."),
  ventStar("reef-star-vent-north", 3, "High above the bubble vent near Della."),
];

// ---------------------------------------------------------------------------
// The gem hunt
// ---------------------------------------------------------------------------

const gem = (id: string, x: number, z: number, hint: string) => hideGem(supportHeight, id, x, z, hint);

/** Milo's house here is a little submarine, resting on the sand. */
export const HOME: HomeSpec = {
  x: 6.5,
  z: 61,
  y: terrainHeight(6.5, 61),
  /** The hatch faces the spawn point. */
  yaw: Math.atan2(SPAWN.x - 6.5, SPAWN.z - 61),
  radius: 2.6,
};

/** Eight rainbow gems, each tucked away somewhere with a name a child can remember. */
export const GEMS: readonly TreasureSpec[] = [
  gem("reef-gem-submarine", 10.3, 61.8, "Behind Milo's submarine."),
  gem("reef-gem-corals", CORALS_MIDDLE.x, CORALS_MIDDLE.z, "In the middle of the big brain corals, near Otis."),
  gem("reef-gem-chest", (CHEST.x + HELMET.x) / 2 + 0.1, (CHEST.z + HELMET.z) / 2, "Between the treasure chest and the old helmet."),
  gem("reef-gem-deck", STERN_DECK.x - 0.6, SHIP.z, "On the deck of the sunken ship, by the wheel."),
  gem("reef-gem-ridge", -48, -54, "Behind the coral ridge, at the edge of the reef."),
  gem("reef-gem-anchor", ANCHOR.x + 2.3, ANCHOR.z + 1.8, "Behind the big anchor."),
  gem("reef-gem-nursery", NURSERY.x + 1.6, NURSERY.z + 2.6, "Beside the seahorse nursery."),
  gem("reef-gem-garden", STATIONS.opal.x - 0.5, STATIONS.opal.z - 8.6, "At the back of Opal's garden."),
];

// ---------------------------------------------------------------------------
// The helping job
// ---------------------------------------------------------------------------

const clam = (id: string, x: number, z: number, hint: string) => jobSpot(terrainHeight, id, x, z, hint);

/**
 * Six sleepy clams, shut tight on the sand. Milo wakes each one with a gentle
 * tap: it yawns open and shows the shining pearl it has been keeping warm.
 */
export const CLAMS: readonly JobSpotSpec[] = [
  clam("reef-clam-chest", -30.5, 21, "Near the treasure chest."),
  clam("reef-clam-corals", -50.6, -6.4, "Next to the big brain corals."),
  clam("reef-clam-mound", farMound.x + 0.6, farMound.z + 0.4, "On top of the sandy hill, far behind Della."),
  clam("reef-clam-simon", 12, 28, "Near Simon."),
  clam("reef-clam-sandy", 26, 44, "At the foot of the sandy mound."),
  clam("reef-clam-kelp", -21.5, -18.5, "Just outside the kelp forest."),
];

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

type ReefNpcId = Exclude<StationId, "home" | "chimes" | "simon">;

/** A friend who hosts a game waits at the back of their play mat, looking across it. */
function host(id: ReefNpcId, name: string, species: Species): NpcSpec {
  const station = STATIONS[id];
  const z = station.z - 1.9;
  const stageZ = station.z + MAT_AHEAD;
  return {
    id,
    name,
    species,
    x: station.x,
    z,
    y: terrainHeight(station.x, z),
    yaw: 0,
    stage: { x: station.x, z: stageZ, y: terrainHeight(station.x, stageZ) },
  };
}

/** Simon waits where the trail reaches his clearing, with the nursery beside him. */
const SIMON: NpcSpec = (() => {
  const x = STATIONS.simon.x - 1.3;
  const z = STATIONS.simon.z - 0.5;
  const trailEnd = PATHS[7][PATHS[7].length - 1];
  return {
    id: "simon",
    name: "Simon the Seahorse",
    species: "seahorse",
    x,
    z,
    y: terrainHeight(x, z),
    yaw: Math.atan2(trailEnd.x - x, trailEnd.z - z),
  };
})();

/** The five reef friends. All but Simon wait behind a play mat. */
export const NPCS: readonly NpcSpec[] = [
  SIMON,
  host("otis", "Otis the Otter", "otter"),
  host("opal", "Opal the Octopus", "octopus"),
  host("della", "Della the Dolphin", "dolphin"),
  host("polly", "Polly the Pufferfish", "pufferfish"),
];

function seahorse(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/** A cradle in the nursery for each baby seahorse, in a ring. */
export const NURSERY_PLACES: readonly Point2[] = Array.from({ length: 5 }, (_, i) => {
  const angle = 0.5 + (i * Math.PI * 2) / 5;
  return { x: NURSERY.x + Math.cos(angle) * 1.2, z: NURSERY.z + Math.sin(angle) * 1.2 };
});

/** Simon's five babies, who drifted off in five directions. */
export const SEAHORSES: readonly LittleOneSpec[] = [
  seahorse("fizz", "Fizz", SHIP.x + SHIP.bow - 2.4, SHIP.z + 1.8),
  seahorse("curly", "Curly", STATIONS.chimes.x + 7.4, STATIONS.chimes.z - 3),
  seahorse("wiggle", "Wiggle", GIANT_CLAM.x + 3.6, GIANT_CLAM.z + 2.6),
  seahorse("twirl", "Twirl", GARDEN.x + 3, GARDEN.z - 2),
  seahorse("swish", "Swish", KELP_FOREST.x + 5.2, KELP_FOREST.z + 3.6),
];

// ---------------------------------------------------------------------------
// Signpost, balloon
// ---------------------------------------------------------------------------

export const SIGNPOST: Point3 = { x: -2.6, z: 54.6, y: terrainHeight(-2.6, 54.6) };

/** The balloon comes down on the right, a little way ahead of the submarine. */
export const BALLOON: BalloonSpec = { x: 7, z: 52, y: terrainHeight(7, 52), radius: 3.4 };

// ---------------------------------------------------------------------------
// Keep-clear zones for procedural scenery
// ---------------------------------------------------------------------------

/** Circles where corals, kelp and rocks must not be, so nothing important is hidden or blocked. */
export function buildClearZones(): ClearZone[] {
  const zones: ClearZone[] = [
    { x: SPAWN.x, z: SPAWN.z, radius: 6.5 },
    { x: HOME.x, z: HOME.z, radius: 4.8 },
    { x: SIGNPOST.x, z: SIGNPOST.z, radius: 1.8 },
    { x: BALLOON.x, z: BALLOON.z, radius: 5.2 },
    { x: NURSERY.x, z: NURSERY.z, radius: NURSERY.radius + 1.6 },
    { x: CORALS_MIDDLE.x, z: CORALS_MIDDLE.z, radius: 4.8 },
    { x: GARDEN.x, z: GARDEN.z, radius: GARDEN.radius + 1 },
    { x: ARCH.x, z: ARCH.z, radius: ARCH.span / 2 + ARCH.pillarRadius + 1.6 },
    // The clearing in the middle of the kelp forest, and the way into it.
    { x: KELP_FOREST.x, z: KELP_FOREST.z, radius: KELP_FOREST.clearing },
  ];
  // The whole ship has open sand all round it, from the tip of its bow to its stern.
  for (let along = SHIP.bow; along <= SHIP.sternTo + 0.5; along += 2) {
    zones.push({ x: SHIP.x + along * SHIP.dirX, z: SHIP.z + along * SHIP.dirZ, radius: SHIP.halfBeam + 3.2 });
  }
  // So has the gangplank, and the sand at its foot.
  for (let s = -GANGPLANK.length / 2 - 2; s <= GANGPLANK.length / 2; s += 2) {
    zones.push({ x: GANGPLANK.x + GANGPLANK.dirX * s, z: GANGPLANK.z + GANGPLANK.dirZ * s, radius: 3.2 });
  }
  // The camera starts behind Milo, looking over his shoulder: nothing tall may stand in its way,
  // nor right behind it.
  for (const back of [6, 10.5, 14]) {
    zones.push({ x: SPAWN.x - Math.sin(SPAWN.yaw) * back, z: SPAWN.z - Math.cos(SPAWN.yaw) * back, radius: 5.2 });
  }
  for (const key in STATIONS) {
    const station = STATIONS[key as StationId];
    zones.push({ x: station.x, z: station.z, radius: station.inner + 1.5 });
  }
  for (const s of STARS) zones.push({ x: s.x, z: s.z, radius: 2.4 });
  for (const g of GEMS) zones.push({ x: g.x, z: g.z, radius: 2 });
  for (const little of SEAHORSES) zones.push({ x: little.x, z: little.z, radius: 2.6 });
  // Every sleepy clam has open sand all round it.
  for (const c of CLAMS) zones.push({ x: c.x, z: c.z, radius: 3.8 });
  // Open sand around everything Milo jumps on, so a child can see the way up.
  for (const v of VENTS) zones.push({ x: v.x, z: v.z, radius: 4.6 });
  for (const s of STEPS) zones.push({ x: s.x, z: s.z, radius: s.radius + 2.2 });
  // Nothing grows up through a hoop.
  for (const r of RINGS) zones.push({ x: r.x, z: r.z, radius: r.radius + 1 });
  for (const thing of [DEN, FINISH_FLAG, ANCHOR, CHEST, HELMET]) zones.push({ x: thing.x, z: thing.z, radius: thing.radius + 1.5 });
  for (const b of [...BRAIN_CORALS, ...ARCH_PILLARS]) zones.push({ x: b.x, z: b.z, radius: b.radius + 1.4 });
  for (const a of GIANT_ANEMONES) zones.push({ x: a.x, z: a.z, radius: a.radius + 1.5 });
  for (const hill of HILLS) zones.push({ x: hill.x, z: hill.z, radius: 4 });
  // The top of the coral ridge stays open, to walk along and look out from.
  for (const p of RIDGE.line) zones.push({ x: p.x, z: p.z, radius: 2.4 });
  return zones;
}
