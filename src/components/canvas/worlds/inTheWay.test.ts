import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CAMERA, viewAngle } from "@/game/config/player";
import { aboveGround, followDistance, orbit } from "@/game/logic/cameraGlide";
import { looksOver } from "@/game/logic/followShot";
import { talkShot } from "@/game/logic/talkShot";
import { GATE_POSTS } from "@/game/world/peaks/layout";
import { ALL_WORLDS } from "@/game/world/worlds";
import type { NpcSpec, World } from "@/game/world/types";
import { grownOn, takenUp, type Grown, type Lens } from "@/test/grown";
import { talkerOf } from "../camera/talkers";

const SCREENS = [
  { name: "sideways", aspect: 844 / 390, card: 0.4 },
  { name: "upright", aspect: 390 / 664, card: 0.36 },
  { name: "laptop", aspect: 1280 / 720, card: 0.35 },
] as const;
/** A tree nearer than Milo may take up so much of the first picture, and no more. */
const MOST_OF_FIRST = 0.03;
/** Of nine ways a child may come to a place from one side, so many may lead past a tree that hides it, and so many of the three straight ones; a gem is meant to be looked for. */
const MOST_HIDDEN = { star: [3, 1], "little one": [3, 1], gem: [5, 3] } as const;

const lens = (): Lens => ({ x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0 });

/** The camera that follows Milo, looking `yaw`. */
function follow(world: World, at: { x: number; z: number }, yaw: number, aspect: number, pitch = world.cameraPitch ?? CAMERA.pitch): Lens {
  const range = world.cameraRange ?? { start: CAMERA.distance, least: CAMERA.minDistance, most: CAMERA.maxDistance };
  const far = followDistance({ distance: range.start, range }, 0, aspect);
  const shot = orbit({ x: at.x, y: world.supportHeight(at.x, at.z) + CAMERA.targetHeight, z: at.z }, yaw, pitch, far, lens());
  aboveGround(world, shot);
  shot.lookY += looksOver(aspect, far);
  return shot;
}

/** The way from a friend to the path, or straight to the landing place where there is no path. */
function comesFrom(world: World, at: { x: number; z: number }): number {
  const home = Math.atan2(world.spawn.x - at.x, world.spawn.z - at.z);
  let best = { yaw: home, off: Infinity };
  for (let k = 0; k < 24; k++) {
    const yaw = home + (k / 24) * Math.PI * 2;
    const off = world.pathDistance(at.x + Math.sin(yaw) * 5, at.z + Math.cos(yaw) * 5) + (1 - Math.cos(yaw - home)) * 0.6;
    if (off < best.off) best = { yaw, off };
  }
  return best.yaw;
}

/** A friend and Milo as they talk, he on the side of the friend one comes from: the two pictures a child may see, and what is in them. */
function talks(world: World, npc: NpcSpec, screen: (typeof SCREENS)[number]) {
  const from = comesFrom(world, npc);
  const apart = 2.4;
  const milo = { x: npc.x + Math.sin(from) * apart, z: npc.z + Math.cos(from) * apart };
  const y = world.supportHeight(milo.x, milo.z);
  const friend = talkerOf(npc.species);
  const talk = talkShot({ friend, apart, rise: npc.y - y, aspect: screen.aspect, fov: THREE.MathUtils.degToRad(viewAngle(screen.aspect)), card: screen.card });
  const between = { x: milo.x + (npc.x - milo.x) * talk.along, y: Math.min(y, npc.y) + talk.up, z: milo.z + (npc.z - milo.z) * talk.along };
  const seen = [
    { x: npc.x, y: npc.y + friend.tall * 0.85, z: npc.z },
    { x: npc.x, y: npc.y + friend.tall * 0.4, z: npc.z },
    { ...milo, y: y + 1.4 },
    { ...milo, y: y + 0.6 },
  ];
  return [-1, 1].map((side) => {
    const shot = orbit(between, from + Math.PI + side * talk.side, talk.down, talk.far, lens());
    aboveGround(world, shot);
    return { shot, seen };
  });
}

const solid = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const mesh = new THREE.Mesh(undefined, solid);

/** The trees between a camera and a place. What is nearer to the camera than three metres has melted away. */
function hides(things: readonly Grown[], from: Lens, to: { x: number; y: number; z: number }): Grown[] {
  const start = new THREE.Vector3(from.x, from.y, from.z);
  const way = new THREE.Vector3(to.x, to.y, to.z).sub(start);
  const far = way.length();
  const ray = new THREE.Raycaster(start, way.normalize(), 3, far - 0.1);
  return things.filter((thing) => {
    if (Math.hypot(thing.x - to.x, thing.z - to.z) > far + thing.reach) return false;
    mesh.geometry = thing.shape;
    mesh.position.set(thing.x, thing.y - 0.1, thing.z);
    mesh.rotation.y = thing.yaw;
    mesh.scale.setScalar(thing.scale);
    mesh.updateMatrixWorld(true);
    return ray.intersectObject(mesh).length > 0;
  });
}

const told = ({ kind, x, z }: Grown) => `${kind} (${x.toFixed(2)}, ${z.toFixed(2)})`;

describe.each(ALL_WORLDS.map((world) => [world.name, world] as const))("%s", (_, world) => {
  const things = grownOn(world.id);

  it("has no tree before Milo, the balloon or his home in its first picture", () => {
    const wrong = SCREENS.flatMap(({ name, aspect }) => {
      const shot = follow(world, world.spawn, world.spawn.yaw, aspect, world.firstLook);
      const near = Math.hypot(shot.x - world.spawn.x, shot.z - world.spawn.z) + 1.5;
      const big = takenUp(things, shot, aspect, near).filter(({ share }) => share > MOST_OF_FIRST);
      const { balloon, home } = world;
      // The balloon from its basket to its top, and both its sides.
      const across = Math.atan2(shot.lookX - shot.x, shot.lookZ - shot.z);
      const all = [[1, 0], [1, -0.8], [1, 0.8], [2.6, 0], [4.6, 0], [4.6, -2], [4.6, 2], [6.8, 0], [6.8, -2.2], [6.8, 2.2], [8.6, 0]].map(([up, aside]) => ({ x: balloon.x - Math.cos(across) * aside, y: balloon.y + up, z: balloon.z + Math.sin(across) * aside }));
      const before = [...all, { x: home.x, y: world.groundHeight(home.x, home.z) + 1.4, z: home.z }].flatMap((place) => hides(things, shot, place));
      return [...big.map(({ thing, share }) => `${name}: ${told(thing)} takes up ${(share * 100).toFixed(1)} %`), ...[...new Set(before)].map((thing) => `${name}: ${told(thing)} hides the balloon or home`)];
    });
    expect(wrong).toEqual([]);
  });

  it("has a friend in its first picture on a phone held upright", () => {
    const { aspect } = SCREENS[1];
    const shot = follow(world, world.spawn, world.spawn.yaw, aspect, world.firstLook);
    const camera = new THREE.PerspectiveCamera(viewAngle(aspect), aspect, 0.1, 300);
    camera.position.set(shot.x, shot.y, shot.z);
    camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
    camera.updateMatrixWorld(true);
    const seen = world.npcs.filter((npc) => {
      const head = { x: npc.x, y: npc.y + talkerOf(npc.species).tall * 0.8, z: npc.z };
      const at = new THREE.Vector3(head.x, head.y, head.z).project(camera);
      return Math.hypot(npc.x - world.spawn.x, npc.z - world.spawn.z) < 60 && Math.abs(at.x) < 0.8 && Math.abs(at.y) < 0.9 && at.z < 1 && hides(things, shot, head).length === 0;
    });
    expect(seen.map((npc) => npc.id)).not.toEqual([]);
  });

  it.runIf(world.id === "peaks")("shows the snow and the start of the sled run up on its crest in its first picture", () => {
    for (const { name, aspect } of SCREENS) {
      const shot = follow(world, world.spawn, world.spawn.yaw, aspect, world.firstLook);
      const camera = new THREE.PerspectiveCamera(viewAngle(aspect), aspect, 0.1, 300);
      camera.position.set(shot.x, shot.y, shot.z);
      camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
      camera.updateMatrixWorld(true);
      for (const post of GATE_POSTS.slice(0, 2)) {
        const at = new THREE.Vector3(post.x, world.groundHeight(post.x, post.z), post.z).project(camera);
        expect(Math.abs(at.x), name).toBeLessThan(0.95);
        expect(at.y, name).toBeLessThan(0.9);
      }
    }
  });

  it("has no tree before Milo and a friend who talk", () => {
    const wrong = world.npcs.flatMap((npc) =>
      SCREENS.flatMap((screen) => talks(world, npc, screen).flatMap(({ shot, seen }) => seen.flatMap((place) => hides(things, shot, place).map((thing) => `${npc.id}, ${screen.name}: ${told(thing)}`)))),
    );
    expect(wrong).toEqual([]);
  });

  it("shows its stars, its little ones and most of its gems to a child who comes along", () => {
    const places = [
      ...world.stars.map((star) => ({ ...star, what: "star" as const })),
      ...world.mission.littleOnes.map((one) => ({ ...one, y: one.y + 0.3, what: "little one" as const })),
      ...(world.hunt?.items ?? []).map((item) => ({ ...item, what: "gem" as const })),
    ];
    const wrong = places.flatMap((place) =>
      // From the path, and straight from where Milo landed.
      [comesFrom(world, place), Math.atan2(world.spawn.x - place.x, world.spawn.z - place.z)].flatMap((from) => {
        const trees = new Set<string>();
        let hidden = 0;
        let straight = 0;
        for (const turn of [-0.4, 0, 0.4]) {
          for (const off of [4, 6, 8]) {
            const milo = { x: place.x + Math.sin(from + turn) * off, z: place.z + Math.cos(from + turn) * off };
            const shot = follow(world, milo, from + turn + Math.PI, SCREENS[0].aspect);
            // What stands between the camera and Milo melts away: it is what is beyond him that hides a place.
            const beyond = hides(things, shot, place).filter((thing) => Math.hypot(thing.x - shot.x, thing.z - shot.z) > Math.hypot(milo.x - shot.x, milo.z - shot.z));
            if (beyond.length > 0) hidden++;
            if (beyond.length > 0 && turn === 0) straight++;
            for (const tree of beyond) trees.add(told(tree));
          }
        }
        const [most, mostStraight] = MOST_HIDDEN[place.what];
        return hidden > most || straight > mostStraight ? [`${place.id}, ${hidden} of 9, ${straight} of 3 straight: ${[...trees].join(", ")}`] : [];
      }),
    );
    expect(wrong).toEqual([]);
  }, 60_000);
});
