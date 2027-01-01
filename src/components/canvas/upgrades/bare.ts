/**
 * Where no grass may grow on an island: on whatever was built or laid on its
 * ground, and round everything that is there to be found. It is one map for
 * all of it, made of what is really drawn there, so that no rug, road, house
 * or coloured pad has to be told of by hand, nor any that is built later.
 */
import * as THREE from "three";
import { MAT_RADIUS } from "@/game/logic/minigames";
import { poolAt } from "@/game/world/pools";
import type { Point2, World } from "@/game/world/types";
import type { HOVERS } from "../lib/hovers";
import { isLaidDown } from "../lib/laid";
import { kindOf } from "../lib/look";
import { SURFACES, SURFACE_ROOM, type Surface } from "../lib/surfaces";

/** How long and wide a cell of the map is, in metres. */
const CELL = 0.2;
/** What is no higher above the ground than this is in the way of grass, which is never taller. Under a table or a high bridge there is room. */
export const OVER = 0.3;
/** What lies deeper in the ground than this nobody sees. */
const UNDER = 0.03;
/** How far a tuft reaches from its middle: so much room it needs on all sides. */
const REACHES = 0.2;
/** The points of a thing that are looked at lie no further apart than this. */
const APART = 0.16;
/** So many of them are looked at in one step of the work, so many cells are walked through, and so many triangles sorted. */
const AT_ONCE = 1500;
const WALKED = 20_000;
const SORTED = 4000;
/** What stands in the ground and goes on up to here at the least, in metres, is a wall: a path has none, and a fence has gaps. */
const WALL = 0.7;
/** What walls shut in is the inside of something if so much of it has a roof, and a yard if not. */
const ROOFED = 0.6;

/** What is known of a cell: something is in the way of grass there, goes on right above that, or is higher up; and whether anybody has been there yet, and it is under the open sky. */
const [TAKEN, ABOVE, ROOF, SEEN, OPEN] = [1, 2, 4, 8, 16] as const;

/** So many metres round the middle of what is there no grass grows, so that a child sees it from afar. */
const ROOM = { found: 0.6, friend: 0.7, singing: 0.15, balloon: 1.4, cart: 1.6, mat: 0.15 } as const;

/** What grows among the grass, and is not in its way. A leaf that a bed or a roof was made of is another thing, and so is one that was laid down to land on: only the scenery grows. */
const PLANTS: readonly Surface[] = ["leaf", "crown", "needle", "petal", "blade", "moss"];
const isPlant = SURFACES.map((surface) => (PLANTS as readonly string[]).includes(surface));

/** Water that runs over the land: it has a material of its own, and grass keeps out of it as well. */
const RUNNING = ["brook", "sky-pool", "falls"];

/** What the new look itself lets grow there, by its materials, as soon as all else is there. */
const OWN = ["grass", "leaves"];

export interface Bare {
  /** True where a tuft would grow through something, or hide what is to be found. */
  at(x: number, z: number): boolean;
}

/** Everything that is kept free all round, and how far. */
function* keptFree({ stars, hunt, job, mission, npcs, chimes, music, signpost, home, balloon, drive }: World): Generator<readonly [middle: Point2, room: number]> {
  for (const thing of [...stars, ...(hunt?.items ?? []), ...job.spots, ...mission.littleOnes, ...(mission.beds ?? []), music, signpost]) yield [thing, ROOM.found];
  for (const friend of npcs) {
    yield [friend, ROOM.friend];
    if (friend.stage) yield [friend.stage, MAT_RADIUS + ROOM.mat];
  }
  for (const chime of chimes) yield [chime, chime.radius * (chime.stretch ?? 1) + ROOM.singing];
  yield [home, home.radius];
  yield [balloon, Math.min(balloon.radius, ROOM.balloon)];
  if (drive) yield [drive.bay, ROOM.cart];
}

/** Whether a mesh is drawn just now, and is something that was built or laid down: nobody's body, and no sparkle that is there for a moment. */
function isBuilt(thing: THREE.Object3D): thing is THREE.Mesh {
  const { material, geometry } = thing as THREE.Mesh;
  if (!(thing as THREE.Mesh).isMesh || Array.isArray(material) || !geometry.attributes.position) return false;
  if ((thing.userData as Partial<typeof HOVERS>).hovers) return false;
  const kind = kindOf(material);
  if (kind === undefined ? !RUNNING.includes(material.name) : kind === "ground" || kind === "body" || OWN.includes(material.name)) return false;
  for (let over: THREE.Object3D | null = thing; over; over = over.parent) if (!over.visible) return false;
  return true;
}

/** A number for all that is built on an island and is drawn just now: another one once something comes, goes or is hidden, whatever may move. */
export function standingHere(scene: THREE.Object3D): number {
  let all = 0;
  scene.traverse((thing) => {
    if (isBuilt(thing)) all = (all + Math.imul(thing.id, 7919) + (thing instanceof THREE.InstancedMesh ? thing.count * 31 : 1)) | 0;
  });
  return all;
}

/** The corners of all triangles of a thing that the eye sees and that are not part of a plant. */
function* solidCorners({ geometry, material }: THREE.Mesh): Generator<void, Uint32Array> {
  const { index, drawRange, attributes } = geometry;
  const growing = kindOf(material as THREE.Material) === "scenery" && !isLaidDown(geometry);
  const { position, made, traits } = attributes;
  const last = Math.min(drawRange.start + drawRange.count, index ? index.count : position.count);
  const corners = new Uint32Array(Math.max(0, last - drawRange.start));
  let known = 0;
  for (let k = drawRange.start; k + 2 < last; k += 3) {
    if ((k - drawRange.start) % (SORTED * 3) === SORTED * 3 - 3) yield;
    const [a, b, c] = index ? [index.getX(k), index.getX(k + 1), index.getX(k + 2)] : [k, k + 1, k + 2];
    const surface = made ? made.getX(a) % SURFACE_ROOM : 0;
    // What nobody has told of is a plant if it sways in the wind.
    const grows = growing && (surface > 0 ? isPlant[surface] : traits !== undefined && traits.getY(a) + traits.getY(b) + traits.getY(c) !== 0);
    if (grows) continue;
    corners[known] = a;
    corners[known + 1] = b;
    corners[known + 2] = c;
    known += 3;
  }
  return corners.subarray(0, known);
}

/** Looks over an island, as it is drawn just now, for the places where no grass may grow. */
export function* bareGround(world: World, scene: THREE.Object3D): Generator<void, Bare> {
  const { size } = world.config;
  const [half, wide] = [size / 2, Math.ceil(size / CELL)];
  const map = new Uint8Array(wide * wide);
  let looked = 0;

  for (const [{ x, z }, room] of keptFree(world)) {
    const [west, east] = [Math.max(0, Math.floor((x - room + half) / CELL)), Math.min(wide - 1, Math.floor((x + room + half) / CELL))];
    const [north, south] = [Math.max(0, Math.floor((z - room + half) / CELL)), Math.min(wide - 1, Math.floor((z + room + half) / CELL))];
    for (let iz = north; iz <= south; iz++) {
      for (let ix = west; ix <= east; ix++) if (Math.hypot((ix + 0.5) * CELL - half - x, (iz + 0.5) * CELL - half - z) < room) map[iz * wide + ix] = TAKEN;
    }
  }

  /** How high a point is above the ground, and its place on the map if it is in the way there. */
  const look = (x: number, y: number, z: number): number => {
    looked++;
    const up = y - world.groundHeight(x, z);
    if (up >= -UNDER) {
      const [ix, iz] = [Math.floor((x + half) / CELL), Math.floor((z + half) / CELL)];
      if (ix >= 0 && iz >= 0 && ix < wide && iz < wide) map[iz * wide + ix] |= up <= OVER ? TAKEN : up <= WALL ? ABOVE : ROOF;
    }
    return up;
  };

  /** Looks at a triangle in rows, from its longest side to the corner across from that. */
  function lookOver(p: THREE.Vector3, q: THREE.Vector3, r: THREE.Vector3): void {
    const [a, b, c] = [look(p.x, p.y, p.z), look(q.x, q.y, q.z), look(r.x, r.y, r.z)];
    const long = p.distanceTo(q);
    if (long < APART) return;
    // The ground does not rise or fall by much within a small one.
    if (long < 1 && Math.max(a, b, c) < -UNDER) return;
    const along = Math.max(0, Math.min(1, ((r.x - p.x) * (q.x - p.x) + (r.y - p.y) * (q.y - p.y) + (r.z - p.z) * (q.z - p.z)) / (long * long)));
    const rows = Math.ceil(Math.hypot(r.x - p.x - (q.x - p.x) * along, r.y - p.y - (q.y - p.y) * along, r.z - p.z - (q.z - p.z) * along) / APART) || 1;
    for (let row = 0; row < rows; row++) {
      const on = row / rows;
      const steps = Math.ceil((long * (1 - on)) / APART);
      for (let step = 0; step <= steps; step++) {
        const [fromP, fromQ] = [(1 - on) * (1 - step / steps), (1 - on) * (step / steps)];
        look(p.x * fromP + q.x * fromQ + r.x * on, p.y * fromP + q.y * fromQ + r.y * on, p.z * fromP + q.z * fromQ + r.z * on);
      }
    }
  }

  scene.updateMatrixWorld();
  const things: THREE.Mesh[] = [];
  scene.traverse((thing) => {
    if (isBuilt(thing)) things.push(thing);
  });
  const [stands, copy] = [new THREE.Matrix4(), new THREE.Matrix4()];
  const [p, q, r] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const thing of things) {
    const corners = yield* solidCorners(thing);
    yield;
    if (corners.length === 0) continue;
    const { position } = thing.geometry.attributes;
    const copies = thing instanceof THREE.InstancedMesh ? thing.count : 1;
    for (let i = 0; i < copies; i++) {
      stands.copy(thing.matrixWorld);
      if (thing instanceof THREE.InstancedMesh) {
        thing.getMatrixAt(i, copy);
        stands.multiply(copy);
      }
      for (let k = 0; k < corners.length; k += 3) {
        p.fromBufferAttribute(position, corners[k]).applyMatrix4(stands);
        q.fromBufferAttribute(position, corners[k + 1]).applyMatrix4(stands);
        r.fromBufferAttribute(position, corners[k + 2]).applyMatrix4(stands);
        const [pq, qr, rp] = [p.distanceToSquared(q), q.distanceToSquared(r), r.distanceToSquared(p)];
        if (pq >= qr && pq >= rp) lookOver(p, q, r);
        else if (qr >= rp) lookOver(q, r, p);
        else lookOver(r, p, q);
        if (looked > AT_ONCE) {
          looked = 0;
          yield;
        }
      }
    }
  }

  // Walls shut in the insides of houses, of hollow hills and of rocks. One walks from the shore to every other place there is.
  const isWall = (i: number) => (map[i] & TAKEN) !== 0 && ((map[i] | map[i - 1] | map[i + 1] | map[i - wide] | map[i + wide]) & ABOVE) !== 0;
  const way = new Int32Array(wide * wide);
  let known = 0;
  const enter = (i: number) => {
    if ((map[i] & SEEN) !== 0 || isWall(i)) return;
    map[i] |= SEEN | OPEN;
    way[known++] = i;
  };
  for (let start = 0; start < map.length; start++) {
    if (start % WALKED === 0) yield;
    let [walked, roofed] = [known, 0];
    const from = known;
    enter(start);
    while (walked < known) {
      const i = way[walked++];
      const ix = i % wide;
      if ((map[i] & ROOF) !== 0) roofed++;
      if (ix > 0) enter(i - 1);
      if (ix < wide - 1) enter(i + 1);
      if (i >= wide) enter(i - wide);
      if (i < wide * (wide - 1)) enter(i + wide);
      if (walked % WALKED === 0) yield;
    }
    if (known > from && roofed >= (known - from) * ROOFED) for (let k = from; k < known; k++) map[way[k]] &= ~OPEN;
  }

  const taken = (x: number, z: number): boolean => {
    const [ix, iz] = [Math.floor((x + half) / CELL), Math.floor((z + half) / CELL)];
    return ix < 0 || iz < 0 || ix >= wide || iz >= wide || (map[iz * wide + ix] & (TAKEN | OPEN)) !== OPEN;
  };
  return {
    at(x, z) {
      if (taken(x, z) || taken(x - REACHES, z) || taken(x + REACHES, z) || taken(x, z - REACHES) || taken(x, z + REACHES)) return true;
      const up = world.propHeight(x, z) - world.groundHeight(x, z);
      return (up >= -UNDER && up <= OVER) || poolAt(world.id, x, z) !== null;
    },
  };
}
