/** Everybody of the last chapter in the picture: where the rules have them, with their arms and eyes and knees, only those who can be seen, and never too much of them. */
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { GUEST_WORLDS, passenger } from "@/game/chapter/cast";
import { FLIERS } from "@/game/chapter/formations";
import { sizeOf } from "@/game/chapter/sizes";
import { ALL_WORLDS } from "@/game/world/worlds";
import type { WorldId } from "@/game/world/types";
import { finish } from "../lib/background";
import { sightScale } from "../lib/detail";
import { simplifierReady } from "../lib/simplify";
import { CrowdMeshes, newPerson, type CrowdView, type Person } from "./crowdMeshes";
import { lookOf, shapeSteps } from "./everybody";
import { CROWD_DETAIL, familySteps, membersOf, type Family } from "./families";

const material = new THREE.MeshLambertMaterial({ vertexColors: true });
const makeFamily = (world: WorldId): Family => finish(familySteps(world, true, material));
let forest: Family;
beforeAll(async () => {
  expect(await simplifierReady()).toBe(true);
  forest = makeFamily("forest");
}, 30_000);

const person = (who: string, world: WorldId, over: Partial<Person> = {}): Person => Object.assign(newPerson(who, world), { hidden: false }, over);
/** From in front of them, so far off, over their heads a little. */
const view = (far = 12, over: Partial<CrowdView> = {}, x = 0): CrowdView => {
  const camera = new THREE.PerspectiveCamera(50, 1.8, 0.1, 1200);
  camera.position.set(x, 3, far);
  camera.lookAt(x, 1, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return { camera, sight: { scale: sightScale(390 * 1.5, 50), tolerance: 1.5 }, most: CROWD_DETAIL.sea, now: 100, calm: false, ...over };
};
/** What is drawn of a family: how big each piece is, where its joint is, and how it is turned. */
function pieces(family: Family) {
  const matrix = new THREE.Matrix4();
  if (!family.mesh.visible) return [];
  return Array.from({ length: family.mesh.instanceCount }, (_, i) => i)
    .filter((i) => family.mesh.getVisibleAt(i))
    .map((i) => {
      family.mesh.getMatrixAt(i, matrix);
      const [at, turn, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
      matrix.decompose(at, turn, size);
      return { at, size, ahead: new THREE.Vector3(0, 0, 1).applyQuaternion(turn), up: new THREE.Vector3(0, 1, 0).applyQuaternion(turn), triangles: family.mesh.getGeometryRangeAt(family.mesh.getGeometryIdAt(i))!.indexCount / 3 };
    });
}
/** The body is the piece that stands where they do. */
const bodyOf = (family: Family) => pieces(family)[0];
const lidsIn = (crowd: CrowdMeshes) => crowd.group.children.find(({ name }) => name === "closed eyelids") as THREE.InstancedMesh;
/** The eyelids there are in the picture: the middle of each, and how high it is. */
function lids(crowd: CrowdMeshes) {
  const matrix = new THREE.Matrix4();
  const mesh = lidsIn(crowd);
  return Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, matrix);
    return { at: new THREE.Vector3().setFromMatrixPosition(matrix), high: new THREE.Vector3().setFromMatrixColumn(matrix, 1).length() };
  });
}

describe("everybody in the picture", () => {
  it("stands where the rules have them, turned as they are, as big as they are, and as high as they hop", () => {
    const crowd = new CrowdMeshes();
    crowd.add(forest, -10);
    expect(crowd.group.children).toEqual([lidsIn(crowd), forest.mesh]);
    crowd.draw([person("dottie", "forest", { x: 1, y: 0.5, z: -2, yaw: 0.8, hop: 0.3, size: 0.62 })], view());
    const { at, size, ahead } = bodyOf(forest);
    expect(at.toArray().map((n) => +n.toFixed(4))).toEqual([1, 0.8, -2]);
    expect(size.y).toBeCloseTo(0.62, 5);
    expect(Math.atan2(ahead.x, ahead.z)).toBeCloseTo(0.8, 5);
    // In a cup on a wing she leans with it.
    crowd.draw([person("dottie", "forest", { yaw: 0.8, pitch: 0.5, roll: -0.4 })], view());
    const leaning = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0.8, -0.4, "YXZ"));
    expect(bodyOf(forest).up.distanceTo(new THREE.Vector3(0, 1, 0).applyQuaternion(leaning))).toBeLessThan(1e-6);
    expect(bodyOf(forest).ahead.distanceTo(new THREE.Vector3(0, 0, 1).applyQuaternion(leaning))).toBeLessThan(1e-6);
    // One picture later somebody else is there, and she is not.
    crowd.draw([person("pip", "forest", { x: -1 })], view());
    expect(pieces(forest)).toHaveLength(1);
    expect(bodyOf(forest).at.x).toBeCloseTo(-1, 6);
    expect(crowd.triangles).toBe(pieces(forest).reduce((sum, piece) => sum + piece.triangles, 0));
  });

  it("is not drawn while hidden, before their family is ready, or where nobody can see them", () => {
    const crowd = new CrowdMeshes();
    const all = [person("dottie", "forest"), person("gigi", "meadow")];
    crowd.draw(all, view());
    expect(crowd.triangles).toBe(0);
    crowd.add(forest, -10);
    expect(crowd.has("forest")).toBe(true);
    expect(crowd.has("meadow")).toBe(false);
    crowd.draw(all, view());
    expect(pieces(forest).length).toBeGreaterThan(0);
    crowd.draw([person("dottie", "forest", { hidden: true })], view());
    expect(forest.mesh.visible).toBe(false);
    // Behind the camera, and far off to the side.
    for (const place of [{ z: 20 }, { x: 40 }, { y: -30 }]) {
      crowd.draw([person("dottie", "forest", place)], view());
      expect(crowd.triangles, JSON.stringify(place)).toBe(0);
      expect(forest.mesh.visible).toBe(false);
    }
    // With only a paw over the picture's edge they are still there.
    const edge = Math.tan((25 * Math.PI) / 180) * 1.8 * 12.17;
    crowd.draw([person("dottie", "forest", { x: edge + sizeOf(passenger("dottie")).wide * 0.8 })], view());
    expect(crowd.triangles).toBeGreaterThan(0);
  });

  it("lifts their arms for joy, and lets them sway a little at rest, unless less motion is wanted", () => {
    const crowd = new CrowdMeshes();
    crowd.add(forest, -10);
    /** How far an arm is raised from hanging straight down. */
    const arms = (over: Partial<Person>, more: Partial<CrowdView> = {}) => {
      crowd.draw([person("dottie", "forest", over)], view(6, more));
      return pieces(forest).slice(2).map(({ up }) => Math.acos(Math.min(1, up.y)));
    };
    const [down, up] = [arms({}), arms({ lift: 1 })];
    expect(down).toHaveLength(2);
    down.forEach((rest, i) => expect(up[i] - rest).toBeGreaterThan(1.5));
    const swaying = (calm: boolean) => {
      const all = Array.from({ length: 40 }, (_, i) => arms({}, { now: 100 + i * 0.1, calm })[0]);
      return Math.max(...all) - Math.min(...all);
    };
    expect(swaying(false)).toBeGreaterThan(0.03);
    expect(swaying(false)).toBeLessThan(0.12);
    expect(swaying(true)).toBeLessThan(1e-6);
  });

  it("blinks now and then, for a moment, each at a time of their own", () => {
    const crowd = new CrowdMeshes();
    crowd.add(forest, -10);
    const [a, b] = membersOf("forest").filter((who) => who.kind === "friend");
    const shut = (who: string, now: number) => {
      crowd.draw([person(who, "forest")], view(6, { now }));
      return pieces(forest)[1].size.y < 0.3;
    };
    const times = Array.from({ length: 3000 }, (_, i) => 100 + i / 50);
    const [mine, theirs] = [a, b].map(({ id }) => times.map((now) => shut(id, now)));
    for (const all of [mine, theirs]) {
      const blinks = all.filter((is, i) => is && !all[i - 1]).length;
      expect(blinks).toBeGreaterThan(9);
      expect(blinks).toBeLessThan(31);
      expect(all.filter(Boolean).length / 50 / blinks).toBeCloseTo(0.13, 1);
    }
    expect(mine.filter((is, i) => is && theirs[i]).length).toBeLessThan(mine.filter(Boolean).length / 2);
  });

  it("shuts the eyes of whoever is asleep, for as long as they sleep, and lets them sink a little and breathe", () => {
    const crowd = new CrowdMeshes();
    crowd.add(forest, -10);
    const seen = (asleep: number, now: number, calm = false) => {
      crowd.draw([person("dottie", "forest", { asleep })], view(6, { now, calm }));
      const [body, eyes] = pieces(forest);
      return { tall: body.size.y, open: eyes.size.y };
    };
    const times = Array.from({ length: 200 }, (_, i) => 100 + i / 20);
    const wide = Math.max(...times.map((now) => seen(0, now).open));
    // Not a blink is needed: they are shut all the time.
    for (const now of times) expect(seen(1, now).open).toBeLessThan(wide * 0.2);
    // Heavy lids on the way there.
    const nods = Math.max(...times.map((now) => seen(0.5, now).open));
    expect(nods).toBeGreaterThan(wide * 0.3);
    expect(nods).toBeLessThan(wide * 0.8);
    const tall = times.map((now) => seen(1, now).tall);
    const [least, most] = [Math.min(...tall), Math.max(...tall)];
    expect(most).toBeLessThan(0.99);
    expect(least).toBeGreaterThan(0.85);
    expect(most - least).toBeGreaterThan(0.015);
    // They breathe more slowly than anybody blinks.
    const breaths = tall.filter((now, i) => i > 0 && i < tall.length - 1 && now > tall[i - 1] && now >= tall[i + 1]).length;
    expect(breaths).toBeGreaterThanOrEqual(2);
    expect(breaths).toBeLessThanOrEqual(4);
    const calm = times.map((now) => seen(1, now, true).tall);
    expect(Math.max(...calm) - Math.min(...calm)).toBeLessThan(1e-6);
  });

  it("has a lid over each eye of whoever is asleep, near by and far off, however they lie, and over nobody else's", () => {
    const crowd = new CrowdMeshes();
    crowd.add(forest, -10);
    const lies = { x: 1, y: 0.5, z: -2, yaw: 0.8, pitch: 0.15, roll: -0.1, hop: -0.3 };
    const [middle, apart] = [new THREE.Vector3(), new THREE.Matrix4()];
    // A friend, whose eyes are apart from them near by and painted in their face from further off, and a little one, who has them in their face always.
    const apartIn: Record<string, boolean> = {};
    for (const [who, far] of [["dottie", 6], ["dottie", 34], ["puddle", 6], ["puddle", 34]] as const) {
      crowd.draw([person(who, "forest", { ...lies, asleep: 1 }), person("pip", "forest", { x: -2 })], view(far));
      const name = `${who} from ${far} m`;
      apartIn[name] = forest.levelOf(who) === 0;
      const both = lids(crowd);
      expect(both, name).toHaveLength(2);
      // Where they lie, by the piece that is their body, and where their eyes are in that.
      const own = forest.mesh;
      const body = Array.from({ length: own.instanceCount }, (_, i) => i).find((i) => own.getVisibleAt(i) && (own.getMatrixAt(i, apart), Math.abs(apart.elements[12] - lies.x) < 1e-6))!;
      own.getMatrixAt(body, apart);
      const { at } = finish(shapeSteps(lookOf(passenger(who)), false)).lids!;
      for (const side of [1, -1]) {
        middle.set(side * at[0], at[1], at[2]).applyMatrix4(apart);
        expect(Math.min(...both.map((lid) => lid.at.distanceTo(middle))), name).toBeLessThan(0.001);
      }
    }
    expect([apartIn["dottie from 6 m"], apartIn["dottie from 34 m"]]).toEqual([true, false]);
    // Nobody has any who is awake, hidden, behind the camera, or so far off that nobody could tell.
    for (const [over, far] of [[{ asleep: 0 }, 6], [{ asleep: 0.3 }, 6], [{ asleep: 1, hidden: true }, 6], [{ asleep: 1, z: 20 }, 6], [{ asleep: 1 }, 60]] as const) {
      crowd.draw([person("dottie", "forest", over)], view(far));
      expect(lids(crowd), JSON.stringify(over)).toEqual([]);
    }
  });

  it("lets their lids sink as they nod off, and lifts them again as they wake", () => {
    const crowd = new CrowdMeshes();
    crowd.add(forest, -10);
    const high = (asleep: number) => {
      crowd.draw([person("puddle", "forest", { asleep })], view(6));
      return lids(crowd)[0]?.high ?? 0;
    };
    const falls = Array.from({ length: 41 }, (_, i) => high(i / 40));
    const all = falls[40];
    expect(all).toBeGreaterThan(0.05);
    falls.forEach((now, i) => {
      if (i === 0) return;
      expect(now).toBeGreaterThanOrEqual(falls[i - 1]);
      // They never snap shut.
      expect(now - falls[i - 1]).toBeLessThan(all * 0.09);
    });
    expect(high(0.68)).toBeGreaterThan(all * 0.3);
    expect(high(0.68)).toBeLessThan(all * 0.7);
  });

  it("is ready to draw their lids before anybody falls asleep, so that nothing stops when they do", () => {
    const crowd = new CrowdMeshes();
    expect(lidsIn(crowd).visible).toBe(true);
    expect(lidsIn(crowd).count).toBe(0);
  });

  it("lets go of everything, and can begin again after that, as it has to while the game is being worked on", () => {
    const crowd = new CrowdMeshes();
    const first = makeFamily("snow");
    crowd.add(first, -10);
    let gone = 0;
    lidsIn(crowd).geometry.addEventListener("dispose", () => gone++);
    const spy = vi.spyOn(first, "dispose");
    crowd.dispose();
    expect(gone).toBe(1);
    expect(spy).toHaveBeenCalledOnce();
    expect(crowd.has("snow")).toBe(false);
    crowd.add(forest, -10);
    expect(crowd.group.children).toEqual([lidsIn(crowd), forest.mesh]);
    crowd.draw([person("dottie", "forest", { asleep: 1 })], view(6));
    expect(pieces(forest).length).toBeGreaterThan(0);
    expect(lids(crowd)).toHaveLength(2);
  });

  it("goes a little down at the knees where they land", () => {
    const crowd = new CrowdMeshes();
    crowd.add(forest, -10);
    const size = (landed: number) => {
      crowd.draw([person("dottie", "forest", { landed })], view(6));
      return bodyOf(forest).size;
    };
    const [stands, lands] = [size(0), size(1)];
    expect(lands.y).toBeLessThan(stands.y * 0.92);
    expect(lands.y).toBeGreaterThan(stands.y * 0.75);
    expect(lands.x).toBeGreaterThan(stands.x * 1.03);
  });

  it("pops up as soon as their family is ready, and is there at once if it was from the start", () => {
    const crowd = new CrowdMeshes();
    crowd.add(forest, 100);
    const size = (now: number) => {
      crowd.draw([person("dottie", "forest")], view(6, { now }));
      return bodyOf(forest).size.y;
    };
    expect(size(100)).toBeLessThan(0.4);
    expect(size(100.2)).toBeGreaterThan(0.6);
    expect(size(101)).toBeCloseTo(1, 6);
    const early = new CrowdMeshes();
    early.add(forest, -Infinity);
    early.draw([person("dottie", "forest")], view(6, { now: 0 }));
    expect(bodyOf(forest).size.y).toBeCloseTo(1, 6);
  });

  it("rocks those who swim up and down, gently, unless less motion is wanted", () => {
    const reef = makeFamily("reef");
    const crowd = new CrowdMeshes();
    crowd.add(reef, -10);
    const swimmer = membersOf("reef").find((who) => who.kind === "friend")!;
    const heights = (calm: boolean, asleep = 0) =>
      Array.from({ length: 60 }, (_, i) => {
        crowd.draw([person(swimmer.id, "reef", { asleep })], view(8, { now: 100 + i * 0.1, calm }));
        return bodyOf(reef).at.y;
      });
    const [moving, still] = [heights(false), heights(true)];
    // In their sleep they lie in the grass as everybody does.
    expect(Math.max(...heights(false, 1))).toBeLessThan(0.001);
    expect(Math.max(...moving) - Math.min(...moving)).toBeGreaterThan(0.04);
    expect(Math.min(...moving)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...still) - Math.min(...still)).toBe(0);
    crowd.dispose();
  });

  it("beats the dragonflies' wings", () => {
    const garden = makeFamily("garden");
    const crowd = new CrowdMeshes();
    crowd.add(garden, -10);
    const flyer = membersOf("garden").find((who) => who.id.startsWith("glint"))!;
    const wing = (now: number) => {
      crowd.draw([person(flyer.id, "garden")], view(8, { now }));
      return pieces(garden)[1].up;
    };
    const angles = Array.from({ length: 12 }, (_, i) => wing(100 + i * 0.05).angleTo(wing(100)));
    expect(Math.max(...angles)).toBeGreaterThan(0.2);
    crowd.dispose();
  });

  it("draws whoever is small as simply as somebody big from further off, and does not flicker between two shapes", () => {
    const crowd = new CrowdMeshes();
    crowd.add(forest, -10);
    const level = (far: number, size = 1) => {
      const { camera, ...rest } = view();
      camera.position.set(0, 1, far);
      camera.lookAt(0, 1, 0);
      camera.updateMatrixWorld();
      crowd.draw([person("dottie", "forest", { size })], { camera, ...rest });
      return forest.levelOf("dottie");
    };
    // Close up as she was made, whatever she was drawn like before.
    expect(level(3)).toBe(0);
    let far = 3;
    while (level(far) === 0) far += 0.05;
    expect(far).toBeGreaterThan(8);
    expect(level(3)).toBe(0);
    expect(level(far * 0.75)).toBe(0);
    expect(level(far * 0.75, 0.62)).toBe(1);
    // There she is simpler; and a step nearer she stays so.
    level(far);
    const seen = new Set(Array.from({ length: 30 }, (_, i) => level(far - 0.3 + 0.3 * Math.sin(i))));
    expect([...seen]).toEqual([1]);
    crowd.group.clear();
  });

  it("is never too much to draw, with all two hundred in front of him, and keeps the nearest the finest", () => {
    const crowd = new CrowdMeshes();
    const families = ALL_WORLDS.map(({ id }) => makeFamily(id));
    families.forEach((family) => crowd.add(family, -10));
    const everybody = ALL_WORLDS.flatMap(({ id }) => membersOf(id).map((who) => person(who.id, id)));
    everybody.forEach((one, i) => Object.assign(one, { x: ((i % 24) - 11.5) * 0.9, z: -Math.floor(i / 24) * 2 }));
    for (const most of [CROWD_DETAIL.sea, CROWD_DETAIL.party]) {
      for (let i = 0; i < 3; i++) crowd.draw(everybody, view(14, { most, sight: { scale: sightScale(780, 50), tolerance: 1.5 } }));
      expect(crowd.triangles).toBeGreaterThan(60_000);
      expect(crowd.triangles).toBeLessThanOrEqual(most);
    }
    expect(families.reduce((sum, family) => sum + pieces(family).reduce((all, piece) => all + piece.triangles, 0), 0)).toBe(crowd.triangles);
    // Everybody's eyes can be shut at once, but for the dragonflies', who fly on.
    crowd.draw(everybody.map((one) => ({ ...one, asleep: 1 })), view(22));
    expect(lids(crowd)).toHaveLength(2 * (everybody.length - FLIERS.length));
    crowd.draw(everybody, view(14, { most: CROWD_DETAIL.party, sight: { scale: sightScale(780, 50), tolerance: 1.5 } }));
    const levels = everybody.map(({ who, world }) => families.find((family) => family.world === world)!.levelOf(who));
    const [front, back] = [levels.slice(0, 24), levels.slice(-24)].map((row) => row.reduce((sum, level) => sum + level, 0));
    expect(front).toBeLessThanOrEqual(back);
    const gone = families.map((family) => vi.spyOn(family, "dispose"));
    crowd.dispose();
    for (const spy of gone) expect(spy).toHaveBeenCalledOnce();
    expect(crowd.group.children).toEqual([lidsIn(crowd)]);
    expect(crowd.has("forest")).toBe(false);
    expect(GUEST_WORLDS.length + 1).toBe(families.length);
  }, 30_000);
});
