/**
 * What stops Milo among the landmarks of Turbo Canyon: plain drums and
 * blocks, one or a few for each thing that stands on the map, each inside the
 * round of ground the map keeps clear for it. They are worked out here, away
 * from the drawing, so that tests can walk round every one of them. A kart is
 * not stopped by these: its own rules know the same rounds (see
 * canyonDriving). The podium, the ramp and the bouncy tyres bring their own
 * solids (see Props). The scattered cacti, palms and crags get a post each
 * here too; the boulders are domes of their own (see the canyon's index).
 */
import {
  BAY_POSTS,
  BAY_SIGNS,
  GANTRY_POSTS,
  GARAGE_HOUSE,
  GIANT_CACTUS,
  HAY_WALL,
  HOME,
  HOUSES,
  KIT_DEN,
  MAILBOXES,
  MESAS,
  NPCS,
  POST,
  ROCK_ARCH,
  TYRE_WALLS,
} from "@/game/world/canyon/layout";
import { CACTUS_SIZE, CRAG_SIZE, getScenery, PALM_SIZE } from "@/game/world/canyon/scenery";
import { terrainHeight } from "@/game/world/canyon/terrain";
import { beside, block, drum, FOOT, rooted as rootedOn, type Place, type Solid } from "../../lib/solids";
import { BAY_BOARD, BAY_POST_SIZE, GANTRY_SIZE, HAY_BALE, TYRE_STACK } from "./furniture";
import { CARAVAN_SIZE, DEN_SIZE, GARAGE_SIZE, HOUSE_SIZE, MAILBOX_SIZE, POST_SIZE } from "./landmarks";

export { FOOT, type Solid };

/** Where the kits' den stands: its burrow looks the way Juno looks, towards whoever comes to see her. */
export const DEN_PLACE: Place = {
  x: KIT_DEN.x,
  y: terrainHeight(KIT_DEN.x, KIT_DEN.z),
  z: KIT_DEN.z,
  yaw: NPCS.find((friend) => friend.id === "juno")!.yaw,
};

/** A building on a round terrace: the terrace is a low step up, and the walls are a block on it. */
function building(of: string, place: Place, terrace: number, step: number, halfWide: number, halfDeep: number, top: number): Solid[] {
  return [drum(of, place, terrace, step), block(of, place, 0, 0, halfWide, halfDeep, top)];
}

/** The village: every house and mailbox, the post office, the garage with the things in front of it, and Milo's caravan. */
function village(): Solid[] {
  const garage = GARAGE_SIZE;
  const caravan = CARAVAN_SIZE;
  return [
    ...HOUSES.flatMap((house) => building(house.id, house, HOUSE_SIZE.terrace, HOUSE_SIZE.step, HOUSE_SIZE.half, HOUSE_SIZE.half, HOUSE_SIZE.step + HOUSE_SIZE.wall)),
    ...MAILBOXES.map((box) => drum(`mailbox-${box.point}`, box, 0.2, MAILBOX_SIZE.height)),
    // The post office's walls go up past its roof to the top of its parapet.
    ...building("post-office", POST, POST_SIZE.terrace, POST_SIZE.step, POST_SIZE.half, POST_SIZE.half, POST_SIZE.step + POST_SIZE.wall + 0.26),
    ...building("garage", GARAGE_HOUSE, garage.apron, garage.step, garage.halfWidth, garage.halfDepth, garage.step + garage.wall),
    // In front of the garage's doorway: the tool chest, the oil drum beside it and the old tyre against the wall.
    block("garage", GARAGE_HOUSE, -1, garage.halfDepth + 0.23, 0.35, 0.21, garage.step + 0.85),
    drum("garage", beside(GARAGE_HOUSE, -1.8, garage.halfDepth + 0.27), 0.24, garage.step + 0.8),
    drum("garage", beside(GARAGE_HOUSE, 1.8, garage.halfDepth + 0.2), 0.3, garage.step + 0.72),
    // The caravan: its body down to the sand, its tow bar, the step under its door, the two poles of its awning and its potted cactus.
    block("caravan", HOME, 0, 0, caravan.halfLength, caravan.halfWidth, caravan.top),
    block("caravan", HOME, caravan.halfLength + 0.38, 0, 0.38, 0.3, 0.62),
    block("caravan", HOME, -0.7, caravan.halfWidth + 0.2, 0.3, 0.15, 0.35),
    ...[-1, 1].map((end) => drum("caravan", beside(HOME, end * 1.2, 1.97), 0.06, 1.86)),
    drum("caravan", beside(HOME, -1.45, 1.3), 0.18, 0.62),
  ];
}

/** Beside the track: the gantry's posts, the hay bales, the signs and posts of the car park and the stacks of tyres. */
function trackside(): Solid[] {
  return [
    ...GANTRY_POSTS.map((post, i) => drum(`gantry-post-${i}`, post, GANTRY_SIZE.post, GANTRY_SIZE.height)),
    ...HAY_WALL.map((bale, i) => block(`hay-bale-${i}`, bale, 0, 0, HAY_BALE.length / 2, HAY_BALE.depth / 2, HAY_BALE.height)),
    ...BAY_SIGNS.map((sign) => drum(`bay-sign-${sign.bay}`, sign, 0.14, BAY_BOARD.middle + BAY_BOARD.height / 2)),
    ...BAY_POSTS.map((post, i) => drum(`bay-post-${i}`, post, BAY_POST_SIZE.radius, BAY_POST_SIZE.height)),
    ...TYRE_WALLS.map((stack, i) => drum(`tyre-stack-${i}`, stack, TYRE_STACK.radius, TYRE_STACK.height)),
  ];
}

/** How wide and how high each leg of the rock arch is solid: the upright part of it, below where it leans in over the road. */
const ARCH_LEG = { radius: 1.5, height: 5 } as const;

/** The rocks: the legs of the arch, the mesas, the mound of the kits' den, and the trunk of the giant cactus with them. */
function rocks(): Solid[] {
  return [
    // Each leg stands on the slope of a bank: it is solid from the height of the road up.
    ...ROCK_ARCH.feet.map((foot, i) => drum(`arch-leg-${i}`, { x: foot.x, y: ROCK_ARCH.y, z: foot.z }, ARCH_LEG.radius, ARCH_LEG.height)),
    // A mesa's foot is uneven, and it stands on the shore, which falls away under it.
    ...MESAS.map((mesa) => drum(mesa.id, mesa, mesa.radius * 0.9, mesa.height, mesa.height * 0.1 + FOOT)),
    drum("den", DEN_PLACE, DEN_SIZE.mound - 0.05, 0.45),
    drum("giant-cactus", GIANT_CACTUS, GIANT_CACTUS.radius * 0.95, 5),
  ];
}

/** Everything that stops Milo among the canyon's landmarks. */
export function buildSolids(): Solid[] {
  return [...village(), ...trackside(), ...rocks()];
}

/** How wide a crag is at the height of Milo's middle, as a share of its foot: it steps in as it rises. */
const CRAG_AT_MILO = 0.9;
/** A post on the canyon's sloping ground: its foot goes down past the lowest ground anywhere under it. */
const rooted = (of: string, at: { x: number; y: number; z: number }, radius: number, height: number) => rootedOn(of, at, radius, height, terrainHeight);

/**
 * A post for every cactus and palm, as thick as its trunk and as tall as it
 * is drawn, and one for every crag, as wide as the rock at Milo's middle.
 * Each stands just where the round that stops a kart there does.
 */
export function buildScenerySolids(): Solid[] {
  const { cacti, palms, crags } = getScenery();
  return [
    ...cacti.map((cactus, i) => rooted(`cactus-${i}`, cactus, CACTUS_SIZE[cactus.kind].trunk * cactus.scale, CACTUS_SIZE[cactus.kind].height * cactus.scale)),
    ...palms.map((palm, i) => rooted(`palm-${i}`, palm, PALM_SIZE.trunk * palm.scale, PALM_SIZE.height * palm.scale)),
    ...crags.map((crag, i) => rooted(`crag-${i}`, crag, CRAG_AT_MILO * CRAG_SIZE.reach * crag.scale, CRAG_SIZE.height * crag.scale * crag.squash)),
  ];
}
