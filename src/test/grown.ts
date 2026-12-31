/**
 * What grows on an island, for tests: its trees and whatever else stands as
 * high, with the shapes they are drawn in and where each of them stands, and
 * how much of a picture each takes up.
 */
import * as THREE from "three";
import { LENS } from "@/components/canvas/lib/materials";
import * as airfieldModels from "@/components/canvas/worlds/airfield/growing";
import * as beachModels from "@/components/canvas/worlds/beach/models";
import * as canyonModels from "@/components/canvas/worlds/canyon/models";
import * as castleModels from "@/components/canvas/worlds/castle/models";
import * as cityModels from "@/components/canvas/worlds/city/growth";
import * as forestModels from "@/components/canvas/worlds/forest/models";
import * as fairModels from "@/components/canvas/worlds/funfair/growing";
import * as gardenModels from "@/components/canvas/worlds/garden/models";
import * as harbourModels from "@/components/canvas/worlds/harbour/models";
import * as jungleModels from "@/components/canvas/worlds/jungle/models";
import * as meadowModels from "@/components/canvas/worlds/meadow/models";
import * as moonModels from "@/components/canvas/worlds/moon/models";
import * as peaksModels from "@/components/canvas/worlds/peaks/models";
import * as railwayModels from "@/components/canvas/worlds/railway/models";
import * as reefModels from "@/components/canvas/worlds/reef/models";
import * as savannaModels from "@/components/canvas/worlds/savanna/models";
import * as snowModels from "@/components/canvas/worlds/snow/models";
import * as townModels from "@/components/canvas/worlds/town/models";
import * as valleyModels from "@/components/canvas/worlds/valley/models";
import { viewAngle } from "@/game/config/player";
import { getScenery as airfield } from "@/game/world/airfield/scenery";
import { getScenery as beach } from "@/game/world/beach/scenery";
import { getScenery as canyon } from "@/game/world/canyon/scenery";
import { getScenery as castle } from "@/game/world/castle/scenery";
import { getScenery as city } from "@/game/world/city/scenery";
import { getScenery as forest } from "@/game/world/forest/scenery";
import { getScenery as funfair } from "@/game/world/funfair/scenery";
import { getScenery as garden } from "@/game/world/garden/scenery";
import { getScenery as harbour } from "@/game/world/harbour/scenery";
import { getScenery as jungle } from "@/game/world/jungle/scenery";
import { getScenery as meadow } from "@/game/world/meadow/scenery";
import { getScenery as moon } from "@/game/world/moon/scenery";
import { getScenery as peaks } from "@/game/world/peaks/scenery";
import { getScenery as railway } from "@/game/world/railway/scenery";
import { getScenery as reef } from "@/game/world/reef/scenery";
import { getScenery as savanna } from "@/game/world/savanna/scenery";
import { getScenery as snow } from "@/game/world/snow/scenery";
import { getScenery as town } from "@/game/world/town/scenery";
import type { WorldId } from "@/game/world/types";
import { getScenery as valley } from "@/game/world/valley/scenery";

interface Placed {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

export interface Grown extends Placed {
  kind: string;
  shape: THREE.BufferGeometry;
  /** How far it reaches from its middle, and from what height to what height, as it stands there. */
  reach: number;
  top: number;
}

const shapes = new Map<string, THREE.BufferGeometry>();

function shapeOf(key: string, build: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let shape = shapes.get(key);
  if (!shape) {
    shape = build();
    if (shape.index) shape = shape.toNonIndexed();
    shapes.set(key, shape);
  }
  return shape;
}

const kinds = <T extends Placed & { kind: string }>(world: WorldId, items: readonly T[], build: (kind: T["kind"]) => THREE.BufferGeometry): Grown[] =>
  items.map((item) => grown(world, item.kind, item, () => build(item.kind)));

function grown(world: WorldId, kind: string, { x, y, z, yaw, scale }: Placed, build: () => THREE.BufferGeometry): Grown {
  const shape = shapeOf(`${world} ${kind}`, build);
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox!;
  return { x, y, z, yaw, scale, kind, shape, reach: Math.max(-min.x, max.x, -min.z, max.z) * scale, top: y + max.y * scale };
}

const GROWN: Record<WorldId, () => Grown[]> = {
  forest: () => [
    ...kinds("forest", forest().trees, (kind) => ({ round: forestModels.buildRoundTree, cloud: forestModels.buildCloudTree, pine: forestModels.buildPineTree })[kind]()),
    ...forest().bushes.map((bush) => grown("forest", "bush", bush, forestModels.buildBush)),
  ],
  snow: () => kinds("snow", snow().trees, (kind) => ({ pine: snowModels.buildPine, tall: snowModels.buildTallPine, frost: snowModels.buildFrostTree })[kind]()),
  beach: () => kinds("beach", beach().palms, (kind) => ({ tall: beachModels.buildTallPalm, bent: beachModels.buildBentPalm, fan: beachModels.buildFanPalm })[kind]()),
  meadow: () => [...kinds("meadow", meadow().maples, meadowModels.buildMaple), ...meadow().appleTrees.map((tree) => grown("meadow", "apple", tree, meadowModels.buildAppleTree))],
  valley: () => kinds("valley", [...valley().trees, ...valley().groveTrees], valleyModels.buildTree),
  savanna: () => [
    ...kinds("savanna", [...savanna().trees, ...savanna().groveTrees], savannaModels.buildTree),
    ...savanna().bushes.map((bush) => grown("savanna", "bush", bush, savannaModels.buildBush)),
  ],
  jungle: () => [
    ...kinds("jungle", [...jungle().trees, ...jungle().ringPalms], jungleModels.buildTree),
    ...jungle().bushes.map((bush) => grown("jungle", "bush", bush, jungleModels.buildBush)),
  ],
  moon: () => kinds("moon", moon().spires, moonModels.buildSpire),
  reef: () => [...kinds("reef", reef().corals, reefModels.buildCoral), ...reef().kelp.map((kelp) => grown("reef", "kelp", kelp, reefModels.buildKelp))],
  peaks: () => [
    ...kinds("peaks", peaks().trees, (kind) => (kind === "fir" ? peaksModels.buildFir(false) : kind === "spruce" ? peaksModels.buildSpruce(false) : peaksModels.buildBirch())),
    ...peaks().bamboo.map((clump) => grown("peaks", `bamboo ${clump.canes}`, clump, () => peaksModels.buildBamboo(clump.canes))),
  ],
  canyon: () => [
    ...canyon().cacti.map((c) => grown("canyon", `${c.kind} ${c.arms}`, c, () => (c.kind === "saguaro" ? canyonModels.buildSaguaro(c.arms) : c.kind === "barrel" ? canyonModels.buildBarrelCactus() : canyonModels.buildPricklyPear()))),
    ...canyon().palms.map((palm) => grown("canyon", "palm", palm, canyonModels.buildPalm)),
  ],
  town: () => [...kinds("town", town().trees, townModels.buildTree), ...town().bushes.map((bush) => grown("town", "bush", bush, () => townModels.buildBush(false)))],
  railway: () => [...kinds("railway", railway().trees, railwayModels.buildTree), ...railway().bushes.map((bush) => grown("railway", "bush", bush, () => railwayModels.buildBush(false)))],
  harbour: () => [...kinds("harbour", harbour().trees, harbourModels.buildTree), ...harbour().bushes.map((bush) => grown("harbour", "bush", bush, () => harbourModels.buildBush(false)))],
  garden: () => [
    ...garden().flowers.map((flower) => grown("garden", flower.kind, { ...flower, y: flower.y + flower.height }, () => gardenModels.buildFlowerHead(flower.kind))),
    ...garden().grass.map((clump) => grown("garden", "grass", clump, gardenModels.buildGrassClump)),
  ],
  city: () => [...kinds("city", city().trees, cityModels.buildTree), ...city().bushes.map((bush) => grown("city", "bush", bush, () => cityModels.buildBush(false)))],
  castle: () => [...kinds("castle", castle().trees, castleModels.buildTree), ...castle().bushes.map((bush) => grown("castle", "bush", bush, () => castleModels.buildBush(false)))],
  funfair: () => [...kinds("funfair", funfair().trees, fairModels.buildTree), ...funfair().bushes.map((bush) => grown("funfair", "bush", bush, fairModels.buildBush))],
  airfield: () => [...kinds("airfield", airfield().trees, airfieldModels.buildTree), ...airfield().bushes.map((bush) => grown("airfield", "bush", bush, airfieldModels.buildBush))],
};

/** Everything that stands as high as Milo or higher and has grown on an island. */
export const grownOn = (world: WorldId): Grown[] => GROWN[world]();

/** A camera of the game: where it stands, and what it looks at. */
export interface Lens {
  x: number;
  y: number;
  z: number;
  lookX: number;
  lookY: number;
  lookZ: number;
}

/** What of a picture is looked at: from its left edge to its right and from its foot to its top, each from -1 to 1. */
export interface Part {
  left: number;
  right: number;
  low: number;
  high: number;
}

const WHOLE: Part = { left: -1, right: 1, low: -1, high: 1 };

/**
 * How much of a picture, or of a part of it, each thing takes up that stands
 * nearer than `before` metres to the lens: a share from 0 to 1. What is so
 * near that it has melted away takes up nothing.
 */
export function takenUp(things: readonly Grown[], lens: Lens, aspect: number, before: number, part: Part = WHOLE, across = 56): { thing: Grown; share: number }[] {
  const camera = new THREE.PerspectiveCamera(viewAngle(aspect), aspect, 0.1, 300);
  camera.position.set(lens.x, lens.y, lens.z);
  camera.lookAt(lens.lookX, lens.lookY, lens.lookZ);
  camera.updateMatrixWorld(true);
  const down = Math.max(8, Math.round((across * (part.high - part.low)) / (part.right - part.left) / aspect));
  const nearest = new Float64Array(across * down).fill(before);
  const whose = new Int32Array(across * down).fill(-1);
  const gone = (LENS.free[0] + LENS.free[1]) / 2;
  const near = things.filter((thing) => Math.hypot(thing.x - lens.x, thing.z - lens.z) < before + thing.reach);
  const place = new THREE.Matrix4();
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  near.forEach((thing, which) => {
    place
      .compose(new THREE.Vector3(thing.x, thing.y - 0.1, thing.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), thing.yaw), new THREE.Vector3().setScalar(thing.scale))
      .premultiply(camera.matrixWorldInverse);
    const positions = thing.shape.attributes.position;
    for (let i = 0; i < positions.count; i += 3) {
      const three = [a, b, c].map((v, k) => v.fromBufferAttribute(positions, i + k).applyMatrix4(place));
      const far = -(a.z + b.z + c.z) / 3;
      if (far < gone || far > before || three.some((v) => v.z > -0.3)) continue;
      const [p, q, r] = three.map((v) => {
        v.applyMatrix4(camera.projectionMatrix);
        return [((v.x - part.left) / (part.right - part.left)) * across, ((v.y - part.low) / (part.high - part.low)) * down];
      });
      const area = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]);
      if (Math.abs(area) < 1e-9) continue;
      for (let y = Math.max(0, Math.floor(Math.min(p[1], q[1], r[1]))); y < Math.min(down, Math.max(p[1], q[1], r[1])); y++) {
        for (let x = Math.max(0, Math.floor(Math.min(p[0], q[0], r[0]))); x < Math.min(across, Math.max(p[0], q[0], r[0])); x++) {
          const [u, v] = [x + 0.5 - p[0], y + 0.5 - p[1]];
          const s = (u * (r[1] - p[1]) - (r[0] - p[0]) * v) / area;
          const t = ((q[0] - p[0]) * v - u * (q[1] - p[1])) / area;
          const at = y * across + x;
          if (s < 0 || t < 0 || s + t > 1 || far >= nearest[at]) continue;
          nearest[at] = far;
          whose[at] = which;
        }
      }
    }
  });
  const dots = new Array<number>(near.length).fill(0);
  for (const which of whose) if (which >= 0) dots[which]++;
  return near.map((thing, which) => ({ thing, share: dots[which] / whose.length })).filter(({ share }) => share > 0);
}
