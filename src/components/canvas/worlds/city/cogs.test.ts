import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { drivenAngle } from "@/game/logic/gears";
import { GREAT_GEARS, GREAT_TOOTH, greatGearAngle } from "@/game/world/city/greatGears";
import { corners, facesOf, paintedIn, triangles } from "@/test/models";
import { buildCog, COG_THICK, cogOutline, cogReach, type CogLook } from "./cogs";

const LOOK: CogLook = { face: "#c97b42", side: "#a15d30", hub: "#ffd97a", mark: "#fff6e4", spokes: 5 };

/** True when a point is inside a closed outline. */
function inside(outline: readonly THREE.Vector2[], x: number, y: number): boolean {
  let within = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [a, b] = [outline[i], outline[j]];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) within = !within;
  }
  return within;
}
/** An outline turned about its middle and put in its place. */
const placed = (outline: readonly THREE.Vector2[], x: number, y: number, angle: number) =>
  outline.map((p) => new THREE.Vector2(x + p.x * Math.cos(angle) - p.y * Math.sin(angle), y + p.x * Math.sin(angle) + p.y * Math.cos(angle)));

describe("the cogs of Cogwheel City", () => {
  it.each([8, 12, 22, 30])("have %i teeth, the first of them pointing right, and valleys between them", (teeth) => {
    const { root, tip } = cogReach(teeth, GREAT_TOOTH);
    const outline = cogOutline(teeth, GREAT_TOOTH);
    const at = (angle: number, radius: number) => inside(outline, Math.cos(angle) * radius, Math.sin(angle) * radius);
    for (let k = 0; k < teeth; k++) {
      const tooth = (k * Math.PI * 2) / teeth;
      expect(at(tooth, tip - 0.02), `tooth ${k}`).toBe(true);
      expect(at(tooth + Math.PI / teeth, root + 0.04), `the gap after tooth ${k}`).toBe(false);
      expect(at(tooth + Math.PI / teeth, root - 0.04)).toBe(true);
    }
  });

  it("never run into each other: whatever the time, a tooth of each great gear lies in a gap of the next", () => {
    const outlines = GREAT_GEARS.map((gear) => cogOutline(gear.teeth, GREAT_TOOTH));
    for (let t = 0; t < 12; t += 0.173) {
      for (let i = 1; i < GREAT_GEARS.length; i++) {
        const [a, b] = [GREAT_GEARS[i - 1], GREAT_GEARS[i]];
        const [one, two] = [placed(outlines[i - 1], a.x, a.y, greatGearAngle(a, t)), placed(outlines[i], b.x, b.y, greatGearAngle(b, t))];
        for (const p of one) if (Math.hypot(p.x - b.x, p.y - b.y) < b.radius + 0.5) expect(inside(two, p.x, p.y), `${i - 1} in ${i} after ${t} s`).toBe(false);
        for (const p of two) if (Math.hypot(p.x - a.x, p.y - a.y) < a.radius + 0.5) expect(inside(one, p.x, p.y), `${i} in ${i - 1} after ${t} s`).toBe(false);
      }
    }
  });

  it("do so at the size of the gears on Gordon's board too, for every pair of sizes", () => {
    for (const from of [8, 12, 16]) {
      for (const to of [8, 12, 16]) {
        const per = 0.05;
        const a = { x: 0, y: 0, teeth: from };
        const b = { x: (from + to) * per * Math.cos(0.6), y: (from + to) * per * Math.sin(0.6), teeth: to };
        for (let angle = 0; angle < 1; angle += 0.07) {
          const [one, two] = [placed(cogOutline(from, per), 0, 0, angle), placed(cogOutline(to, per), b.x, b.y, drivenAngle(a, b, angle))];
          expect(one.some((p) => inside(two, p.x, p.y)) || two.some((p) => inside(one, p.x, p.y)), `${from} and ${to} at ${angle}`).toBe(false);
        }
      }
    }
  });

  it("are flat and thick, with holes to look through between the spokes, a hub, and one tooth painted to be seen going round", () => {
    const cog = buildCog(22, GREAT_TOOTH, LOOK);
    const { tip } = cogReach(22, GREAT_TOOTH);
    const all = corners(cog);
    expect(Math.max(...all.map((p) => Math.hypot(p.x, p.y)))).toBeCloseTo(tip, 2);
    const flat = facesOf(cog).filter((face) => face.is(LOOK.face));
    expect(Math.max(...flat.map((face) => face.middle.z))).toBeCloseTo(COG_THICK / 2, 3);
    expect(Math.min(...flat.map((face) => face.middle.z))).toBeCloseTo(-COG_THICK / 2, 3);
    const mesh = new THREE.Mesh(cog, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const through = (angle: number, radius: number) => new THREE.Raycaster(new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 5), new THREE.Vector3(0, 0, -1)).intersectObject(mesh).length === 0;
    const row = Array.from({ length: 90 }, (_, i) => through((i * Math.PI * 2) / 90, 1.8));
    expect(row.filter(Boolean).length).toBeGreaterThan(45);
    expect(row.filter((open, i) => open !== row[(i + 89) % 90])).toHaveLength(10);
    // The marked tooth is the one at angle nothing.
    const mark = paintedIn(cog, LOOK.mark!);
    expect(mark.length).toBeGreaterThan(5);
    for (const p of mark) expect(Math.abs(Math.atan2(p.y, p.x))).toBeLessThan(0.2);
    expect(Math.max(...paintedIn(cog, LOOK.hub).map((p) => Math.hypot(p.x, p.y)))).toBeLessThan(1);
    expect(triangles(cog)).toBeLessThan(700);
  });

  it("can be small and whole, with no holes in them", () => {
    const cog = buildCog(8, 0.05, { ...LOOK, spokes: 0 });
    expect(triangles(cog)).toBeLessThan(220);
    const mesh = new THREE.Mesh(cog, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    for (let a = 0; a < 6; a += 0.4) expect(new THREE.Raycaster(new THREE.Vector3(Math.cos(a) * 0.25, Math.sin(a) * 0.25, 5), new THREE.Vector3(0, 0, -1)).intersectObject(mesh).length).toBeGreaterThan(0);
  });
});
