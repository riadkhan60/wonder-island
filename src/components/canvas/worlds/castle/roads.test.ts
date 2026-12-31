import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { GREAT_BRIDGE, NORTH_BRIDGE, WELL } from "@/game/world/castle/layout";
import { BROOKS, CASTLE, COURSE_HALF, HALL_SITE, HILL, PATHS } from "@/game/world/castle/sites";
import { BASE_HEIGHT, COURSE, COURSE_LAP, brookDistance, courseDistance, pathDistance } from "@/game/world/castle/terrain";
import { poseAt } from "@/game/world/track";
import { getWorld } from "@/game/world/worlds";
import { BLOB_SHADOW_LIFT } from "../../lib/materials";
import { COURSE_PAINT } from "./palette";
import { brookLevels, buildBrooks, buildCourse, buildPaths } from "./roads";

const world = getWorld("castle");
const triangles = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;
function corners(g: THREE.BufferGeometry): THREE.Vector3[] {
  return Array.from({ length: g.attributes.position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(g.attributes.position, i));
}
/** The middle of every triangle, with its corners. */
function faces(g: THREE.BufferGeometry): { middle: THREE.Vector3; up: number; at: number }[] {
  const flat = g.index ? g.toNonIndexed() : g;
  const all = corners(flat);
  const list = [];
  for (let i = 0; i < all.length; i += 3) {
    const [a, b, c] = [all[i], all[i + 1], all[i + 2]];
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    list.push({ middle: a.clone().add(b).add(c).divideScalar(3), up: normal.y, at: i });
  }
  return list;
}

describe("the mown course", () => {
  const course = buildCourse();

  it("lies just over the drawn ground all the way round, faces up, and costs little", () => {
    expect(triangles(course)).toBeLessThan(4000);
    for (const { middle, up } of faces(course)) {
      const over = middle.y - world.groundHeight(middle.x, middle.z);
      expect(up).toBeGreaterThan(0);
      expect(over).toBeGreaterThan(0.004);
      // A foot, and the shadow under it, are over the paint.
      expect(over).toBeLessThan(BLOB_SHADOW_LIFT);
    }
  });

  it("is as wide as the ponies' course, right round the lap, and gives way to the brooks", () => {
    const middles = faces(course).map((f) => f.middle);
    for (const p of corners(course)) expect(courseDistance(p.x, p.z)).toBeLessThan(COURSE_HALF + 0.05);
    for (let along = 0; along < COURSE_LAP; along += 5) {
      const { x, z } = poseAt(COURSE, along);
      const near = Math.min(...middles.map((m) => Math.hypot(m.x - x, m.z - z)));
      if (brookDistance(x, z) > 5) expect(near, `${along}`).toBeLessThan(4);
    }
    for (const m of middles) expect(brookDistance(m.x, m.z)).toBeGreaterThan(1.4);
  });

  it("is mown in stripes, one light and one dark in turn", () => {
    const light = new THREE.Color(COURSE_PAINT.light);
    const dark = new THREE.Color(COURSE_PAINT.dark);
    const flat = course.index ? course.toNonIndexed() : course;
    const paint = flat.attributes.color;
    let turns = 0;
    let before = "";
    for (const { middle, at } of faces(course)) {
      if (courseDistance(middle.x, middle.z) > 3.6) continue;
      const is = (c: THREE.Color) => Math.hypot(paint.getX(at) - c.r, paint.getY(at) - c.g, paint.getZ(at) - c.b) < 0.02;
      const now = is(light) ? "light" : is(dark) ? "dark" : "other";
      expect(now).not.toBe("other");
      if (now !== before) turns++;
      before = now;
    }
    expect(turns).toBeGreaterThan(40);
    // An even number of stripes: the last and the first of the lap are not alike.
    expect(turns % 2).toBe(0);
  });
});

describe("the paths, the yard and the floors", () => {
  const paths = buildPaths();

  it("lie just over the drawn ground, face up, and cost little", () => {
    expect(triangles(paths)).toBeLessThan(6500);
    for (const { middle, up } of faces(paths)) {
      const over = middle.y - world.groundHeight(middle.x, middle.z);
      expect(up).toBeGreaterThan(0);
      expect(over, `${middle.x.toFixed(1)},${middle.z.toFixed(1)}`).toBeGreaterThan(0.002);
      expect(over).toBeLessThan(BLOB_SHADOW_LIFT + 0.02);
    }
  });

  it("run where the paths do, from one end of each to the other, and lie under neither bridge", () => {
    const middles = faces(paths).map((f) => f.middle);
    for (const line of PATHS) {
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]];
        const x = (a.x + b.x) / 2;
        const z = (a.z + b.z) / 2;
        // On the course the path stops: ponies come first there.
        if (courseDistance(x, z) < COURSE_HALF + 1 || brookDistance(x, z) < 3) continue;
        expect(Math.min(...middles.map((m) => Math.hypot(m.x - x, m.z - z))), `${x},${z}`).toBeLessThan(1);
      }
    }
    for (const bridge of [GREAT_BRIDGE, NORTH_BRIDGE]) for (const m of middles) expect(Math.hypot(m.x - bridge.x, m.z - bridge.z)).toBeGreaterThan(bridge.length / 2 - 1);
    // No flagstone lies on the mown course, nor in a brook.
    for (const m of middles) {
      expect(courseDistance(m.x, m.z)).toBeGreaterThan(COURSE_HALF);
      expect(brookDistance(m.x, m.z)).toBeGreaterThan(1.8);
    }
  });

  it("go in under one another where they meet, sand and all, so that the stones of two never mix", () => {
    // Over the stones of the drive at the place the way to the stables leaves it, nothing of that way is to be seen.
    const flat = paths.index ? paths.toNonIndexed() : paths;
    const at = (x: number, z: number) => {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 10, z), new THREE.Vector3(0, -1, 0));
      return ray.intersectObject(new THREE.Mesh(flat, new THREE.MeshBasicMaterial())).map((hit) => hit.point.y - world.groundHeight(x, z));
    };
    for (const [x, z] of [[-0.6, 32.7], [0.6, 36.2], [-0.7, 3.4], [7.8, -14.3]]) {
      const layers = at(x, z).sort((a, b) => b - a);
      // The stones and the sand of the one on top, then those of the one that goes under it.
      expect(layers.length, `${x},${z}`).toBeGreaterThan(2);
      const gaps = layers.slice(1).map((y, i) => layers[i] - y);
      for (const gap of gaps) expect(gap, `${x},${z}`).toBeGreaterThan(0.0015);
    }
  });

  it("arrive: at the hall's floor, at the library's, and in a round place on top of Orchard Hill", () => {
    const flat = new THREE.Mesh(paths, new THREE.MeshBasicMaterial());
    const laid = (x: number, z: number) => new THREE.Raycaster(new THREE.Vector3(x, 12, z), new THREE.Vector3(0, -1, 0)).intersectObject(flat).length;
    for (let t = 0; t <= 1; t += 0.05) {
      expect(laid(HALL_SITE.x + 0.3, -17 - 4 * t), `hall ${t}`).toBeGreaterThan(0);
      expect(laid(16 + t, -15 - 3 * t), `library ${t}`).toBeGreaterThan(0);
    }
    // The round place is paved: stones lie on its sand nearly everywhere, with a joint between them here and there.
    const round = Array.from({ length: 12 }, (_, k) => [0.6, 1.7].map((r) => ({ x: HILL.x + Math.cos(k * 0.52) * r, z: HILL.z + Math.sin(k * 0.52) * r }))).flat();
    for (const { x, z } of round) expect(laid(x, z)).toBeGreaterThan(0);
    expect(round.filter(({ x, z }) => laid(x, z) > 1).length).toBeGreaterThanOrEqual(18);
  });

  it("pave the ground round the well and in the hall", () => {
    const middles = faces(paths).map((f) => f.middle);
    const nearestTo = (x: number, z: number) => Math.min(...middles.map((m) => Math.hypot(m.x - x, m.z - z)));
    for (let k = 0; k < 8; k++) expect(nearestTo(WELL.x + Math.cos(k * 0.8) * 2.6, WELL.z + Math.sin(k * 0.8) * 2.6)).toBeLessThan(0.7);
    expect(nearestTo(HALL_SITE.x + 5, HALL_SITE.z + 2)).toBeLessThan(0.9);
    for (const m of middles) if (m.z < CASTLE.south && m.z > CASTLE.north) expect(pathDistance(m.x, m.z) < 2 || Math.hypot(m.x - WELL.x, m.z - WELL.z) < 4.6 || m.z < HALL_SITE.z + 5.2 || m.x > 10).toBe(true);
  });
});

describe("the brooks", () => {
  it("run down to the sea and never up", () => {
    for (const brook of BROOKS) {
      const levels = brookLevels(brook);
      expect(levels.length).toBeGreaterThan(10);
      expect(levels[0].y).toBeGreaterThan(BASE_HEIGHT - 0.7);
      for (let i = 1; i < levels.length; i++) expect(levels[i].y).toBeLessThanOrEqual(levels[i - 1].y + 1e-6);
      expect(levels[levels.length - 1].y).toBeLessThan(0.02);
    }
  });

  it("fill their beds: over the ground in the middle, and never over the grass beside them", () => {
    for (const brook of BROOKS) {
      for (const { x, z, y } of brookLevels(brook)) {
        expect(y).toBeGreaterThan(world.groundHeight(x, z) + 0.01);
        expect(y).toBeLessThan(BASE_HEIGHT - 0.1 + 0.45);
      }
    }
    const g = buildBrooks();
    expect(triangles(g)).toBeLessThan(1500);
    for (const { up } of faces(g)) expect(up).toBeGreaterThan(0);
  });
});
