import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { STRIPED_TENTS } from "@/game/world/airfield/layout";
import { TENT_RADIUS } from "@/game/world/airfield/sites";
import { apart } from "@/test/colours";
import { bounds, corners, facesOf, holes, lookingDownOn, out, paintedIn, ready, triangles } from "@/test/models";
import { paint } from "../../lib/geometry";
import { PAINT } from "./palette";
import { buildTent, buildTents, TENT_SIDES, tentShell } from "./tents";

const IDS = ["round", "square", "corners"] as const;
const { PI, cos, sin, hypot, round } = Math;

/** How far a tent with so many sides reaches from its middle, seen from above: one of its sides looks along +z. */
function plan(sides: number, angle: number): number {
  const turn = (PI * 2) / sides;
  return (TENT_RADIUS * cos(PI / sides)) / cos(angle - round(angle / turn) * turn);
}
/** Directions all round, none of them along a seam. */
const ROUND = Array.from({ length: 144 }, (_, i) => ((i + 0.37) / 144) * PI * 2);

describe("the striped tents", () => {
  it.each(IDS)("the %s one shows its own plan from above, as wide as the map says", (id) => {
    const down = lookingDownOn(facesOf(buildTent(id)));
    for (const angle of ROUND) {
      const far = plan(TENT_SIDES[id], angle);
      expect(down(sin(angle) * far * 0.97, cos(angle) * far * 0.97), `${angle}`).not.toBeNull();
      expect(down(sin(angle) * far * 1.02, cos(angle) * far * 1.02), `${angle}`).toBeNull();
    }
    // From twenty-six metres up a child has to see at a glance which is which.
    if (id === "square") expect(plan(4, 0)).toBeLessThan(TENT_RADIUS * 0.75);
    if (id === "corners") expect(plan(3, 0)).toBeLessThan(TENT_RADIUS * 0.55);
  });

  it.each(IDS)("the %s one is striped in red and cream, and every stripe runs from the ground up to the top of the roof", (id) => {
    const tent = buildTent(id);
    const mesh = new THREE.Mesh(tent, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const faces = facesOf(tent);
    const down = lookingDownOn(faces);
    const cloth = (angle: number, height: number) => {
      const way = new THREE.Vector3(sin(angle), 0, cos(angle));
      const hit = new THREE.Raycaster(way.clone().multiplyScalar(9).setY(height), way.clone().negate()).intersectObject(mesh)[0];
      return `#${faces[hit.faceIndex!].colour.getHexString()}`;
    };
    const roof = (angle: number, share: number) => {
      const far = plan(TENT_SIDES[id], angle) * share;
      return `#${down(sin(angle) * far, cos(angle) * far)!.colour.getHexString()}`;
    };
    let [changes, flap] = [0, 0];
    ROUND.forEach((angle, i) => {
      const colour = roof(angle, 0.6);
      expect([PAINT.red, PAINT.cream], `${angle}`).toContain(colour);
      if (roof(ROUND[(i + 1) % ROUND.length], 0.6) !== colour) changes++;
      for (const share of [0.3, 0.9]) expect(roof(angle, share), `${angle} ${share}`).toBe(colour);
      const wall = cloth(angle, 1.45);
      if (wall === PAINT.sky) flap++;
      else expect(wall, `${angle}`).toBe(colour);
    });
    expect(flap).toBeGreaterThan(0);
    expect(flap).toBeLessThan(ROUND.length / 12);
    // Stripes about as wide on one tent as on the next, and no two of one colour side by side.
    const girth = (id === "round" ? 2 * PI : TENT_SIDES[id] * 2 * sin(PI / TENT_SIDES[id])) * TENT_RADIUS;
    expect(changes % 2).toBe(0);
    expect(girth / changes).toBeGreaterThan(1.6);
    expect(girth / changes).toBeLessThan(2.05);
  });

  it("are alike from the ground: as high as each other, in the same colours, each with a blue flap that is closed, to the front", () => {
    const [first, ...others] = IDS.map((id) => {
      const tent = buildTent(id);
      ready(tent);
      expect(triangles(tent)).toBeLessThan(340);
      expect(holes(tent, 500)).toEqual([]);
      // Someone small who stands at the wall and looks up sees the inside of the edge of the roof, not the sky.
      const faces = facesOf(tent);
      const cloth = new THREE.Mesh(tent, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      for (const angle of ROUND) {
        const far = plan(TENT_SIDES[id], angle) * 0.985;
        const [over] = new THREE.Raycaster(new THREE.Vector3(sin(angle) * far, 0.6, cos(angle) * far), new THREE.Vector3(0, 1, 0)).intersectObject(cloth);
        expect(faces[over.faceIndex!].looks.y, `${angle}`).toBeLessThan(-0.5);
      }
      const points = corners(tent);
      const flap = paintedIn(tent, PAINT.sky).filter((p) => p.y < 2);
      const front = plan(TENT_SIDES[id], 0);
      expect(bounds(flap).max.y).toBeGreaterThan(1.5);
      expect(bounds(flap).min.y).toBeLessThan(0.05);
      for (const p of flap) {
        expect(Math.abs(p.x)).toBeLessThan(0.75);
        expect(p.z).toBeGreaterThan(front - 0.25);
        expect(p.z).toBeLessThan(front);
      }
      // Whatever stands up over the roof is slim.
      expect(Math.max(...points.filter((p) => p.y > STRIPED_TENTS[0].height).map(out))).toBeLessThan(0.9);
      const colours = [...new Set(facesOf(tent).map((face) => `#${face.colour.getHexString()}`))].sort();
      return { high: bounds(points).max.y, low: bounds(points).min.y, colours };
    });
    for (const other of others) expect(other).toEqual(first);
    expect(first.low).toBeLessThan(-0.3);
    expect(apart(PAINT.red, PAINT.cream)).toBeGreaterThan(0.2);
  });

  it.each(IDS)("have a roof that Milo can come down on: the %s one's is where it is drawn, all the way to its edge", (id) => {
    const { vertices, indices } = tentShell(id);
    const shell = new THREE.BufferGeometry();
    shell.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
    shell.setIndex([...indices]);
    shell.computeVertexNormals();
    paint(shell, PAINT.red);
    const roof = lookingDownOn(facesOf(shell));
    const drawn = lookingDownOn(facesOf(buildTent(id)));
    const height = (face: { corners: readonly THREE.Vector3[]; looks: THREE.Vector3 }, x: number, z: number) => face.corners[0].y - ((x - face.corners[0].x) * face.looks.x + (z - face.corners[0].z) * face.looks.z) / face.looks.y;
    for (const angle of ROUND) {
      for (const share of [0.97, 0.75, 0.5, 0.25]) {
        const far = plan(TENT_SIDES[id], angle) * share;
        const [x, z] = [sin(angle) * far, cos(angle) * far];
        expect(Math.abs(height(roof(x, z)!, x, z) - height(drawn(x, z)!, x, z)), `${angle} ${share}`).toBeLessThan(0.02);
        // Gentle enough to walk about on, except right at the pole.
        expect(Math.acos(roof(x, z)!.looks.y) * (180 / PI)).toBeLessThan(50);
      }
    }
    expect(indices.length / 3).toBeLessThan(120);
  });

  it("stand where the map has them, all three in one piece", () => {
    const points = corners(buildTents());
    for (const tent of STRIPED_TENTS) {
      const mine = points.filter((p) => hypot(p.x - tent.x, p.z - tent.z) < TENT_RADIUS + 0.3);
      expect(bounds(mine).max.y).toBeGreaterThan(tent.y + tent.height);
      expect(Math.max(...mine.map((p) => hypot(p.x - tent.x, p.z - tent.z)))).toBeGreaterThan(TENT_RADIUS * 0.99);
      // The flap looks the way the tent does.
      const flap = paintedIn(buildTents(), PAINT.sky).filter((p) => hypot(p.x - tent.x, p.z - tent.z) < TENT_RADIUS && p.y < tent.y + 1.7);
      const middle = bounds(flap).min.add(bounds(flap).max).multiplyScalar(0.5);
      expect(Math.atan2(middle.x - tent.x, middle.z - tent.z)).toBeCloseTo(tent.yaw, 1);
    }
    expect(points.filter((p) => !STRIPED_TENTS.some((tent) => hypot(p.x - tent.x, p.z - tent.z) < TENT_RADIUS + 0.02))).toEqual([]);
  });
});
