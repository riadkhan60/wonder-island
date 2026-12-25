/** The great cloud as it lies on the runway at the party: broad soft steps for everybody to stand on, and its face over them all. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GREAT_CLOUD, GREAT_STEPS, PHOTO_PLACES, photoShot, type PhotoPlace } from "@/game/chapter/photo";
import { sizeOf } from "@/game/chapter/sizes";
import { apart, lightness } from "@/test/colours";
import { corners, bounds, paintedBetween, paintedIn, triangles } from "@/test/models";
import { openings } from "@/test/openings";
import { SCREENS, seen } from "@/test/screen";
import { alike, shadowOf } from "@/test/shadows";
import { topAt } from "../lib/geometry";
import { FACES } from "./clouds";
import { GREAT_HEAD, buildGreatFace, buildGreatSteps, greatSolids } from "./greatSteps";
import { CLOUDS, STAIRS } from "./palette";

const GROUND = 1.6;
const steps = buildGreatSteps();
const onIt = PHOTO_PLACES.filter((place) => place.row > 0);
const face = buildGreatFace("awake");

describe("the great cloud at the party", () => {
  it("is level under everybody's feet, just as high as the rules have it", () => {
    const wrong = onIt.flatMap(({ who, x, y, z }) => {
      const top = topAt(steps, x, z);
      return top !== null && Math.abs(top - y) < 0.04 ? [] : [`${who.id}: ${top?.toFixed(2)} for ${y.toFixed(2)}`];
    });
    expect(wrong).toEqual([]);
  });

  it("bulges out over the edge of every step, simpler or not, but not under the toes of whoever stands before it", () => {
    for (const shape of [steps, buildGreatSteps(true)]) for (const { front, half, top } of GREAT_STEPS) {
      const reach = (x: number) => {
        // How far to the front it still is higher than the middle of this step's riser.
        let z = front;
        while ((topAt(shape, x, z) ?? 0) > top - 0.3) z += 0.02;
        return z - front;
      };
      // Not right at the ends, where every step is rounded off by a bigger puff.
      const out = Array.from({ length: 40 }, (_, i) => reach((i / 39 - 0.5) * 2 * (half - 1.4)));
      expect(Math.max(...out), `${top}`).toBeGreaterThan(0.12);
      // In soft scallops, not a straight edge.
      expect(Math.max(...out) - Math.min(...out), `${top}`).toBeGreaterThan(0.08);
      expect(Math.max(...out), `${top}`).toBeLessThan(0.45);
    }
    for (const { who, x, y, z } of PHOTO_PLACES.filter((place) => place.row >= 0 && place.row < 11)) {
      const top = topAt(steps, x, z - Math.min(0.12, sizeOf(who).long)) ?? GROUND;
      expect(top, who.id).toBeLessThan(y + 0.05);
    }
  });

  it("is as big as the rules say, and stands on the ground all round", () => {
    const { min, max } = bounds(corners(steps));
    expect(Math.max(-min.x, max.x)).toBeLessThan(GREAT_CLOUD.half + 0.6);
    expect(Math.max(-min.x, max.x)).toBeGreaterThan(GREAT_CLOUD.half - 1);
    expect(max.y).toBeCloseTo(GREAT_CLOUD.top, 1);
    expect(min.z).toBeGreaterThan(GREAT_CLOUD.back - 0.5);
    expect(min.z).toBeLessThan(GREAT_CLOUD.back + 0.5);
    expect(min.y).toBeLessThan(GROUND - 0.05);
    // From the side and from behind there is cloud from the ground up to the last step, and no hole.
    const ray = new THREE.Raycaster();
    const mesh = new THREE.Mesh(steps, new THREE.MeshBasicMaterial());
    const open: string[] = [];
    const look = (x: number, y: number, z: number, dx: number, dz: number) => {
      ray.set(new THREE.Vector3(x, y, z), new THREE.Vector3(dx, 0, dz));
      if (ray.intersectObject(mesh).length === 0) open.push(`${x} ${y} ${z}`);
    };
    for (const { front, back, top } of GREAT_STEPS) {
      for (const share of [0.05, 0.35, 0.65, 0.92]) {
        const y = GROUND + (top - GROUND) * share;
        for (const side of [-1, 1]) look(side * 30, y, (front + back) / 2, -side, 0);
      }
    }
    for (let x = -14.5; x <= 14.5; x += 0.5) for (let y = GROUND + 0.1; y < 10; y += 0.5) look(x, y, -40, 0, 1);
    for (let x = -14.5; x <= 14.5; x += 0.5) for (let y = GROUND + 0.1; y < 10; y += 0.25) if (Math.abs(x) < 9) look(x, y, 10, 0, -1);
    expect(open).toEqual([]);
  });

  it("is whole: from wherever a camera may look at it one sees its outside, and never into it", () => {
    const shots = [
      ...SCREENS.map(([wide, high]) => ({ from: `the photograph at ${wide}x${high}`, aspect: wide / high, shot: photoShot(wide / high) })),
      // All round it, from behind Milo near by and further off, and from the air.
      ...Array.from({ length: 24 }, (_, i) => (i / 24) * 2 * Math.PI).flatMap((turn) =>
        [[24, 3.4, 4], [24, 9, 5], [34, 6, 6]].map(([far, y, lookY]) => ({ from: `${((turn * 180) / Math.PI).toFixed(0)} degrees round, ${far} m off, ${y} m high`, aspect: 16 / 9, shot: { x: Math.sin(turn) * far, y, z: -12 + Math.cos(turn) * far * 0.8, lookX: 0, lookY, lookZ: -12 } })),
      ),
      // Right before the steps, looking up at them.
      ...[-12, -6, 0, 6, 12].flatMap((x) => [3, 5, 9].map((y) => ({ from: `before it at ${x}, ${y} m high`, aspect: 16 / 9, shot: { x, y, z: 6, lookX: x * 0.6, lookY: y + 2, lookZ: -12 } }))),
      // Close behind it, where the folds between its puffs are the deepest.
      ...[2.2, 2.44, 3.04, 3.28].map((y) => ({ from: `behind it, ${y} m high`, aspect: 16 / 9, shot: { x: -8.4, y, z: -25.5, lookX: -5.6, lookY: 9, lookZ: -14 } })),
    ];
    const open = shots.flatMap(({ from, shot, aspect }) => {
      const found = openings(steps, shot, aspect).filter((spot) => spot.y > GROUND);
      return found.length ? [`${from}: ${found.length}, as at ${found[0].x.toFixed(1)}, ${found[0].y.toFixed(1)}, ${found[0].z.toFixed(1)}`] : [];
    });
    expect(open).toEqual([]);
  });

  it("has a soft back higher than he can hop, so that nobody falls down behind it", () => {
    for (let x = -15; x <= 15; x += 1) {
      const top = Math.max(...[-19.6, -20.2, -20.8].map((z) => topAt(steps, x, z) ?? 0));
      expect(top, `${x}`).toBeGreaterThan(GREAT_STEPS[10].top + 0.9);
    }
  });

  it("looks over everybody's heads, on every screen: its eyes and its smile are to be seen", () => {
    // The lowest of its mouth, and the eyes, in the picture.
    const { min, max } = bounds(corners(face));
    const at = { x: 0, y: min.y, z: max.z };
    const tall = PHOTO_PLACES.filter((place): place is PhotoPlace => place.row >= 0);
    for (const [wide, high] of SCREENS) {
      const aspect = wide / high;
      const shot = photoShot(aspect);
      const mouth = seen(at, shot, aspect);
      const [left, right] = [min.x, max.x].map((x) => seen({ x: x * 0.3, y: min.y, z: max.z }, shot, aspect).x);
      for (const { who, x, y, z } of tall) {
        const { wide: half, tall: up } = sizeOf(who);
        const head = seen({ x, y: y + up, z }, shot, aspect);
        const [a, b] = [x - half * 0.5, x + half * 0.5].map((px) => seen({ x: px, y: y + up, z }, shot, aspect).x);
        if (b < left || a > right) continue;
        expect(head.y, `${who.id} before its smile at ${wide}x${high}`).toBeLessThan(mouth.y + 0.004);
      }
      expect(seen({ x: 0, y: max.y, z: max.z }, shot, aspect).y).toBeLessThan(0.98);
    }
  });

  it("its face lies on its head, as big as a child can see from where he comes in", () => {
    const { min, max } = bounds(corners(face));
    expect(max.x - min.x).toBeGreaterThan(5.5);
    expect(max.y - min.y).toBeGreaterThan(1.9);
    expect(max.y).toBeLessThan(GREAT_CLOUD.top);
    const head = new THREE.Mesh(steps, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const ray = new THREE.Raycaster();
    for (const [x, y, z] of corners(face)) {
      ray.set(new THREE.Vector3(x, y, z + 0.4), new THREE.Vector3(0, 0, -1));
      const [hit] = ray.intersectObject(head);
      expect(hit, `${x.toFixed(2)} ${y.toFixed(2)}`).toBeDefined();
      // Over the cloud by a hair, and never under it.
      expect(hit.distance, `${x.toFixed(2)} ${y.toFixed(2)}`).toBeGreaterThan(0.4);
      expect(hit.distance, `${x.toFixed(2)} ${y.toFixed(2)}`).toBeLessThan(0.75);
    }
    for (const look of FACES) expect(triangles(buildGreatFace(look)), look).toBeLessThan(700);
    expect(GREAT_HEAD.y + GREAT_HEAD.sy).toBeCloseTo(GREAT_CLOUD.top, 5);
  });

  it("is white and warm above and a soft blue in its folds, never grey, and not too much for a phone", () => {
    expect(paintedIn(face, CLOUDS.eye).length).toBeGreaterThan(20);
    const { color, position } = steps.attributes;
    let [bright, dull] = [0, 1];
    for (let i = 0; i < position.count; i++) {
      const light = lightness(`#${new THREE.Color().fromBufferAttribute(color as THREE.BufferAttribute, i).getHexString()}`);
      bright = Math.max(bright, light);
      dull = Math.min(dull, light);
    }
    expect(bright).toBeGreaterThan(0.93);
    expect(dull).toBeGreaterThan(0.72);
    expect(triangles(steps)).toBeLessThan(17_200);
  });

  it("has a simpler shape for the eye that is far off, which looks the same from there and is as whole", () => {
    const simple = buildGreatSteps(true);
    expect(triangles(simple)).toBeLessThan(9_000);
    expect(triangles(simple)).toBeLessThan(triangles(steps) * 0.55);
    // Its outline from in front, from the side, from behind and from above, in squares of a quarter of a metre.
    for (const [x, y, z] of [[0, 0.1, 1], [0.8, 0.3, 0.6], [-1, 0.2, 0], [0.3, 0.2, -1], [0, 1, 0.2]]) {
      const way = new THREE.Vector3(x, y, z).normalize();
      expect(alike(shadowOf(steps, way, 0.25), shadowOf(simple, way, 0.25)), `${x}, ${y}, ${z}`).toBeGreaterThan(0.98);
    }
    // Nobody hangs in the air over it, or stands deep in it.
    const wrong = onIt.flatMap(({ who, x, y, z }) => (Math.abs((topAt(simple, x, z) ?? 0) - y) < 0.05 ? [] : [who.id]));
    expect(wrong).toEqual([]);
    // Each corner of the one is close to the other's surface, and neither is anywhere bigger.
    expect(bounds(corners(simple)).min.distanceTo(bounds(corners(steps)).min)).toBeLessThan(0.15);
    expect(bounds(corners(simple)).max.distanceTo(bounds(corners(steps)).max)).toBeLessThan(0.15);
    const shots = [
      ...SCREENS.map(([wide, high]) => ({ aspect: wide / high, shot: photoShot(wide / high) })),
      ...Array.from({ length: 16 }, (_, i) => (i / 16) * 2 * Math.PI).flatMap((turn) =>
        [[42, 3.4, 4], [42, 12, 5]].map(([far, y, lookY]) => ({ aspect: 16 / 9, shot: { x: Math.sin(turn) * far, y, z: -12 + Math.cos(turn) * far, lookX: 0, lookY, lookZ: -12 } })),
      ),
    ];
    const open = shots.flatMap(({ shot, aspect }) => openings(simple, shot, aspect).filter((spot) => spot.y > GROUND).map(({ x, y, z }) => `from ${shot.x.toFixed(0)}, ${shot.y}, ${shot.z.toFixed(0)}: ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`));
    expect(open).toEqual([]);
  });

  it("is dimmer and bluer in the folds between the puffs of a step, and where the next one stands on it", () => {
    GREAT_STEPS.forEach(({ front, half, top }, i) => {
      const before = (z: number) => Math.abs(z - front) < 0.5;
      const edge = paintedBetween(steps, STAIRS[i], CLOUDS.shade).filter((p) => before(p.z) && p.y > top - 0.3 && p.y < top + 0.35 && Math.abs(p.x) < half - 0.5);
      const plain = paintedIn(steps, STAIRS[i]);
      const folds = edge.filter((p) => !plain.some((other) => other.distanceTo(p) < 1e-4));
      // Two rows of corners meet in every fold, and there are folds from one end to the other.
      expect(folds.length, STAIRS[i]).toBeGreaterThan(14);
      const across = folds.map((p) => p.x);
      expect(Math.max(...across) - Math.min(...across), STAIRS[i]).toBeGreaterThan(half);
    });
  });

  it("goes up through a pale rainbow, each step in a colour of its own, so that it never looks like a wall", () => {
    expect(STAIRS).toHaveLength(GREAT_STEPS.length);
    STAIRS.forEach((tint, i) => {
      expect(lightness(tint), tint).toBeGreaterThan(0.84);
      // One step on it is another shade already, and two steps on another colour.
      if (i > 0) expect(apart(tint, STAIRS[i - 1]), `${STAIRS[i - 1]} and ${tint}`).toBeGreaterThan(0.03);
      if (i > 1) expect(apart(tint, STAIRS[i - 2]), `${STAIRS[i - 2]} and ${tint}`).toBeGreaterThan(0.06);
    });
    const { color, position } = steps.attributes;
    GREAT_STEPS.forEach(({ front, half, top }, i) => {
      // What is to be seen of a step from the front: the level part, and the edge of it from one end to the other.
      const shown = Array.from({ length: position.count }, (_, k) => k).filter((k) => Math.abs(position.getY(k) - top) < 0.12 && Math.abs(position.getZ(k) - front) < 0.5 && Math.abs(position.getX(k)) < half - 0.5);
      expect(shown.length, STAIRS[i]).toBeGreaterThan(12);
      const own = shown.filter((k) => apart(`#${new THREE.Color().fromBufferAttribute(color as THREE.BufferAttribute, k).getHexString()}`, STAIRS[i]) < 0.05);
      expect(own.length / shown.length, STAIRS[i]).toBeGreaterThan(0.4);
    });
    // Its head and its shoulders stay white.
    expect(paintedIn(steps, CLOUDS.great).length).toBeGreaterThan(60);
  });

  it("carries Milo on every step, and stops him at its back", () => {
    const solids = greatSolids();
    const over = (x: number, z: number) => Math.max(...solids.map((solid) => (solid.shape === "block" && Math.abs(x - solid.x) <= solid.halfWide && Math.abs(z - solid.z) <= solid.halfDeep ? solid.y + solid.half : -Infinity)));
    for (const { front, back, half, top } of GREAT_STEPS) for (const x of [-half + 0.1, 0, half - 0.1]) for (const z of [front - 0.05, back + 0.05]) expect(over(x, z), `${x} ${z}`).toBeCloseTo(top, 5);
    for (const x of [-14, -5, 0, 9]) expect(over(x, -20.5)).toBeGreaterThan(GREAT_STEPS[10].top + 1.8);
    // Nothing of it is in the way before the first step, where the golden star is.
    expect(over(0, GREAT_STEPS[0].front + 0.1)).toBe(-Infinity);
  });
});
