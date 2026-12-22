import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FISH_LENGTH } from "@/game/world/reef/life";
import { SUN } from "@/game/world/light";
import { buildBubble, buildFish, buildRayHalf, buildSunbeam, buildWhale } from "./creatures";
import { FISH_PARTS, RAY, WHALE_SKIN } from "./palette";

const triangles = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

/** Every corner of a model. */
function corners(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const positions = geometry.attributes.position;
  return Array.from({ length: positions.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, i));
}

/** How far apart the highest and lowest of some points are along one axis. */
const extent = (points: THREE.Vector3[], axis: "x" | "y" | "z") =>
  points.length === 0 ? 0 : Math.max(...points.map((p) => p[axis])) - Math.min(...points.map((p) => p[axis]));

const mean = (points: THREE.Vector3[], axis: "x" | "y" | "z") => points.reduce((sum, p) => sum + p[axis], 0) / points.length;

/** Half way between the furthest of some points one way and the furthest the other way. */
const middle = (points: THREE.Vector3[], axis: "x" | "y" | "z") => (Math.max(...points.map((p) => p[axis])) + Math.min(...points.map((p) => p[axis]))) / 2;

/** Whether the corner at `i` is painted in a colour. */
function isPainted(geometry: THREE.BufferGeometry, i: number, hex: string): boolean {
  const colour = new THREE.Color(hex);
  const colors = geometry.attributes.color;
  return Math.abs(colors.getX(i) - colour.r) < 0.004 && Math.abs(colors.getY(i) - colour.g) < 0.004 && Math.abs(colors.getZ(i) - colour.b) < 0.004;
}

/** The corners of a model painted in any of these colours. */
function paintedIn(geometry: THREE.BufferGeometry, ...hexes: string[]): THREE.Vector3[] {
  return corners(geometry).filter((_, i) => hexes.some((hex) => isPainted(geometry, i, hex)));
}

/** How much each corner takes the instance's colour, and how far it sways. */
const tintOf = (geometry: THREE.BufferGeometry, i: number) => geometry.attributes.traits.getX(i);
const swayOf = (geometry: THREE.BufferGeometry, i: number) => geometry.attributes.traits.getY(i);

/** How opaque each corner is painted. */
const alphaOf = (geometry: THREE.BufferGeometry, i: number) => geometry.attributes.color.getW(i);

describe("a little fish", () => {
  const fish = buildFish();
  const all = corners(fish);

  it("is as long as the fish of the shoals, slim, and not too tall", () => {
    expect(extent(all, "z")).toBeGreaterThan(FISH_LENGTH - 0.02);
    expect(extent(all, "z")).toBeLessThan(FISH_LENGTH + 0.02);
    expect(Math.abs(mean([bounds(fish).min, bounds(fish).max], "z"))).toBeLessThan(0.03);
    expect(extent(all, "x")).toBeLessThan(0.24);
    expect(extent(all, "y")).toBeLessThan(0.34);
  });

  it("swims nose first along +z: eyes at the front, a pointed nose, and a tall tail fin behind", () => {
    const eyes = paintedIn(fish, FISH_PARTS.eye);
    expect(eyes.length).toBeGreaterThan(0);
    for (const eye of eyes) expect(eye.z).toBeGreaterThan(0.06);
    const box = bounds(fish);
    expect(extent(all.filter((p) => p.z > box.max.z - 0.06), "y")).toBeLessThan(0.12);
    expect(extent(all.filter((p) => p.z < box.min.z + 0.1), "y")).toBeGreaterThan(0.16);
  });

  it("has an eye on each side", () => {
    const eyes = paintedIn(fish, FISH_PARTS.eye);
    expect(eyes.some((eye) => eye.x > 0.03)).toBe(true);
    expect(eyes.some((eye) => eye.x < -0.03)).toBe(true);
  });

  it("takes its shoal's colour all over, but keeps a pale belly and dark eyes of its own", () => {
    let tinted = 0;
    for (let i = 0; i < all.length; i++) {
      if (isPainted(fish, i, FISH_PARTS.eye) || isPainted(fish, i, FISH_PARTS.shine)) expect(tintOf(fish, i)).toBe(0);
      else if (isPainted(fish, i, FISH_PARTS.belly)) expect(tintOf(fish, i)).toBeLessThan(0.5);
      else if (tintOf(fish, i) > 0.9) tinted++;
    }
    expect(tinted).toBeGreaterThan(all.length * 0.55);
    const belly = paintedIn(fish, FISH_PARTS.belly);
    expect(belly.length).toBeGreaterThan(0);
    expect(mean(belly, "y")).toBeLessThan(-0.02);
  });

  it("moves only as a whole, never swaying in the current like a weed", () => {
    for (let i = 0; i < all.length; i++) expect(swayOf(fish, i)).toBe(0);
  });

  it("is cheap enough to draw dozens of", () => {
    expect(triangles(fish)).toBeLessThanOrEqual(160);
  });
});

describe("half of a ray", () => {
  const ray = buildRayHalf();
  const all = corners(ray);
  const box = bounds(ray);

  it("reaches from the middle of a ray one unit across out to one wing tip", () => {
    expect(box.min.x).toBeGreaterThan(-0.01);
    expect(box.max.x).toBeGreaterThan(0.48);
    expect(box.max.x).toBeLessThan(0.52);
  });

  it("is flat, with a rounded front and a long thin tail behind", () => {
    expect(extent(all, "y")).toBeLessThan(0.12);
    expect(box.max.z).toBeGreaterThan(0.25);
    expect(box.max.z).toBeLessThan(0.45);
    expect(box.min.z).toBeLessThan(-0.7);
    for (const p of all.filter((point) => point.z < -0.4)) expect(p.x).toBeLessThan(0.05);
  });

  it("is dark on its back, with pale spots, and white underneath", () => {
    const normals = ray.attributes.normal;
    let up = 0;
    let down = 0;
    for (let i = 0; i < all.length; i++) {
      const facing = normals.getY(i);
      if (facing > 0.3) {
        up++;
        expect(isPainted(ray, i, RAY.back) || isPainted(ray, i, RAY.spot)).toBe(true);
      } else if (facing < -0.3) {
        down++;
        expect(isPainted(ray, i, RAY.belly)).toBe(true);
      }
    }
    expect(up).toBeGreaterThan(0);
    expect(down).toBeGreaterThan(0);
    const spots = paintedIn(ray, RAY.spot);
    expect(spots.length).toBeGreaterThan(0);
    for (const spot of spots) {
      expect(spot.x).toBeGreaterThan(0.03);
      expect(spot.x).toBeLessThan(0.45);
    }
  });

  it("is cheap to draw", () => {
    expect(triangles(ray)).toBeLessThanOrEqual(160);
  });
});

describe("the whale", () => {
  const whale = buildWhale();
  const all = corners(whale);

  it("is one unit long from nose to flukes, nose forward along +z, with a broad body", () => {
    expect(extent(all, "z")).toBeGreaterThan(0.97);
    expect(extent(all, "z")).toBeLessThan(1.03);
    expect(extent(all, "y")).toBeGreaterThan(0.15);
    expect(extent(all, "y")).toBeLessThan(0.32);
    expect(extent(all, "x")).toBeLessThan(0.65);
    const eyes = paintedIn(whale, WHALE_SKIN.eye);
    expect(eyes.length).toBeGreaterThan(0);
    for (const eye of eyes) expect(eye.z).toBeGreaterThan(0.2);
  });

  it("has an eye on each side", () => {
    const eyes = paintedIn(whale, WHALE_SKIN.eye);
    expect(eyes.some((eye) => eye.x > 0.05)).toBe(true);
    expect(eyes.some((eye) => eye.x < -0.05)).toBe(true);
  });

  it("spreads flat flukes out sideways at its tail", () => {
    const tail = all.filter((p) => p.z < bounds(whale).min.z + 0.08);
    expect(extent(tail, "x")).toBeGreaterThan(0.25);
    expect(extent(tail, "y")).toBeLessThan(0.06);
  });

  it("is dark above and pale below, with grooves down its throat", () => {
    expect(mean(paintedIn(whale, WHALE_SKIN.back), "y")).toBeGreaterThan(0.01);
    expect(mean(paintedIn(whale, WHALE_SKIN.belly), "y")).toBeLessThan(-0.01);
    // Dark all over its upper side, pale all along under it.
    const above = all.map((p, i) => i).filter((i) => all[i].y > 0.03);
    const below = all.map((p, i) => i).filter((i) => all[i].y < -0.06);
    expect(above.filter((i) => isPainted(whale, i, WHALE_SKIN.back)).length).toBeGreaterThan(above.length * 0.9);
    expect(below.filter((i) => isPainted(whale, i, WHALE_SKIN.belly) || isPainted(whale, i, WHALE_SKIN.groove)).length).toBeGreaterThan(below.length * 0.75);
    const grooves = paintedIn(whale, WHALE_SKIN.groove);
    expect(grooves.length).toBeGreaterThan(0);
    for (const groove of grooves) {
      expect(groove.z).toBeGreaterThan(0);
      expect(groove.y).toBeLessThan(0);
    }
  });

  it("is cheap to draw", () => {
    expect(triangles(whale)).toBeLessThanOrEqual(420);
  });
});

describe("a bubble", () => {
  const bubble = buildBubble();
  const all = corners(bubble);
  const out = (p: THREE.Vector3) => Math.hypot(p.x, p.y);

  it("is a round disc one unit from its middle to its rim, facing +z", () => {
    for (const p of all) expect(Math.abs(p.z)).toBeLessThan(0.02);
    expect(Math.max(...all.map(out))).toBeGreaterThan(0.98);
    expect(Math.max(...all.map(out))).toBeLessThan(1.02);
  });

  it("has a bright rim round a faint middle, and a spot of shine up on one side", () => {
    expect(bubble.attributes.color.itemSize).toBe(4);
    const shine: THREE.Vector3[] = [];
    for (let i = 0; i < all.length; i++) {
      const p = all[i];
      if (out(p) > 0.9) expect(alphaOf(bubble, i)).toBeGreaterThanOrEqual(0.75);
      else if (alphaOf(bubble, i) >= 0.9) shine.push(p);
      else if (out(p) < 0.3) expect(alphaOf(bubble, i)).toBeLessThanOrEqual(0.2);
    }
    expect(shine.length).toBeGreaterThan(0);
    expect(mean(shine, "y")).toBeGreaterThan(0.2);
    expect(mean(shine, "x")).toBeLessThan(-0.1);
  });

  it("is cheap to draw", () => {
    expect(triangles(bubble)).toBeLessThanOrEqual(64);
  });
});

describe("a shaft of sunlight", () => {
  const HEIGHT = 20;
  const WIDTH = 3;
  const beam = buildSunbeam(HEIGHT, WIDTH);
  const all = corners(beam);
  const lean = { x: SUN.x / SUN.y, z: SUN.z / SUN.y };
  /** How far a corner is from the middle line of the beam, at its own height. */
  const fromMiddle = (p: THREE.Vector3) => Math.hypot(p.x - lean.x * p.y, p.z - lean.z * p.y);

  it("stands on the sand at its foot and leans towards the sun", () => {
    const top = all.filter((p) => p.y > HEIGHT - 0.01);
    const foot = all.filter((p) => p.y < 0.01);
    expect(top.length).toBeGreaterThan(0);
    expect(foot.length).toBeGreaterThan(0);
    expect(Math.abs(middle(foot, "x"))).toBeLessThan(0.05);
    expect(Math.abs(middle(foot, "z"))).toBeLessThan(0.05);
    expect(Math.abs(middle(top, "x") - lean.x * HEIGHT)).toBeLessThan(0.05 * HEIGHT);
    expect(Math.abs(middle(top, "z") - lean.z * HEIGHT)).toBeLessThan(0.05 * HEIGHT);
  });

  it("is as wide as asked at its foot, and wider up where the light comes in", () => {
    const foot = all.filter((p) => p.y < 0.01);
    const top = all.filter((p) => p.y > HEIGHT - 0.01);
    expect(Math.max(...foot.map(fromMiddle))).toBeGreaterThan((WIDTH / 2) * 0.95);
    expect(Math.max(...foot.map(fromMiddle))).toBeLessThan((WIDTH / 2) * 1.05);
    expect(Math.max(...top.map(fromMiddle))).toBeGreaterThan(Math.max(...foot.map(fromMiddle)) * 1.2);
  });

  it("can be seen from every side, never edge on", () => {
    const foot = all.filter((p) => p.y < 0.01);
    for (let a = 0; a < Math.PI; a += Math.PI / 8) {
      const across = foot.map((p) => p.x * Math.cos(a) - p.z * Math.sin(a));
      expect(Math.max(...across) - Math.min(...across), `seen from ${a.toFixed(2)}`).toBeGreaterThan(0.6 * WIDTH);
    }
  });

  it("is a soft glow that fades away at its edges, at its foot and up towards the surface", () => {
    expect(beam.attributes.color.itemSize).toBe(4);
    let brightest = 0;
    for (let i = 0; i < all.length; i++) {
      const p = all[i];
      const alpha = alphaOf(beam, i);
      brightest = Math.max(brightest, alpha);
      const widest = Math.max(...all.filter((q) => Math.abs(q.y - p.y) < 0.01).map(fromMiddle));
      if (p.y < 0.01 || fromMiddle(p) > widest * 0.95) expect(alpha).toBe(0);
      if (p.y > HEIGHT - 0.01) expect(alpha).toBeLessThan(brightest + 0.001);
    }
    expect(brightest).toBeGreaterThan(0.1);
    expect(brightest).toBeLessThanOrEqual(0.35);
    const topAlpha = Math.max(...all.map((p, i) => (p.y > HEIGHT - 0.01 ? alphaOf(beam, i) : 0)));
    expect(topAlpha).toBeLessThan(brightest);
  });

  it("is cheap to draw", () => {
    expect(triangles(beam)).toBeLessThanOrEqual(80);
  });
});
