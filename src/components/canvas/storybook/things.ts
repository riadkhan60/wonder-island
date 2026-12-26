/**
 * How everything that can stand in a picture of the storybook is made: the
 * islands' own models, each by the name `game/storybook/things.ts` has for it.
 * What an island paints as it plants it, a tree or a coral, gets one of that
 * island's own colours here.
 */
import * as THREE from "three";
import type { THINGS, Thing } from "@/game/storybook/things";
import { STAGE_SHELL } from "@/game/world/funfair/layout";
import { STAGE_SITE } from "@/game/world/funfair/sites";
import type { BouncerSpec, StepSpec, WorldId } from "@/game/world/types";
import { buildCake, buildPhotoCamera } from "../chapter/partyThings";
import { at, merge, type Vec3 } from "../lib/geometry";
import { buildPole as buildPinwheelPole, buildWheel as buildPinwheel } from "../world/pinwheelModel";
import * as airfieldBuildings from "../worlds/airfield/buildings";
import { buildCrate as buildFreight } from "../worlds/airfield/cargo";
import * as airfieldGrowing from "../worlds/airfield/growing";
import { buildHangar as buildPlaneHangar } from "../worlds/airfield/hangar";
import * as airfieldPaint from "../worlds/airfield/palette";
import { buildPlane, buildPropeller, PROPELLER } from "../worlds/airfield/planes";
import { buildPostParcel } from "../worlds/airfield/postPieces";
import { buildTent } from "../worlds/airfield/tents";
import { buildPole as buildSockPole, buildSock, SOCK_AT } from "../worlds/airfield/wind";
import * as beach from "../worlds/beach/models";
import * as beachPaint from "../worlds/beach/palette";
import * as canyonFurniture from "../worlds/canyon/furniture";
import { buildKart, buildWheel as buildKartWheel, KART_WHEELS } from "../worlds/canyon/karts";
import * as canyonLandmarks from "../worlds/canyon/landmarks";
import * as canyon from "../worlds/canyon/models";
import * as canyonPaint from "../worlds/canyon/palette";
import * as canyonPieces from "../worlds/canyon/pieces";
import * as castleBuildings from "../worlds/castle/castleModels";
import * as castle from "../worlds/castle/models";
import * as castlePaint from "../worlds/castle/palette";
import * as castlePark from "../worlds/castle/parkModels";
import { buildLantern } from "../worlds/city/beamPieces";
import * as cityBuildings from "../worlds/city/buildings";
import { buildBoardCog } from "../worlds/city/gearPieces";
import * as cityGrowth from "../worlds/city/growth";
import { buildHome as buildCopperPot } from "../worlds/city/homes";
import * as cityPaint from "../worlds/city/palette";
import { buildKey, buildRacer, KEY_AT } from "../worlds/city/racers";
import { buildRobot, buildRobotKey, buildWheel as buildRobotWheel, KEY_SEAT, WHEELS, type RobotId } from "../worlds/city/robots";
import { buildBattery } from "../worlds/city/sparkPieces";
import { buildCoil, buildLamp, buildReel } from "../worlds/city/street";
import * as forest from "../worlds/forest/models";
import * as forestPaint from "../worlds/forest/palette";
import * as funfairGrowing from "../worlds/funfair/growing";
import { stood, together, type Built } from "../worlds/funfair/kit";
import * as funfair from "../worlds/funfair/landmarks";
import * as funfairPaint from "../worlds/funfair/palette";
import { buildCar } from "../worlds/funfair/pieces";
import * as fairTurning from "../worlds/funfair/turning";
import * as gardenLandmarks from "../worlds/garden/landmarks";
import * as garden from "../worlds/garden/models";
import * as gardenPaint from "../worlds/garden/palette";
import * as gardenPieces from "../worlds/garden/pieces";
import { buildBoat } from "../worlds/harbour/boats";
import { buildBuoy } from "../worlds/harbour/gamePieces";
import * as harbourLandmarks from "../worlds/harbour/landmarks";
import * as harbour from "../worlds/harbour/models";
import * as harbourPaint from "../worlds/harbour/palette";
import * as jungle from "../worlds/jungle/models";
import * as junglePaint from "../worlds/jungle/palette";
import * as meadow from "../worlds/meadow/models";
import * as meadowPaint from "../worlds/meadow/palette";
import * as moon from "../worlds/moon/models";
import * as moonPaint from "../worlds/moon/palette";
import { buildLamb, buildSled } from "../worlds/peaks/creatures";
import * as peaks from "../worlds/peaks/models";
import * as peaksPaint from "../worlds/peaks/palette";
import * as railwayLandmarks from "../worlds/railway/landmarks";
import * as railway from "../worlds/railway/models";
import * as railwayPaint from "../worlds/railway/palette";
import { buildAxle, buildCoach, buildEngine, buildParcel, buildRods, ENGINE_SIZE } from "../worlds/railway/train";
import * as reefCreatures from "../worlds/reef/creatures";
import * as reefLandmarks from "../worlds/reef/landmarks";
import * as reef from "../worlds/reef/models";
import * as reefPaint from "../worlds/reef/palette";
import * as savanna from "../worlds/savanna/models";
import * as savannaPaint from "../worlds/savanna/palette";
import * as snow from "../worlds/snow/models";
import * as snowPaint from "../worlds/snow/palette";
import { buildDigger, placeArm } from "../worlds/town/digger";
import * as townLandmarks from "../worlds/town/landmarks";
import * as town from "../worlds/town/models";
import * as townPaint from "../worlds/town/palette";
import * as townPieces from "../worlds/town/pieces";
import { buildCraneCab, buildCraneMast } from "../worlds/town/works";
import * as valley from "../worlds/valley/models";
import * as valleyPaint from "../worlds/valley/palette";

const box = new THREE.Box3();

type Geo = THREE.BufferGeometry;
type Make = () => Geo;
type Table = { readonly [W in WorldId]: { readonly [N in keyof (typeof THINGS)[W]]: Make } };

/** Lays a colour over whatever of a model takes one, as an island does where it plants it; it is a part of the model from then on. */
export function dye(geometry: Geo, tint: string): Geo {
  const { color, traits } = geometry.attributes as Record<"color" | "traits", THREE.BufferAttribute>;
  const { r, g, b } = new THREE.Color(tint);
  for (let i = 0; i < color.count; i++) {
    const share = traits.getX(i);
    if (!share) continue;
    const mixed = (own: number, to: number) => own * (1 + (to - 1) * share);
    color.setXYZ(i, mixed(color.getX(i), r), mixed(color.getY(i), g), mixed(color.getZ(i), b));
    traits.setX(i, 0);
  }
  return geometry;
}

const dyed = (make: Make, tint: string): Make => () => dye(make(), tint);
/** A thing of the fair, with its lamps lit. */
const lit = (make: () => Built): Make => () => {
  const { solid, glow } = make();
  return merge([...solid, ...glow]);
};
/** A step or a bouncer of a size, where its place does not matter. */
const step = (radius: number, height: number): StepSpec => ({ id: "", x: 0, y: 0, z: 0, radius, height });
const bouncer = (capRadius: number, capHeight: number): BouncerSpec => ({ id: "", x: 0, y: 0, z: 0, capRadius, capHeight, bounceSpeed: 0 });
/** Something modelled round its middle, or hanging, set down on the ground. */
const setDown = (make: Make): Make => () => {
  const geometry = make();
  box.setFromBufferAttribute(geometry.attributes.position as THREE.BufferAttribute);
  return geometry.translate(0, -box.min.y, 0);
};
const nowhere = { id: "", x: 0, y: 0, z: 0, yaw: 0 } as const;

const flowerOf = (kind: Parameters<typeof garden.buildFlowerHead>[0], tall: number, tint: string): Make => () =>
  merge([garden.buildStem().scale(1, tall, 1), dye(garden.buildFlowerHead(kind), tint).translate(0, tall, 0)]);

/** The digger with its arm up and its bucket curled. */
function digger(): Geo {
  const { body, arm, bucket, tracks } = buildDigger();
  const [arms, buckets] = [new THREE.Matrix4(), new THREE.Matrix4()];
  placeArm({ lift: 0.75, tip: 1.2 }, arms, buckets);
  return merge([body, tracks, arm.applyMatrix4(arms), bucket.applyMatrix4(buckets)]);
}

/** The tower crane, not quite so long in the arm as the one in the town. */
function crane(): Geo {
  const top = new THREE.Box3().setFromBufferAttribute(buildCraneMast().attributes.position as THREE.BufferAttribute).max.y;
  return merge([buildCraneMast(), ...[buildCraneCab(), townPieces.buildJib().scale(1, 1, 0.45)].map((part) => at(part, { p: [0, top, 0], r: [0, 0.9, 0] }))]);
}

function engine(paints: railwayPaint.EnginePaint): Geo {
  const { axles, wheel } = ENGINE_SIZE;
  return merge([buildEngine(paints), buildRods().translate(0, wheel, 0), ...axles.map((z) => buildAxle().translate(0, wheel, z))]);
}

function kart(): Geo {
  const wheels = (Object.keys(KART_WHEELS) as (keyof typeof KART_WHEELS)[]).flatMap((which) => {
    const { x, z, radius } = KART_WHEELS[which];
    return [-1, 1].map((side) => buildKartWheel(which).scale(side, 1, side).translate(side * x, radius, z));
  });
  return merge([buildKart("milo"), ...wheels]);
}

const robot = (id: RobotId) => (): Geo =>
  merge([buildRobot(id), ...WHEELS.map(({ x, y, z }) => buildRobotWheel().translate(x, y, z)), buildRobotKey().translate(KEY_SEAT.x, KEY_SEAT.y, KEY_SEAT.z)]);

/** The big wheel with a cabin in each of its four colours. */
function bigWheel(): Geo {
  const { hub, reach } = funfair.WHEELWORK;
  const cabins = fairTurning.CABIN_TINTS.map((tint, i) => {
    const angle = (i * Math.PI) / 2;
    return dye(lit(fairTurning.buildCabin)(), tint).translate(Math.sin(angle) * reach, hub - Math.cos(angle) * reach, 0);
  });
  return merge([lit(funfair.buildWheelStand)(), lit(fairTurning.buildRim)().translate(0, hub, 0), ...cabins]);
}

/** The carousel with four of its ponies. */
function carousel(): Geo {
  const { reach, back } = { reach: 3.25, back: 1.35 };
  const ponies = [0, 1, 2, 3].map((i) => {
    const angle = 0.6 + (i * Math.PI) / 2;
    const pony = dye(fairTurning.buildPony(), fairTurning.RIDER_TINTS[(i * 2) % fairTurning.RIDER_TINTS.length]);
    return at(pony, { p: [Math.sin(angle) * reach, back, Math.cos(angle) * reach], r: [0, angle - Math.PI / 2, 0] });
  });
  return merge([lit(fairTurning.buildCarouselTop)(), ...ponies]);
}

/** The stage with the petals of its shell. */
const stage = (): Geo => {
  const shell = STAGE_SHELL.map((panel, i) => stood(funfair.buildShellPanel(i), { x: panel.x - STAGE_SITE.x, y: 0, z: panel.z - STAGE_SITE.z, yaw: panel.yaw }));
  return at(lit(() => together(funfair.buildStage(), ...shell))(), { r: [0, -STAGE_SHELL[Math.floor(STAGE_SHELL.length / 2)].yaw, 0] });
};

const windmill = (tower: Geo, sails: Geo, hub: Vec3) => merge([tower, at(sails, { p: hub, r: [0, 0, 0.5] })]);

/** One of a small flower in each of its island's colours, close together, for by itself it would be lost in a picture, and all looking a little up at whoever looks at them. */
const posy = (make: Make, tints: readonly string[]): Make => () => {
  const wide = 0.42 * box.setFromBufferAttribute(make().attributes.position as THREE.BufferAttribute).max.y;
  return merge(
    tints.map((tint, i) => {
      const [x, z] = [Math.sin(i * 2.4) * wide * Math.sqrt(i), Math.cos(i * 2.4) * wide * Math.sqrt(i)];
      return at(at(dye(make(), tint), { r: [0, i * 1.7, 0], s: [1.5, i % 2 ? 0.8 : 1, 1.5] }), { p: [x, 0, z], r: [0.75, 0, -x * 0.4] });
    }),
  );
};

const BUILD: Table = {
  forest: {
    house: forest.buildHouse,
    mushroom: () => forest.buildBounceMushroom(bouncer(1.1, 1.2)),
    stump: () => forest.buildStump(step(0.95, 0.8)),
    roundTree: dyed(forest.buildRoundTree, forestPaint.CANOPY[0]),
    cloudTree: dyed(forest.buildCloudTree, forestPaint.CANOPY[4]),
    pine: dyed(forest.buildPineTree, forestPaint.CANOPY[3]),
    toadstool: dyed(forest.buildToadstool, forestPaint.TOADSTOOL[0]),
    flower: posy(forest.buildFlower, forestPaint.FLOWER.slice(1, 5)),
    bush: dyed(forest.buildBush, forestPaint.BUSH[1]),
    rock: dyed(forest.buildRock, forestPaint.ROCK.light),
    reeds: forest.buildReeds,
  },
  snow: {
    igloo: snow.buildIgloo,
    snowman: () => snow.buildSnowman(0),
    snowmanInHat: () => snow.buildSnowman(1),
    snowmanInWool: () => snow.buildSnowman(2),
    pine: snow.buildPine,
    tallPine: snow.buildTallPine,
    frostTree: dyed(snow.buildFrostTree, snowPaint.FROST[1]),
    crystals: dyed(snow.buildCrystals, snowPaint.CRYSTAL[0]),
    rock: dyed(snow.buildRock, snowPaint.ROCK.light),
    iceBlock: () => snow.buildIceStep(step(0.95, 1)),
    tube: () => snow.buildSnowTube(bouncer(1.15, 0.6)),
  },
  beach: {
    tallPalm: dyed(beach.buildTallPalm, beachPaint.FRONDS[0]),
    bentPalm: dyed(beach.buildBentPalm, beachPaint.FRONDS[1]),
    fanPalm: dyed(beach.buildFanPalm, beachPaint.FRONDS[2]),
    hut: beach.buildBeachHut,
    lighthouse: () => beach.buildLighthouse(1.6),
    sandcastle: () => beach.buildSandcastle(step(0.8, 1)),
    ball: setDown(() => beach.buildBeachBall(bouncer(1, 1.6))),
    parasol: () => beach.buildParasol(0),
    rowboat: () => beach.buildRowboat({ ...nowhere, length: 3.2, width: 1.4 }),
    sailboat: dyed(beach.buildSailboat, beachPaint.SAILS[2]),
    rock: dyed(beach.buildRock, "#d9c6a8"),
  },
  meadow: {
    maple: dyed(() => meadow.buildMaple("broad"), meadowPaint.MAPLES[1]),
    tallMaple: dyed(() => meadow.buildMaple("tall"), meadowPaint.MAPLES[0]),
    youngMaple: dyed(() => meadow.buildMaple("young"), meadowPaint.MAPLES[2]),
    appleTree: meadow.buildAppleTree,
    pumpkin: dyed(meadow.buildSmallPumpkin, meadowPaint.PUMPKINS[0]),
    giantPumpkin: dyed(meadow.buildGiantPumpkin, meadowPaint.PUMPKINS[0]),
    bale: meadow.buildBale,
    hayStack: () => meadow.buildHayStack(step(0.95, 1.6)),
    leafPile: () => meadow.buildLeafPile(bouncer(1.15, 0.8)),
    windmill: () => windmill(meadow.buildWindmill(1.7), meadow.buildWindmillSails(), meadow.windmillHub(1.7)),
    scarecrow: meadow.buildScarecrow,
    house: meadow.buildPumpkinHouse,
    cart: () => meadow.buildPumpkinCart({ ...nowhere, length: 2.8, width: 1.5 }),
  },
  valley: {
    palm: dyed(() => valley.buildTree("palm"), valleyPaint.TREES[0]),
    cycad: dyed(() => valley.buildTree("cycad"), valleyPaint.TREES[1]),
    pine: dyed(() => valley.buildTree("pine"), valleyPaint.TREES[2]),
    fern: dyed(valley.buildSmallFern, "#6cc65c"),
    giantFern: valley.buildGiantFern,
    egg: dyed(valley.buildGiantEgg, valleyPaint.GIANT_EGG.spots[0]),
    boulder: dyed(valley.buildBoulder, valleyPaint.BOULDER.tints[0]),
    house: valley.buildEggHouse,
    nest: () => valley.buildNest(1.2),
    arch: () => valley.buildArch({ ...nowhere, span: 3.4, height: 3, legRadius: 0.6 }),
    pillar: () => valley.buildPillar(step(0.8, 1.6)),
    reeds: valley.buildReeds,
    flower: posy(valley.buildFlower, valleyPaint.FLOWERS),
  },
  savanna: {
    baobab: () => savanna.buildBaobab({ trunkRadius: 1.6, reach: 5, height: 8.5 }, savannaPaint.TREES[0]),
    acacia: dyed(() => savanna.buildTree("acacia"), savannaPaint.TREES[0]),
    palm: dyed(() => savanna.buildTree("palm"), savannaPaint.TREES[2]),
    bush: dyed(savanna.buildBush, savannaPaint.BUSHES[1]),
    tallGrass: dyed(savanna.buildTallGrass, savannaPaint.TUFTS[0]),
    hut: savanna.buildHut,
    mudPool: () => savanna.buildMudPool(1.6),
    termites: () => savanna.buildTermiteTower({ ...nowhere, radius: 1.05, height: 3, tint: 0 }),
    drum: () => savanna.buildDrum(bouncer(1.1, 1)),
    rocks: () => savanna.buildRockPile(step(0.95, 1.2)),
    flower: posy(savanna.buildFlower, savannaPaint.FLOWERS),
  },
  jungle: {
    tree: dyed(() => jungle.buildTree("canopy"), junglePaint.TREES[0]),
    palm: dyed(() => jungle.buildTree("palm"), junglePaint.TREES[1]),
    banana: dyed(() => jungle.buildTree("banana"), junglePaint.TREES[1]),
    kapok: () => jungle.buildKapok({ ...nowhere, trunkRadius: 1.4, reach: 6, height: 11 }),
    fern: dyed(jungle.buildFern, junglePaint.FERNS[0]),
    leaves: dyed(jungle.buildLeafClump, junglePaint.BUSHES[1]),
    bigFlower: () => jungle.buildBigFlower(bouncer(1.15, 1), 0),
    boulder: () => jungle.buildMossyBoulder({ ...nowhere, radius: 1.05, height: 1.9 }),
    hut: jungle.buildHut,
    warmPool: () => jungle.buildWarmPool(1.8),
    stump: () => jungle.buildStump(step(0.95, 0.8)),
  },
  moon: {
    rocket: moon.buildRocketHome,
    picnic: moon.buildPicnic,
    flag: moon.buildFlag,
    telescope: () => moon.buildTelescope({ ...nowhere, radius: 0.7, height: 2.2 }),
    buggy: moon.buildBuggy,
    dish: moon.buildDish,
    spoon: moon.buildSpoon,
    crystal: () => moon.buildGiantCrystal({ ...nowhere, radius: 0.8, height: 3, tint: 1 }),
    spire: dyed(() => moon.buildSpire("crystal"), moonPaint.CRYSTALS[2]),
    rock: dyed(moon.buildRock, "#c3c6e2"),
    stone: () => moon.buildStandingStone({ ...nowhere, radius: 0.7, height: 2.6 }),
    trampoline: () => moon.buildTrampoline(bouncer(1.2, 0.8)),
    earth: moon.buildEarth,
    planet: moon.buildPlanet,
  },
  reef: {
    // Seen from its side: it is a good deal longer than wide.
    ship: () => at(reefLandmarks.buildShip(), { r: [0, 1.15, 0] }),
    submarine: reefLandmarks.buildSubmarine,
    tableCoral: () => reefLandmarks.buildTableCoral(step(1.5, 1.4), 0),
    clam: () => reefLandmarks.buildGiantClam(step(2, 0.9)),
    arch: reefLandmarks.buildArch,
    anchor: reefLandmarks.buildAnchor,
    chest: reefLandmarks.buildChest,
    helmet: reefLandmarks.buildHelmet,
    brainCoral: () => reefLandmarks.buildBrainCoral({ ...nowhere, radius: 1.05, height: 1.5 }, 0),
    anemone: dyed(reefLandmarks.buildGiantAnemone, reefPaint.ANEMONE_TINTS[2]),
    den: reefLandmarks.buildDen,
    flag: reefLandmarks.buildFinishFlag,
    nursery: reefLandmarks.buildNursery,
    branchCoral: dyed(() => reef.buildCoral("branch"), reefPaint.CORALS[0]),
    fanCoral: dyed(() => reef.buildCoral("fan"), reefPaint.CORALS[2]),
    tubeCoral: dyed(() => reef.buildCoral("tube"), reefPaint.CORALS[1]),
    kelp: dyed(reef.buildKelp, "#7fbf5a"),
    seaGrass: dyed(reef.buildSeaGrass, "#6fcf8c"),
    shell: dyed(reef.buildShell, reefPaint.SHELLS[0]),
    starfish: dyed(reef.buildStarfish, "#ff9a5c"),
    jelly: dyed(reef.buildJelly, reefPaint.JELLIES[0]),
    whale: () => at(reefCreatures.buildWhale(), { r: [0, 1.2, 0] }),
    fish: () => at(dye(reefCreatures.buildFish(), reefPaint.FISH[0]), { r: [0, 1.2, 0] }),
  },
  peaks: {
    fir: dyed(() => peaks.buildFir(false), peaksPaint.NEEDLES.fir[0]),
    snowyFir: dyed(() => peaks.buildFir(true), peaksPaint.NEEDLES.fir[1]),
    spruce: dyed(() => peaks.buildSpruce(false), peaksPaint.NEEDLES.spruce[0]),
    birch: dyed(peaks.buildBirch, peaksPaint.NEEDLES.birch[0]),
    bamboo: () => peaks.buildBamboo(7),
    chalet: peaks.buildChalet,
    climbingRock: peaks.buildClimbingRock,
    startGate: peaks.buildStartGate,
    finishArch: peaks.buildFinishArch,
    runFlag: dyed(peaks.buildRunFlag, peaksPaint.FLAGS.red),
    hay: () => peaks.buildHayBale(step(0.9, 0.9)),
    cairn: peaks.buildCairn,
    nest: peaks.buildNest,
    leafBed: peaks.buildLeafBed,
    cabin: peaks.buildCabin,
    bellPost: () => merge([peaks.buildBellPost(), dye(peaks.buildBell(), "#ff8a73").translate(0, peaks.BELL_HANG.y, peaks.BELL_HANG.z)]),
    sled: () => buildSled("milo"),
    lamb: () => buildLamb("blue"),
  },
  canyon: {
    saguaro: dyed(() => canyon.buildSaguaro(2), canyonPaint.CACTUS.greens[0]),
    barrelCactus: dyed(canyon.buildBarrelCactus, canyonPaint.CACTUS.greens[1]),
    pricklyPear: dyed(canyon.buildPricklyPear, canyonPaint.CACTUS.greens[0]),
    palm: canyon.buildPalm,
    house: () => canyonLandmarks.buildHouse("south"),
    mailbox: () => canyonLandmarks.buildMailbox("#4a8fe0"),
    postOffice: canyonLandmarks.buildPostOffice,
    garage: canyonLandmarks.buildGarage,
    caravan: canyonLandmarks.buildCaravan,
    mesa: canyonLandmarks.buildMesa,
    arch: canyonLandmarks.buildRockArch,
    den: canyonLandmarks.buildKitDen,
    gantry: canyonFurniture.buildGantry,
    tyres: dyed(canyonFurniture.buildTyreStack, canyonPaint.TRACK.tyrePaints[0]),
    hay: canyonFurniture.buildHayBale,
    podium: () => canyonFurniture.buildPodiumBlock({ ...step(1, 1.55), id: "podium-1" }),
    kart,
    skittle: canyonPieces.buildSkittle,
    parcel: canyonPieces.buildParcel,
  },
  town: {
    tree: dyed(() => town.buildTree("round"), townPaint.LEAVES[0]),
    tallTree: dyed(() => town.buildTree("tall"), townPaint.LEAVES[1]),
    bush: dyed(() => town.buildBush(true), "#5aa84f"),
    cone: town.buildCone,
    bricks: dyed(town.buildBrickStack, townPaint.BRICKS[0]),
    pipes: dyed(town.buildPipeStack, townPaint.PIPES.colours[1]),
    house: townLandmarks.buildHouse,
    cabin: townLandmarks.buildCabin,
    shed: townLandmarks.buildShed,
    lodge: townLandmarks.buildLodge,
    fountain: townLandmarks.buildFountain,
    digger,
    crane,
    sandPile: townPieces.buildSandPile,
    barrel: setDown(townPieces.buildBarrel),
    truck: () => townPieces.buildTruck(3),
    sack: setDown(townPieces.buildSack),
  },
  railway: {
    oak: dyed(() => railway.buildTree("oak"), railwayPaint.LEAVES[0]),
    poplar: dyed(() => railway.buildTree("poplar"), railwayPaint.LEAVES[1]),
    churn: railway.buildChurn,
    crate: railway.buildCrate,
    sleepers: railway.buildSleeperStack,
    station: railwayLandmarks.buildStation,
    clockTower: railwayLandmarks.buildClockTower,
    engineShed: railwayLandmarks.buildEngineShed,
    signalBox: railwayLandmarks.buildSignalBox,
    waterTower: railwayLandmarks.buildWaterTower,
    tunnel: railwayLandmarks.buildTunnel,
    fernBed: railwayLandmarks.buildFernBed,
    house: railwayLandmarks.buildCarriageHome,
    trunks: () => railwayLandmarks.buildTrunks({ ...step(1, 1.2), id: "railway-trunk-2" }),
    mailbags: () => railwayLandmarks.buildMailbags(bouncer(1.3, 1)),
    engine: () => engine(railwayPaint.ENGINES.milo),
    yellowEngine: () => engine(railwayPaint.ENGINES.marigold),
    blueEngine: () => engine(railwayPaint.ENGINES.bluebell),
    coach: buildCoach,
    parcel: buildParcel,
  },
  harbour: {
    pine: dyed(() => harbour.buildTree("pine"), harbourPaint.LEAVES[1]),
    tree: dyed(() => harbour.buildTree("round"), harbourPaint.LEAVES[2]),
    barrel: () => harbour.buildCargo("barrel"),
    crate: () => harbour.buildCargo("crate"),
    rope: () => harbour.buildCargo("rope"),
    clockTower: harbourLandmarks.buildClockTower,
    shop: harbourLandmarks.buildShop,
    market: harbourLandmarks.buildMarket,
    office: () => harbourLandmarks.buildOffice(0),
    boatyard: harbourLandmarks.buildBoatyard,
    chartRoom: harbourLandmarks.buildChartRoom,
    burrow: harbourLandmarks.buildBurrow,
    crane: harbourLandmarks.buildCrane,
    cottage: () => harbourLandmarks.buildCottage(1),
    house: harbourLandmarks.buildHome,
    beacon: harbourLandmarks.buildBeacon,
    lightship: harbourLandmarks.buildLightship,
    boat: dyed(buildBoat, "#ef6a5a"),
    buoy: buildBuoy,
  },
  garden: {
    daisy: flowerOf("daisy", 6, "#ffffff"),
    tulip: flowerOf("cup", 6, gardenPaint.PETALS[0]),
    bluebell: flowerOf("bell", 6, gardenPaint.PETALS[2]),
    grass: dyed(garden.buildGrassClump, gardenPaint.BLADES[0]),
    reed: garden.buildReed,
    clover: dyed(garden.buildClover, "#7cc46a"),
    teapot: gardenLandmarks.buildTeapot,
    leafHouse: gardenLandmarks.buildLeafHouse,
    nest: gardenLandmarks.buildFluffNest,
    potHouse: () => gardenLandmarks.buildPotHouse(gardenPaint.POT_TRIMS[0]),
    wateringCan: gardenLandmarks.buildWateringCan,
    apple: gardenLandmarks.buildApple,
    cakeTable: gardenPieces.buildCakeTable,
    drum: gardenPieces.buildLeafDrum,
    lilyPad: () => gardenLandmarks.buildLilyPad(step(1.6, 0.4)),
  },
  city: {
    tree: dyed(() => cityGrowth.buildTree("round"), cityPaint.GROWTH.leaves[0]),
    poplar: dyed(() => cityGrowth.buildTree("poplar"), cityPaint.GROWTH.leaves[1]),
    bush: dyed(() => cityGrowth.buildBush(true), cityPaint.GROWTH.bushes[0]),
    gearWorks: cityBuildings.buildGearWorks,
    sortingHouse: cityBuildings.buildSortingHouse,
    workshop: cityBuildings.buildWorkshop,
    tower: cityBuildings.buildTower,
    letterHouse: cityBuildings.buildLetterHouse,
    hangar: cityBuildings.buildHangar,
    house: () => cityBuildings.buildHouse(1, 7, "point"),
    pot: buildCopperPot,
    lamp: () => buildLamp(4),
    tock: robot("tock"),
    tick: robot("tick"),
    reel: () => buildReel(step(1, 1.1)),
    coil: () => buildCoil(bouncer(1.3, 0.75)),
    cog: setDown(() => buildBoardCog(16)),
    lantern: buildLantern,
    racer: () => merge([buildRacer("milo"), buildKey().translate(...KEY_AT)]),
    battery: setDown(buildBattery),
  },
  castle: {
    oak: dyed(() => castle.buildTree("oak"), castlePaint.TREES.oak[0]),
    poplar: dyed(() => castle.buildTree("poplar"), castlePaint.TREES.poplar[0]),
    appleTree: dyed(() => castle.buildTree("apple"), castlePaint.TREES.apple[0]),
    roses: dyed(() => castle.buildBush(true), castlePaint.BUSHES.greens[0]),
    flower: posy(castle.buildFlower, castlePaint.FLOWERS),
    tower: () => castleBuildings.buildTower(0),
    gatehouse: castleBuildings.buildGatehouse,
    hall: castleBuildings.buildHall,
    library: castleBuildings.buildLibrary,
    well: castleBuildings.buildWell,
    armour: castleBuildings.buildArmour,
    pumpkins: castleBuildings.buildKitchenGarden,
    stables: castlePark.buildStables,
    den: castlePark.buildDen,
    house: castlePark.buildHome,
    topiary: () => castlePark.buildTopiary(0),
    gardenArch: () => castlePark.buildGardenArch(1.3),
    barrel: castlePark.buildBarrel,
    hay: castlePark.buildHay,
    books: () => castlePark.buildBookStack({ height: 1.4, radius: 1 }),
    bubbleHoop: castlePark.buildHoop,
  },
  funfair: {
    helter: lit(funfair.buildHelter),
    wheel: bigWheel,
    carousel,
    stage,
    hoopTent: dyed(lit(funfair.buildHoopTent), funfairPaint.PAINT.rose),
    windmill: lit(funfair.buildWindmill),
    hangingHouse: lit(funfair.buildHangingHouse),
    house: lit(funfair.buildMiloTent),
    wagon: lit(() => funfair.buildWagon(0)),
    stall: lit(() => funfair.buildStall("hats")),
    lanternTree: lit(funfair.buildLanternTree),
    lime: dyed(() => funfairGrowing.buildTree("lime"), funfairPaint.LEAVES.lime[0]),
    blossom: dyed(() => funfairGrowing.buildTree("blossom"), funfairPaint.LEAVES.blossom[0]),
    bush: dyed(funfairGrowing.buildBush, funfairPaint.BUSHES[1]),
    drum: () => funfair.buildDrum(step(1.1, 0.9)),
    coasterCar: () => {
      const { solid, glow } = buildCar();
      return at(merge([solid, glow]), { r: [0, 1, 0] });
    },
    cocoaStall: lit(() => funfair.buildStall("cocoa")),
  },
  airfield: {
    tower: airfieldBuildings.buildTower,
    terminal: airfieldBuildings.buildTerminal,
    windmill: () => windmill(airfieldBuildings.buildWindmill(), airfieldBuildings.buildSails(), [0, airfieldBuildings.SAILS.up, airfieldBuildings.SAILS.out]),
    lighthouse: airfieldBuildings.buildLighthouse,
    nestTree: airfieldBuildings.buildNestTree,
    house: airfieldBuildings.buildCabin,
    pine: dyed(() => airfieldGrowing.buildTree("pine"), airfieldPaint.LEAVES.pine[0]),
    oak: dyed(() => airfieldGrowing.buildTree("oak"), airfieldPaint.LEAVES.oak[0]),
    birch: dyed(() => airfieldGrowing.buildTree("birch"), airfieldPaint.LEAVES.birch[0]),
    bush: dyed(airfieldGrowing.buildBush, airfieldPaint.BUSHES[1]),
    tent: () => buildTent("round"),
    hangar: () => at(buildPlaneHangar(0), { r: [0, -Math.PI / 2, 0] }),
    plane: () => merge([buildPlane("milo"), buildPropeller().translate(...PROPELLER.at)]),
    pinwheel: () => merge([buildPinwheelPole(), dye(buildPinwheel(), "#4aa3f0")]),
    windsock: () => merge([buildSockPole(), at(buildSock(), { p: SOCK_AT, r: [0, 1.1, 0] })]),
    crate: setDown(() => buildFreight("rufus")),
    parcel: dyed(buildPostParcel, "#f2574c"),
    cake: lit(buildCake),
    camera: lit(buildPhotoCamera),
  },
};

/** A thing at its size in a picture: its middle over the origin, and the ground it is made for at nought. */
export function buildThing({ world, name, high, up }: Thing): Geo {
  const geometry = (BUILD[world] as Readonly<Record<string, Make>>)[name]();
  box.setFromBufferAttribute(geometry.attributes.position as THREE.BufferAttribute);
  const foot = up > 0 ? box.min.y : 0;
  const size = high / (box.max.y - foot);
  geometry.translate(-(box.min.x + box.max.x) / 2, -foot, -(box.min.z + box.max.z) / 2).scale(size, size, size);
  if (up > 0) geometry.translate(0, up, 0);
  return geometry;
}
