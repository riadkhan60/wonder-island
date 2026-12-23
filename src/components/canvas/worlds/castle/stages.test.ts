import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { HALL_TABLES, standingRounds, supportHeight } from "@/game/world/castle/layout";
import { CASTLE, HALL_SITE, LIBRARY_SITE, MOAT } from "@/game/world/castle/sites";
import { bounds, corners, facesOf, ready, triangles } from "@/test/models";
import { topAt } from "../../lib/geometry";
import { EASEL, LINE, LOOSE, ON_TOWER, POLES, SHELF, TAPESTRY_AT, TROLLEY, loosePlace, onEasel, tapestryPlace } from "./castleKit";
import { CLOTH } from "./palette";
import { STAGES, buildStage, stageOf, type Stage } from "./stages";
import { BANNER, BOOK, FLAG, TALE } from "./wordModels";

const built = new Map(STAGES.map((stage) => [stage, buildStage(stage)] as const));
const stage = (name: Stage) => built.get(name)!;
const ray = new THREE.Raycaster();
const both = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
/** How far it is from a point to the furniture, looking one way; Infinity where there is none. */
function ahead(name: Stage, from: { x: number; y: number; z: number }, way: [number, number, number]): number {
  const mesh = new THREE.Mesh(stage(name), both);
  ray.set(new THREE.Vector3(from.x, from.y, from.z), new THREE.Vector3(...way).normalize());
  return ray.intersectObject(mesh)[0]?.distance ?? Infinity;
}

describe("the furniture of the word games", () => {
  it("is painted and light", () => {
    for (const [name, model] of built) {
      ready(model);
      expect(triangles(model), name).toBeLessThan(1700);
      expect(triangles(model), name).toBeGreaterThan(60);
    }
  });

  it("is there for each game, and for a story of three, four and five pictures", () => {
    const game = (id: string, state: object) => stageOf({ id, state } as never);
    expect(game("spelling", {})).toBe("spelling");
    expect(game("rhyming", {})).toBe("rhyming");
    expect(game("shelving", {})).toBe("shelving");
    expect([3, 4, 5].map((n) => game("telling", { laid: Array.from({ length: n }) }))).toEqual(["telling-3", "telling-4", "telling-5"]);
    // Without room for the line of loose pictures there is the tapestry alone.
    const story = { id: "telling", state: { laid: [0, 1, 2, 3] } } as never;
    expect(stageOf(story, false)).toBe("tapestry-4");
    const before = (name: Stage) => bounds(corners(stage(name))).max.z - TAPESTRY_AT.z;
    expect(before("telling-4")).toBeGreaterThan(2.5);
    expect(before("tapestry-4")).toBeLessThan(0.2);
    // Each of the other games has one place to be played at, line or no line.
    for (const id of ["spelling", "rhyming", "shelving"]) expect(stageOf({ id, state: {} } as never, false)).toBe(id);
  });

  it("stands on the ground and nowhere in a wall, a tower or a table", () => {
    for (const [name, model] of built) {
      const points = corners(model);
      // The tapestry alone hangs on its wall.
      if (name.startsWith("tapestry")) continue;
      const low = points.filter((p) => p.y < supportHeight(p.x, p.z) + 0.06);
      expect(low.length, name).toBeGreaterThan(3);
      for (const p of low) expect(p.y, name).toBeGreaterThan(supportHeight(p.x, p.z) - 0.6);
      const { min, max } = bounds(points);
      expect(min.y, name).toBeLessThan(supportHeight((min.x + max.x) / 2, (min.z + max.z) / 2) + 0.3);
      for (const round of standingRounds()) for (const p of low) expect(Math.hypot(p.x - round.x, p.z - round.z), `${name} ${round.x} ${round.z}`).toBeGreaterThan(round.reach);
    }
    const hall = bounds(corners(stage("telling-5")));
    expect(hall.min.z).toBeGreaterThan(CASTLE.north + CASTLE.thick / 2 - 0.01);
    expect(Math.max(hall.max.x - HALL_SITE.x, HALL_SITE.x - hall.min.x)).toBeLessThan(HALL_SITE.halfX - CASTLE.thick / 2);
    // The line before the tapestry has room between the two tables.
    const low = bounds(corners(stage("telling-5")).filter((p) => p.y < supportHeight(p.x, p.z) + 1));
    for (const table of HALL_TABLES) expect(Math.min(Math.abs(low.min.x - table.x), Math.abs(low.max.x - table.x))).toBeGreaterThan(table.halfX);
    for (const p of corners(stage("shelving"))) expect(Math.hypot(p.x - LIBRARY_SITE.x, p.z - LIBRARY_SITE.z)).toBeLessThan(LIBRARY_SITE.radius - CASTLE.thick / 2 - 0.2);
    for (const p of corners(stage("spelling"))) expect(p.x).toBeGreaterThan(-MOAT.inner.halfX + 0.4);
  });

  it("has the picture and the three letters of Moat Letters lying on its board", () => {
    const { back } = EASEL;
    const inward: [number, number, number] = [0, -Math.sin(back), -Math.cos(back)];
    for (const [across, up] of [[0, EASEL.picture], [-0.8, EASEL.picture + 0.8], [0.8, EASEL.picture - 0.8], ...[-1, 0, 1].map((i) => [i * EASEL.apart, EASEL.slots])]) {
      const gap = ahead("spelling", onEasel(across, up, 0.06), inward);
      expect(gap).toBeGreaterThan(0.005);
      expect(gap).toBeLessThan(0.09);
    }
  });

  it("holds up every banner, on the line, on the poles and on the tower", () => {
    const line = [0, 1, 2, 3].map((i) => LINE.z - (i - 1.5) * LINE.apart);
    for (const z of line) {
      // The line runs just behind the rod of each, and nothing stands before it.
      expect(ahead("rhyming", { x: LINE.x + 0.5, y: LINE.y, z }, [-1, 0, 0])).toBeLessThan(0.6);
      for (const down of [0.5, 1.5]) for (const side of [-0.6, 0, 0.6]) expect(ahead("rhyming", { x: LINE.x + 6, y: LINE.y - down, z: z + side }, [-1, 0, 0])).toBeGreaterThan(6);
    }
    // A pole stands behind the middle of each banner that is hung up.
    for (const k of [-1, 1]) {
      const gap = ahead("rhyming", { x: POLES.x + 0.05, y: POLES.y - 1, z: LINE.z + k * POLES.across }, [-1, 0, 0]);
      expect(gap).toBeGreaterThan(0.05);
      expect(gap).toBeLessThan(0.3);
      expect(ahead("rhyming", { x: POLES.x + 6, y: POLES.y - 1, z: LINE.z + k * POLES.across + 0.5 }, [-1, 0, 0])).toBeGreaterThan(6);
    }
    expect(ahead("rhyming", { x: ON_TOWER.x + 1, y: ON_TOWER.y, z: ON_TOWER.z }, [-1, 0, 0])).toBeLessThan(1.1);
    // What is hung up is over the line, to be seen above what is still to choose from.
    expect(POLES.y - BANNER.high * POLES.size).toBeGreaterThan(LINE.y);
    expect(ON_TOWER.y - BANNER.high * ON_TOWER.size).toBeGreaterThan(LINE.y);
    expect(LINE.y - Math.max(BANNER.high * LINE.size, FLAG.high * LINE.flag)).toBeGreaterThan(supportHeight(LINE.x, LINE.z));
  });

  it("has a place on the tapestry for each picture of the story, and a line for them before it", () => {
    for (const count of [3, 4, 5]) {
      const name = `telling-${count}` as Stage;
      for (let place = 0; place < count; place++) {
        const at = tapestryPlace(place, count);
        for (const [dx, dy] of [[0, 0], [-0.9, 0.9], [0.9, -0.9]]) {
          const gap = ahead(name, { x: at.x + dx, y: at.y + dy, z: at.z + 0.03 }, [0, 0, -1]);
          expect(gap, `${name} ${place}`).toBeGreaterThan(0.005);
          expect(gap, `${name} ${place}`).toBeLessThan(0.06);
        }
        const loose = loosePlace(place, count);
        // The line is right over the picture that hangs from it.
        const top = loose.y + (TALE.wide / 2) * LOOSE.size;
        expect(ahead(name, { x: loose.x, y: top - 0.3, z: loose.z - 0.02 }, [0, 1, 0]), `${name} ${place}`).toBeLessThan(0.45);
      }
      // So many dots over each place as it comes in the story: one over the first, two over the second.
      const gold = facesOf(stage(name)).filter((f) => f.is(CLOTH.gold) && f.middle.z > TAPESTRY_AT.z - 0.05);
      const dots = Array.from({ length: count }, (_, place) => {
        const at = tapestryPlace(place, count);
        const over = gold.filter((f) => Math.abs(f.middle.x - at.x) < TAPESTRY_AT.apart / 2 && Math.abs(f.middle.y - (at.y + TALE.wide / 2 + 0.2)) < 0.12);
        // Dots stand apart from each other: count the runs of them from left to right.
        const xs = over.map((f) => f.middle.x).sort((a, b) => a - b);
        return xs.reduce((sum, x, i) => (i === 0 || x - xs[i - 1] > 0.08 ? sum + 1 : sum), 0);
      });
      expect(dots, name).toEqual(Array.from({ length: count }, (_, place) => place + 1));
      expect(TAPESTRY_AT.y - TALE.wide / 2).toBeGreaterThan(LOOSE.y + (TALE.wide / 2) * LOOSE.size);
    }
  });

  it("carries the books: the shelf where they belong, and the trolley right under it", () => {
    const model = stage("shelving");
    for (const across of [-3.2, -1.6, 0, 1.6, 3.2]) {
      expect(topAt(model, SHELF.x + across, SHELF.z), String(across)).toBeCloseTo(SHELF.y, 2);
      expect(topAt(model, TROLLEY.x + across, TROLLEY.z), String(across)).toBeCloseTo(TROLLEY.y, 2);
    }
    expect(TROLLEY.y + BOOK.high * TROLLEY.size).toBeLessThan(SHELF.y);
  });
});
