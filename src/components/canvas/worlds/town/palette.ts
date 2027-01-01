/**
 * The colours of Builder's Town: a fresh spring morning on a green island
 * where a new town is going up. A soft blue sky over green grass, pale paving
 * on the streets and the square, packed brown earth on the quarry and the
 * yards, a heap of pale sand behind the quarry, and the builders' own bright
 * colours on everything they bring: safety yellow, orange and brick red.
 */
import type { BlockColour } from "@/game/logic/craneStack";
import { surfaces } from "../../lib/surfaces";

export const SKY = {
  top: "#5aa6ea",
  middle: "#b2dbf6",
  horizon: "#eaf4f8",
  sun: "#fff4d6",
} as const;

export const LIGHT = {
  sun: "#fff2d6",
  skyBounce: "#d6e8ff",
  // The grass throws a little green back up.
  groundBounce: "#c6dc9a",
} as const;

export const GROUND = {
  /** Fresh, light grass by the building work, and deeper, greener grass out in the meadows away from it. */
  grass: "#86c95a",
  grassDeep: "#66b84e",
  /** Shade on the grass: deeper and a little cooler. */
  grassShade: "#5a9a62",
  /** The streets, the square and the digger's bay: pale paving, and the ground under it. */
  paving: "#dcd6cb",
  /** The quarry and the yards: packed brown earth, darker where the wheels have pressed it. */
  dirt: "#a98463",
  dirtDark: "#9a7757",
  /** Footpaths of beaten earth. */
  path: "#d4b585",
  /** The border along them. */
  pathBorder: "#ab8453",
  /** The builders' sand, heaped up into the hill behind the quarry. */
  sand: "#ead7ae",
  /** The muddy edge of the pond and the stream, and the pond's bed under its water. */
  bank: "#a99a72",
  pondBed: "#5fa79b",
  /** The beach round the island. */
  shore: "#f2e2b6",
  wetShore: "#dccb98",
  seaBed: "#3a9bd2",
} as const;

export const WATER = {
  shallow: "#86dcdc",
  deep: "#3497d6",
  foam: "#ffffff",
} as const;

/** The builders' colours: safety yellow for the machines, orange for the cones and the warnings, and the red of new brick. */
export const SITE = {
  yellow: "#f2b705",
  orange: "#f07c1e",
  brick: "#b4432f",
} as const;

/** What the town is built of: grey concrete, warm timber and steel painted blue, each with a darker shade of itself for the sides away from the sun. */
export const CONCRETE = { light: "#cdc8bf", dark: "#a8a297" } as const;
export const TIMBER = { light: "#d9a868", dark: "#b8864e" } as const;
export const STEEL = { light: "#4f7fb8", dark: "#3b6396" } as const;

/**
 * The streets and the square: cool grey tarmac edged with concrete kerbs and
 * a white line just inside each, the square's pale slabs with darker joints
 * between them, and the yellow the builders mark out each game's ground in.
 */
export const ROAD = {
  tarmac: "#8c93a3",
  kerb: CONCRETE.light,
  line: "#f7f5ee",
  paving: GROUND.paving,
  joint: "#c7bfb0",
  mark: SITE.yellow,
} as const;

/** The greens of the trees' crowns: darker than the grass, so each tree stands out against it. */
export const LEAVES = ["#3f9447", "#2e8155", "#579a35"] as const;

/** The bushes: greens of their own, and the flowers on those in bloom. */
export const BUSHES = {
  greens: ["#50a043", "#3f8e55", "#7a9c40"],
  flowers: ["#f58fb0", "#fff3e6", "#ffd84d"],
} as const;

/** Grey stones, each a shade of its own between these two. */
export const ROCKS = { light: "#bdb8ae", dark: "#958f86" } as const;

/** Tufts of long grass, a little apart from the grass they grow in. */
export const TUFTS = ["#7dc24e", "#69b048", "#93cc58"] as const;

/** A traffic cone: orange with a white band round it, on a dark rubber foot. */
export const CONE = { body: SITE.orange, band: "#fbfaf5", foot: "#3b3f46" } as const;

/** Spare pipes: steel blue, orange plastic and concrete, all dark inside. */
export const PIPES = { colours: [STEEL.light, SITE.orange, CONCRETE.dark], inside: "#2e3138" } as const;

/** New bricks, in three shades of the builders' brick red, so each brick in a stack shows. */
export const BRICKS = ["#b9574a", SITE.brick, "#9c3a2a"] as const;

/**
 * The half-built houses: a dark hole where each door will hang, boarded across in new pale
 * timber (paler than the scaffold planks, so the two never read as one), concrete lintels and
 * slabs, a timber porch, and here and there a paler brick in the walls.
 */
export const BRICKWORK = { hole: "#3b342e", board: "#e6c591", lintel: CONCRETE.light, slab: CONCRETE.dark, porch: TIMBER.dark, pale: "#cf7362" } as const;

/** Scaffolding: grey steel tubes and timber planks. */
export const SCAFFOLD = { pole: "#9aa3ad", plank: TIMBER.light } as const;

/** The site hut: steel-blue walls under a darker roof, a yellow door, pale windows, standing on timber sleepers. */
export const CABIN = { wall: STEEL.light, shade: STEEL.dark, roof: "#5d6470", door: SITE.yellow, window: "#cfe9f5", sleeper: TIMBER.dark } as const;

/** The digger's shed: concrete under an orange roof, its doorway framed in yellow, dark inside, with a grey shutter rolled up. */
export const SHED = { wall: CONCRETE.light, shade: CONCRETE.dark, roof: SITE.orange, frame: SITE.yellow, shutter: "#c3c8cf", inside: "#8f8578", floor: "#a59c8e", shelf: "#9b7650", bucket: SITE.orange } as const;

/** Bea's lodge and dam: mud packed round sticks of two browns, with a dark doorway. */
export const STICKS = { mud: "#7b5a3c", light: "#9b7650", dark: "#6e5034", door: "#2f241a" } as const;

/** The fountain: a brick wall under a concrete coping, round water, and a concrete column and bowl in the middle. */
export const BASIN = { coping: CONCRETE.light, wall: SITE.brick, foot: BRICKS[2], water: "#5fc0e2", column: CONCRETE.dark } as const;

/**
 * The digger: safety yellow all over, on dark rubber tracks run round grey wheels and under a dark grey
 * frame. In its open cab, a dark seat, dark levers topped with red knobs and a grey steel floor; light grey
 * pins and rams on its arm, an orange beacon on its roof, grey teeth on its bucket and dark steel inside it.
 */
export const DIGGER = {
  body: SITE.yellow,
  track: "#2f3238",
  wheel: "#8d939b",
  frame: "#4a4f57",
  floor: "#6b7079",
  seat: "#3b3f46",
  lever: "#26282d",
  knob: "#d8342c",
  pin: "#c9ccd1",
  beacon: SITE.orange,
  teeth: "#9aa0a8",
  inside: "#5b6068",
} as const;

/** The machines: safety yellow with a darker shade, clear glass, orange pegs and dark weights, standing on concrete pads. */
export const MACHINE = { steel: SITE.yellow, shade: "#c98f00", glass: "#9fd3ea", pad: CONCRETE.light, peg: SITE.orange, weight: "#3b3f46" } as const;

/** The fences and bollards on the new road: yellow posts with orange and white rails, on dark feet. */
export const BARRIER = { post: SITE.yellow, rail: SITE.orange, band: CONE.band, foot: CONE.foot } as const;

/** The bouncy cushion: an orange side under a pale top, with a darker seam between them. */
export const PADDING = { side: SITE.orange, top: "#ffe28a", seam: "#d9661a" } as const;

/** The road bridge: a concrete slab under tarmac with white edge lines, steel railings and yellow hand rails. */
export const DECK = { slab: CONCRETE.dark, top: ROAD.tarmac, line: ROAD.line, rail: STEEL.light, handrail: SITE.yellow } as const;

// ---------------------------------------------------------------------------
// The pieces of the building games
// ---------------------------------------------------------------------------

/** The builders' sand as it is dug and tipped: pale on top of a heap, deeper at its foot. */
export const SANDS = { light: "#f6e6bd", shade: "#dcc088" } as const;

/**
 * The truck that carries the sand away, and the little one on the weighbridge: a bright blue with a darker
 * shade, pale glass and lamps, a grey bed, dark tyres on light hubs. The boxes on its bed are new timber
 * with a darker rim.
 */
export const LORRY = { body: "#3d7fd0", shade: "#2f62a8", glass: "#cfe9f5", bed: "#8d939b", tyre: "#2f3238", hub: "#c9ccd1", lamp: "#fff3c4", crate: "#e6c591", rim: "#b98a50" } as const;

/** A number board: dark ink on a pale board in an orange rim, on a light grey mast. */
export const SIGNS = { board: "#fbfaf5", ink: "#2f3238", rim: SITE.orange, mast: "#c9ccd1" } as const;

/** The crane's building blocks, in the five colours the rules name them by, each with a deeper tone of itself for its bands and hollows. */
export const BLOCKS: Readonly<Record<BlockColour, { readonly main: string; readonly shade: string }>> = {
  red: { main: "#d8343c", shade: "#aa2630" },
  yellow: { main: "#ffd83a", shade: "#dcae14" },
  blue: { main: "#3a82e0", shade: "#2b62b2" },
  green: { main: "#3fae58", shade: "#2c8743" },
  orange: { main: "#f78a1c", shade: "#cc680c" },
};

/**
 * Round the crane: pale squares on the earth where the blocks wait, a concrete pad edged in yellow where
 * they are built up, and the plan itself, a pale sheet in a timber frame with a timber shelf.
 */
export const PLAN = { yard: "#cfc3ad", pad: CONCRETE.light, edge: SITE.yellow, sheet: "#eaf0f4", frame: TIMBER.dark, shelf: TIMBER.light } as const;

/** A ditch across the new road: wet mud, deeper at its edges, water down its middle, between boards of new pale timber. */
export const DITCHES = { mud: "#6a4c33", deep: "#4e3723", water: "#5fc0e2", edge: BRICKWORK.board } as const;

/** The planks that bridge the ditches: new timber in two tones step by step, darker down their sides, with dark notches and dark ink. */
export const PLANKS = { light: "#f0d096", dark: "#d9b06c", side: "#a97c45", notch: "#4a3220", ink: "#3b2a18" } as const;

/** The measuring rod: red and white by turns. */
export const ROD = { red: "#d8342c", white: "#fbfaf5" } as const;

/** On the weighbridge: light steel pans on dark hangers, dark iron blocks with a lighter line round their middle, and a sack of brown cloth tied with cord. */
export const WEIGH = { pan: "#c3c8cf", hanger: MACHINE.weight, block: "#5b6068", line: "#9aa0a8", sack: "#b8935c", tie: "#6a4a28" } as const;

/**
 * The barrel ramp's pieces: a timber board with darker lips, a bright blue barrel with darker bands and ends
 * in quarters of white and dark blue, the yellow cart on dark wheels, white marks on the earth, and a pale
 * gauge with dark numbers beside the notches.
 */
export const ROLL = {
  board: TIMBER.light,
  lip: TIMBER.dark,
  drum: LORRY.body,
  band: LORRY.shade,
  capLight: "#fbfaf5",
  capDark: "#2c4a72",
  cart: SITE.yellow,
  cartShade: MACHINE.shade,
  wheel: "#2f3238",
  hub: "#c9ccd1",
  mark: "#f7f5ee",
  gauge: "#fbfaf5",
  ink: "#2f3238",
} as const;

/**
 * The pipe yard's pieces: orange pipes with darker collars on concrete slabs (gold for the slab that is lit
 * to help), dark windows along the pipes that turn blue when the water runs, a white frame for the tile the
 * keys are on, a steel-blue tap with a red wheel, and the fountain's pale spray.
 */
export const PIPEWORK = {
  slab: CONCRETE.light,
  lit: "#ffc928",
  pipe: SITE.orange,
  collar: "#c8600f",
  window: PIPES.inside,
  water: "#2f9be8",
  cursor: "#ffffff",
  tap: STEEL.light,
  wheel: "#d8342c",
  spray: "#e4f6fc",
  sprayFoot: "#a9e2f2",
} as const;

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  wood: [TIMBER.light, TIMBER.dark, BRICKWORK.board, STICKS.light, STICKS.dark, PLANKS.light, PLANKS.dark, PLANKS.side, LORRY.rim],
  stone: [CONCRETE.light, CONCRETE.dark],
  brick: [SITE.brick, BRICKS, BRICKWORK.pale],
  cover: WEIGH.sack,
  metal: [
    SITE.yellow, SITE.orange, MACHINE.shade, STEEL.light, STEEL.dark, SCAFFOLD.pole, CABIN.roof, SHED.shutter, DIGGER.wheel, DIGGER.frame, DIGGER.floor, DIGGER.teeth, LORRY.body,
    LORRY.shade, LORRY.hub,
  ],
  sand: [SANDS.light, SANDS.shade],
  earth: [STICKS.mud, DITCHES.mud, DITCHES.deep],
  lamp: LORRY.lamp,
});
