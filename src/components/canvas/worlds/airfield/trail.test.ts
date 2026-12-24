import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PLANE, planePose, type Plane } from "@/game/logic/plane";
import { WORLD } from "@/game/world/airfield/config";
import { apart } from "@/test/colours";
import { bounds, corners } from "@/test/models";
import { MIDDLE, riderPlace } from "./planeRide";
import { buildPlane } from "./planes";
import type { Place } from "../peaks/rides";
import { LOOP_RIBBON, penSmoke, TAIL, Trail, WAKE, wakePlace } from "./trail";

const place = (): Place => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 });
/** Flown along +z, and looped from so far on. */
const looping = (z: number, loop: number): Place => riderPlace(planePose({ x: 0, y: 20, z, yaw: 0, airborne: true, lift: 0, speed: 14, turning: 0, waggle: 0, loop } as Plane), place());

/** Flies a loop at a rate of frames, laying the ribbon as she goes, from `at` on; and tells when it was over. */
function loopAt(trail: Trail, at: number, rate: number): number {
  const long = PLANE.loopTime;
  for (let i = 0; i <= long * rate; i++) trail.lay(looping((at + i / rate) * 14, Math.min(1, i / rate / long)), at + i / rate);
  trail.lay(null, at + long + 1 / rate);
  return at + long;
}
interface Drawn {
  corners: THREE.Vector3[];
  alphas: number[];
  colour: THREE.Color;
}
/** What of a trail is drawn, triangle by triangle, but for those that are quite gone. */
function drawn(trail: Trail): Drawn[] {
  const { position, color } = trail.geometry.attributes;
  const index = trail.geometry.index!;
  const { start, count } = trail.geometry.drawRange;
  const all: Drawn[] = [];
  for (let i = start; i < Math.min(index.count, start + count); i += 3) {
    const those = [0, 1, 2].map((k) => index.getX(i + k));
    const corners = those.map((k) => new THREE.Vector3().fromBufferAttribute(position, k));
    const alphas = those.map((k) => color.getW(k));
    if (new THREE.Triangle(corners[0], corners[1], corners[2]).getArea() < 1e-9 || Math.max(...alphas) <= 0) continue;
    all.push({ corners, alphas, colour: new THREE.Color(color.getX(those[0]), color.getY(those[0]), color.getZ(those[0])) });
  }
  return all;
}

/** Every corner of what is drawn, and how strong it is there. */
function drawnAll(trail: Trail): { at: THREE.Vector3; alpha: number }[] {
  const { position, color } = trail.geometry.attributes;
  const { start, count } = trail.geometry.drawRange;
  return Array.from({ length: count }, (_, i) => trail.geometry.index!.getX(start + i)).map((k) => ({ at: new THREE.Vector3().fromBufferAttribute(position, k), alpha: color.getW(k) }));
}

describe("the smoke that Sky Drawing's lines come from", () => {
  it("comes out of the very end of her tail, as big as she is drawn there, and in the colour of the pen", () => {
    const size = 1.8;
    const her = corners(buildPlane("milo")).map((p) => p.multiplyScalar(size));
    const { min } = bounds(her);
    const { from: [x, y, z], colours, half } = penSmoke("#123456", size);
    expect(x).toBe(0);
    expect(Math.abs(z - min.z)).toBeLessThan(0.12 * size);
    const end = her.filter((p) => p.z < min.z + 0.1 * size);
    expect(y).toBeGreaterThan(Math.min(...end.map((p) => p.y)) - 0.1);
    expect(y).toBeLessThan(Math.max(...end.map((p) => p.y)) + 0.1);
    expect(new Set(colours)).toEqual(new Set(["#123456"]));
    expect(half).toBeCloseTo(0.42 * size, 6);
  });
});

describe("the ribbon of smoke behind a loop", () => {
  it("comes out of the very end of her tail", () => {
    const { min } = bounds(corners(buildPlane("milo")));
    expect(Math.abs(TAIL[2] - min.z)).toBeLessThan(0.12);
    const end = corners(buildPlane("milo")).filter((p) => p.z < min.z + 0.1);
    expect(TAIL[1]).toBeGreaterThan(Math.min(...end.map((p) => p.y)) - 0.05);
    expect(TAIL[1]).toBeLessThan(Math.max(...end.map((p) => p.y)) + 0.05);
    expect(TAIL[0]).toBe(0);
  });

  it("lies along the way her tail went, as wide as a good part of her wings, in stripes of its colours side by side", () => {
    const trail = new Trail(LOOP_RIBBON);
    const over = loopAt(trail, 0, 60);
    expect(trail.draw(over)).toBe(true);
    const faces = drawn(trail);
    const all = faces.flatMap((face) => face.corners);
    const across = all.map((p) => p.x);
    expect(Math.max(...across)).toBeLessThan(PLANE.wing);
    expect(Math.max(...across)).toBeGreaterThan(0.5);
    expect(Math.min(...across)).toBeCloseTo(-Math.max(...across), 1);
    // The whole way round: as high as the loop, and as low as it began.
    const high = all.map((p) => p.y);
    expect(Math.max(...high)).toBeGreaterThan(20 + 2 * PLANE.loopRadius);
    expect(Math.min(...high)).toBeLessThan(20 + MIDDLE + 0.4);
    // Every point of its middle is where the tail once was.
    const tails = Array.from({ length: 400 }, (_, i) => {
      const at = looping((i / 400) * PLANE.loopTime * 14, i / 400);
      const c = Math.cos(at.pitch);
      const s = Math.sin(at.pitch);
      return new THREE.Vector3(0, at.y + TAIL[1] * c - TAIL[2] * s, at.z + TAIL[1] * s + TAIL[2] * c);
    });
    for (const p of all) expect(Math.min(...tails.map((t) => Math.hypot(t.y - p.y, t.z - p.z)))).toBeLessThan(0.3);
    // One colour beside the other, from side to side, each as wide as the next.
    const { colours } = LOOP_RIBBON;
    expect(colours.length).toBeGreaterThan(3);
    const stripe = (x: number) => faces.filter(({ corners: c }) => Math.min(c[0].x, c[1].x, c[2].x) < x && Math.max(c[0].x, c[1].x, c[2].x) > x)[3].colour;
    const half = Math.max(...across);
    // Seen from behind, +x is on the left.
    const found = colours.map((_, i) => stripe(half - ((i + 0.5) / colours.length) * 2 * half));
    colours.forEach((hex, i) => expect(apart(found[i], hex), `stripe ${i}`).toBeLessThan(0.01));
    for (let i = 1; i < colours.length; i++) expect(apart(colours[i - 1], colours[i])).toBeGreaterThan(0.1);
  });

  it("is strongest where she is, paler where she began, and fades away all by itself", () => {
    const trail = new Trail(LOOP_RIBBON);
    const over = loopAt(trail, 5, 60);
    const strongest = (at: number) => (trail.draw(at) ? Math.max(...drawn(trail).flatMap((face) => face.alphas)) : 0);
    const now = strongest(over);
    expect(now).toBeGreaterThan(0.6);
    expect(now).toBeLessThan(0.95);
    // The place where she began is paler than the place where she is.
    trail.draw(over);
    const [first, last] = [drawn(trail)[0], drawn(trail).at(-1)!];
    expect(Math.max(...first.alphas)).toBeLessThan(Math.max(...last.alphas));
    let was = now;
    for (let after = 0.25; after < LOOP_RIBBON.lasts; after += 0.25) {
      const is = strongest(over + after);
      expect(is).toBeLessThan(was);
      expect(was - is).toBeLessThan(0.25);
      was = is;
    }
    expect(trail.draw(over + LOOP_RIBBON.lasts + 0.05)).toBe(false);
    // Long enough to look back at the whole loop, and no longer.
    expect(LOOP_RIBBON.lasts).toBeGreaterThan(PLANE.loopTime);
    expect(LOOP_RIBBON.lasts).toBeLessThan(5);
  });

  it("drops the oldest of it where there is no room for all: the newest is always there", () => {
    const trail = new Trail({ ...LOOP_RIBBON, most: 20 });
    const over = loopAt(trail, 0, 60);
    expect(trail.draw(over)).toBe(true);
    const { index, attributes } = trail.geometry;
    for (let i = 0; i < trail.geometry.drawRange.count; i++) expect(index!.getX(i)).toBeLessThan(attributes.position.count);
    const zs = drawn(trail).flatMap(({ corners: those }) => those.map((p) => p.z));
    const end = looping(over * 14, 1);
    expect(Math.max(...zs)).toBeGreaterThan(end.z + TAIL[2] - 0.5);
    expect(drawn(trail).length).toBeGreaterThan(17 * LOOP_RIBBON.colours.length * 2);
  });

  it("never hides her from whoever looks from behind: close to the eye it is clear, and further off all of it is there", () => {
    const trail = new Trail(LOOP_RIBBON);
    const over = loopAt(trail, 0, 60);
    const strengths = (eye?: THREE.Vector3) => {
      trail.draw(over, eye);
      return drawnAll(trail);
    };
    // The camera flies ten metres behind her and a little higher.
    const eye = new THREE.Vector3(0, 23, over * 14 - 10);
    const [plain, looked] = [strengths(), strengths(eye)];
    expect(looked.length).toBe(plain.length);
    const near = looked.map((corner, i) => ({ far: corner.at.distanceTo(eye), share: corner.alpha / plain[i].alpha })).filter(({ share }) => Number.isFinite(share));
    expect(near.some(({ far }) => far < 4)).toBe(true);
    for (const { far, share } of near) {
      if (far < 4) expect(share).toBeLessThan(0.05);
      else if (far < 7) expect(share, `${far.toFixed(1)} m`).toBeLessThan(0.5);
      else if (far > 11) expect(share).toBeCloseTo(1, 5);
    }
    // Where it comes out of her it is there.
    expect(looked.at(-1)!.alpha).toBeGreaterThan(0.6);
  });

  it("is another ribbon for another loop: nothing joins the end of one to the beginning of the next", () => {
    const trail = new Trail(LOOP_RIBBON);
    const over = loopAt(trail, 0, 60);
    loopAt(trail, over + 0.6, 60);
    trail.draw(over + 0.6 + PLANE.loopTime);
    const longest = Math.max(...drawn(trail).map(({ corners: [a, b, c] }) => Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a))));
    expect(longest).toBeLessThan(1.5);
    expect(Math.max(...drawn(trail).flatMap(({ corners }) => corners.map((p) => p.z)))).toBeGreaterThan((over + 0.6) * 14 + 12);
  });

  it("begins anew where she is next seen, if she was gone in the middle of a loop and all of it has faded since", () => {
    const trail = new Trail(LOOP_RIBBON);
    for (let i = 0; i < 40; i++) trail.lay(looping(i * 0.2, i / 100), i / 60);
    // A game has begun, in which he plays standing up: for a good while nobody says anything of her.
    const back = 1 + LOOP_RIBBON.lasts;
    expect(trail.draw(back)).toBe(false);
    for (let i = 0; i < 40; i++) trail.lay(looping(80 + i * 0.2, i / 100), back + i / 60);
    expect(trail.draw(back + 0.7)).toBe(true);
    const faces = drawn(trail);
    expect(faces.length).toBeGreaterThan(20);
    for (const { corners } of faces) for (const corner of corners) expect(corner.z).toBeGreaterThan(70);
  });

  it("is as smooth at any rate of frames, and never runs out of room, loop after loop", () => {
    for (const rate of [24, 60, 144]) {
      const trail = new Trail(LOOP_RIBBON);
      let at = 0;
      for (let n = 0; n < 12; n++) at = loopAt(trail, at + 0.3, rate);
      trail.draw(at);
      const faces = drawn(trail);
      // The whole of the last loop is there, from its beginning on.
      const begun = (at - PLANE.loopTime) * 14;
      const last = faces.flatMap((face) => face.corners).filter((p) => p.z > begun - 3);
      expect(Math.max(...last.map((p) => p.y)), `${rate} frames a second`).toBeGreaterThan(20 + 2 * PLANE.loopRadius);
      expect(Math.min(...last.map((p) => p.z)), `${rate} frames a second`).toBeLessThan(begun);
      const steps = faces.map(({ corners: [a, b, c] }) => Math.max(Math.abs(a.z - b.z) + Math.abs(a.y - b.y), Math.abs(b.z - c.z) + Math.abs(b.y - c.y)));
      expect(Math.max(...steps), `${rate} frames a second`).toBeLessThan(2.4);
      expect(faces.length).toBeLessThan(2200);
    }
  });

  it("is forgotten when a new flight begins", () => {
    const trail = new Trail(LOOP_RIBBON);
    const over = loopAt(trail, 0, 60);
    trail.clear();
    expect(trail.draw(over)).toBe(false);
    // Nor is there anything to see of one place alone.
    trail.lay(looping(0, 0.1), over);
    expect(trail.draw(over)).toBe(false);
  });
});

describe("the wake behind her on the water", () => {
  /** Three seconds of rolling along +z on the water at eight metres a second, rocking a little. */
  function rolled(rate = 60): { trail: Trail; at: number; z: number } {
    const trail = new Trail(WAKE);
    let [at, z] = [0, 0];
    for (let i = 0; i <= 3 * rate; i++) {
      at = i / rate;
      z = at * 8;
      trail.lay(wakePlace({ x: 2, y: -0.2 + 0.05 * Math.sin(at * 3), z, yaw: 0, pitch: 0.05 * Math.sin(at * 2), roll: 0.06 * Math.cos(at * 2) }, place()), at);
    }
    return { trail, at, z };
  }

  it("lies flat on the water behind her, however she rocks, narrow where she is and wider the longer it is there", () => {
    const { trail, at, z } = rolled();
    expect(trail.draw(at)).toBe(true);
    const all = drawn(trail).flatMap((face) => face.corners);
    for (const p of all) {
      expect(p.y).toBeGreaterThan(WORLD.seaLevel);
      expect(p.y).toBeLessThan(WORLD.seaLevel + 0.08);
      expect(p.z).toBeLessThan(z - 0.4);
    }
    expect(Math.max(...all.map((p) => p.z))).toBeGreaterThan(z - 2);
    const widthAt = (from: number, to: number) => 2 * Math.max(...all.filter((p) => p.z >= from && p.z <= to).map((p) => Math.abs(p.x - 2)));
    expect(widthAt(z - 3, z)).toBeLessThan(2.4);
    expect(widthAt(z - 18, z - 14)).toBeGreaterThan(widthAt(z - 3, z) * 1.5);
    // Foam, paler than the water and never quite hiding it, that runs out into the water on either side.
    for (const face of drawn(trail)) expect(Math.max(...face.alphas)).toBeLessThan(0.75);
    for (const from of [z - 4, z - 10, z - 16]) {
      const there = drawnAll(trail).filter((corner) => Math.abs(corner.at.z - from) < 0.6);
      const out = Math.max(...there.map((corner) => Math.abs(corner.at.x - 2)));
      for (const corner of there) if (Math.abs(corner.at.x - 2) > out - 0.02) expect(corner.alpha).toBeLessThan(0.01);
      expect(Math.max(...there.map((corner) => corner.alpha))).toBeGreaterThan(0.1);
    }
  });

  it("is gone soon after she stands, and is another one when she goes on", () => {
    const { trail, at } = rolled();
    trail.lay(null, at + 0.05);
    expect(trail.draw(at + 1)).toBe(true);
    expect(trail.draw(at + WAKE.lasts + 0.1)).toBe(false);
    expect(WAKE.lasts).toBeLessThan(3.5);
  });
});
