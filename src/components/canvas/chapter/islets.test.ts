/** The little islands of the sea as they are modelled: each the real one made small, with everything on it asleep under its cloud but what sticks out. */
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { BOAT, CANOPY, HOME_ISLET, HOME_LID, ISLETS, LANDMARKS, isletHeight, isletOf, isletShore, realPlace } from "@/game/chapter/sea";
import { shorePlaces } from "@/game/chapter/seaCrowd";
import { TAU } from "@/game/core/math";
import { CIRCUIT_TRACK } from "@/game/world/canyon/circuit";
import { INNER_LOOP } from "@/game/world/railway/tracks";
import { poseAt } from "@/game/world/track";
import { getWorld } from "@/game/world/worlds";
import { apart } from "@/test/colours";
import { corners, facesOf, paintedIn, triangles } from "@/test/models";
import { topAt } from "../lib/geometry";
import { simplifierReady } from "../lib/simplify";
import { finish } from "../lib/background";
import { ROAD } from "../worlds/canyon/palette";
import { TREES as CASTLE_TREES } from "../worlds/castle/palette";
import { CANOPY as FOREST_LEAVES } from "../worlds/forest/palette";
import { LEAVES as HARBOUR_LEAVES } from "../worlds/harbour/palette";
import { MAPLES } from "../worlds/meadow/palette";
import { TRACK as RAILS } from "../worlds/railway/palette";
import { BLANKET, GREAT_BLANKET, buildPuff } from "./clouds";
import { buildLandmark } from "./isletLandmarks";
import { ISLET_DETAIL, isletScenery, isletSteps, buildIsletGround } from "./islets";

let simpler: Awaited<ReturnType<typeof simplifierReady>>;
beforeAll(async () => {
  simpler = await simplifierReady();
});
const all = [HOME_ISLET, ...ISLETS];

describe("the ground of a little island", () => {
  it("is where the rules have it, all over", () => {
    for (const islet of all) {
      const ground = buildIsletGround(islet);
      let worst = 0;
      for (let i = 0; i < 60; i++) {
        const far = Math.sqrt((i + 0.5) / 60) * islet.radius * 0.95;
        const [x, z] = [Math.cos(i * 2.4) * far, Math.sin(i * 2.4) * far];
        worst = Math.max(worst, Math.abs(topAt(ground, x, z)! - isletHeight(islet, x, z)));
      }
      expect(worst, islet.world).toBeLessThan(0.1);
      // And it is seen from above, every bit of it.
      expect(facesOf(ground).filter(({ looks }) => looks.y <= 0), islet.world).toEqual([]);
    }
  });

  it("goes down under the water all round, with no gap to be seen through", () => {
    for (const islet of all) {
      const ground = buildIsletGround(islet);
      for (let i = 0; i < 40; i++) {
        const angle = (i / 40) * TAU;
        for (const more of [0.5, 3, 8, 16]) {
          const far = isletShore(islet, angle) + more;
          const y = topAt(ground, Math.cos(angle) * far, Math.sin(angle) * far);
          expect(y, `${islet.world}, ${more} m out`).not.toBeNull();
          expect(y!, `${islet.world}, ${more} m out`).toBeLessThan(0.02);
        }
      }
    }
  });

  it("has the colours of the real island, and blue where a river or a lake is", () => {
    const mean = (world: (typeof all)[number]) => {
      const color = new THREE.Color(0, 0, 0);
      const ground = buildIsletGround(world);
      const { position, color: colors } = ground.attributes as Record<string, THREE.BufferAttribute>;
      let n = 0;
      for (let i = 0; i < position.count; i++) {
        if (position.getY(i) < 0.6) continue;
        color.r += colors.getX(i);
        color.g += colors.getY(i);
        color.b += colors.getZ(i);
        n++;
      }
      return `#${color.multiplyScalar(1 / n).getHexString()}`;
    };
    const [snow, savanna, canyon, forest] = (["snow", "savanna", "canyon", "forest"] as const).map((world) => mean(isletOf(world)));
    expect(apart(snow, savanna)).toBeGreaterThan(0.12);
    expect(apart(canyon, forest)).toBeGreaterThan(0.12);
    expect(apart(snow, forest)).toBeGreaterThan(0.1);
    expect(apart(savanna, forest)).toBeGreaterThan(0.05);
    // Where the real island has a lake, and only there, this one is painted with water.
    for (const world of ["forest", "beach", "harbour", "garden", "valley"] as const) {
      const islet = isletOf(world);
      const { terrainHeight, config } = getWorld(world);
      const { position, color } = buildIsletGround(islet).attributes as Record<string, THREE.BufferAttribute>;
      const blue = { wet: [] as number[], dry: [] as number[] };
      for (let i = 0; i < position.count; i++) {
        const [x, z] = [position.getX(i), position.getZ(i)];
        if (Math.hypot(x, z) > isletShore(islet, Math.atan2(z, x)) * 0.86) continue;
        const real = realPlace(islet, x, z);
        const deep = config.seaLevel - terrainHeight(real.x, real.z);
        if (deep > 0.06 || deep < -0.4) blue[deep > 0 ? "wet" : "dry"].push(color.getZ(i) - color.getX(i));
      }
      expect(blue.wet.length, world).toBeGreaterThan(20);
      expect(Math.min(...blue.wet), world).toBeGreaterThan(0.2);
      expect(blue.dry.filter((share) => share > 0.2).length, world).toBeLessThan(blue.dry.length * 0.02);
    }
  });
});

describe("what sticks out of the cloud", () => {
  it("is as high and as wide as the rules say, so that she goes round what is seen and no more", () => {
    for (const world of GUEST_WORLDS) {
      const { x, z, radius, top } = LANDMARKS[world];
      const model = buildLandmark(world);
      const ground = isletHeight(isletOf(world), x, z);
      const points = corners(model);
      expect(Math.max(...points.map((p) => p.y)), world).toBeGreaterThan(top - 0.35);
      expect(Math.max(...points.map((p) => p.y)), world).toBeLessThan(top + 0.05);
      const reach = Math.max(...points.filter((p) => p.y > ground + CANOPY).map((p) => Math.hypot(p.x - x, p.z - z)));
      expect(reach, world).toBeLessThan(radius + 0.05);
      expect(reach, world).toBeGreaterThan(radius * 0.7);
      expect(Math.min(...points.map((p) => p.y)), world).toBeLessThan(ground + 0.1);
    }
  });

  it("is something of its own on every island: no two have the same outline and the same colours", () => {
    // The colours of what is seen over the cloud, in the shares they have of it.
    const seen = GUEST_WORLDS.map((world) => {
      const shares = new Map<string, number>();
      let whole = 0;
      let wide = 0;
      const { x, z } = LANDMARKS[world];
      for (const face of facesOf(buildLandmark(world))) {
        if (face.middle.y < 9.5) continue;
        const [a, b, c] = face.corners;
        const area = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
        const { h, s, l } = face.colour.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
        const bin = s < 0.25 || l > 0.9 ? `grey ${Math.round(l * 3)}` : `hue ${Math.round(h * 12) % 12}`;
        shares.set(bin, (shares.get(bin) ?? 0) + area);
        whole += area;
        wide = Math.max(wide, Math.hypot(face.middle.x - x, face.middle.z - z));
      }
      return { world, shares, whole, wide };
    });
    const alike: string[] = [];
    seen.forEach((a, i) =>
      seen.slice(i + 1).forEach((b) => {
        const bins = new Set([...a.shares.keys(), ...b.shares.keys()]);
        const colours = [...bins].reduce((sum, bin) => sum + Math.abs((a.shares.get(bin) ?? 0) / a.whole - (b.shares.get(bin) ?? 0) / b.whole), 0) / 2;
        const outline = Math.abs(a.wide - b.wide) / Math.max(a.wide, b.wide);
        if (colours + outline < 0.35) alike.push(`${a.world} and ${b.world}: ${colours.toFixed(2)} + ${outline.toFixed(2)}`);
      }),
    );
    expect(alike).toEqual([]);
  });
});

describe("what else is on the island", () => {
  const puff = buildPuff(2);
  const lid = (puffs: typeof BLANKET, x: number, z: number): number => {
    let top = -Infinity;
    for (const { x: px, y, z: pz, sx, sy, sz } of puffs) {
      const inside = 1 - ((x - px) / sx) ** 2 - ((z - pz) / sz) ** 2;
      if (inside > 0) top = Math.max(top, y + BOAT.deck + sy * Math.sqrt(inside));
    }
    return top;
  };

  it("is asleep under the cloud, every bit of it, hills and all", () => {
    puff.computeBoundingBox();
    const out: string[] = [];
    for (const islet of all) {
      const puffs = islet === HOME_ISLET ? GREAT_BLANKET : BLANKET;
      // The cloud looks at the airfield, and turns after whoever comes: it covers the island whichever way it looks.
      for (const turn of islet === HOME_ISLET ? [0] : [0, 1, 2, 3, 4, 5]) {
        const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
        let most = -Infinity;
        for (const p of corners(isletScenery(islet))) most = Math.max(most, p.y - lid(puffs, p.x * cos - p.z * sin, p.x * sin + p.z * cos));
        if (most > -0.15) out.push(`${islet.world}, turned ${turn}: up to ${most.toFixed(2)} m out of its cloud`);
      }
    }
    expect(out).toEqual([]);
  });

  it("is no higher than she is held over it", () => {
    for (const islet of all) for (const p of corners(isletScenery(islet))) if (p.y - isletHeight(islet, p.x, p.z) > CANOPY + 0.05) throw new Error(`${islet.world}: ${(p.y - isletHeight(islet, p.x, p.z)).toFixed(2)} m high at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
  });

  it("stands on dry land, and leaves the place free where the friends wait", () => {
    const wrong: string[] = [];
    for (const { world } of ISLETS) {
      const points = corners(isletScenery(isletOf(world)));
      for (const p of points) if (Math.hypot(p.x, p.z) > isletShore(isletOf(world), Math.atan2(p.z, p.x)) * 0.98) wrong.push(`${world}: something out at sea`);
      const { x, z } = isletOf(world);
      for (const { x: px, y, z: pz, who } of shorePlaces(world)) {
        const near = points.filter((p) => p.y > y + 0.15 && Math.hypot(p.x - (px - x), p.z - (pz - z)) < 0.75);
        if (near.length > 0) wrong.push(`${world}: ${who.id} stands in something`);
      }
    }
    expect([...new Set(wrong)]).toEqual([]);
  });

  it("stands beside the lakes and rivers and not in them", () => {
    const wet: string[] = [];
    for (const islet of all) {
      const { terrainHeight, config } = getWorld(islet.world);
      for (const p of corners(isletScenery(islet))) {
        // The feet of things: the rails lie over the ground, and cross the stream.
        if (p.y > isletHeight(islet, p.x, p.z) + 0.05) continue;
        const { x, z } = realPlace(islet, p.x, p.z);
        if (terrainHeight(x, z) < config.seaLevel) wet.push(`${islet.world}: at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
      }
    }
    expect([...new Set(wet)]).toEqual([]);
  });

  it("leaves the landmark in its place alone", () => {
    const inside: string[] = [];
    for (const { world } of ISLETS) {
      const islet = isletOf(world);
      const { x, z } = LANDMARKS[world];
      const ground = isletHeight(islet, x, z);
      const from = (p: THREE.Vector3) => Math.hypot(p.x - x, p.z - z);
      const foot = Math.max(...corners(buildLandmark(world)).filter((p) => p.y < ground + CANOPY).map(from));
      const near = Math.min(...corners(isletScenery(islet)).filter((p) => p.y > isletHeight(islet, p.x, p.z) + 0.35).map(from));
      if (near < foot + 0.2) inside.push(`${world}: something is ${near.toFixed(1)} m from the middle of ${LANDMARKS[world].says}, which reaches ${foot.toFixed(1)} m`);
    }
    expect(inside).toEqual([]);
  });

  it("is in the colours of the real island's own trees and flowers", () => {
    for (const [world, tints] of [["forest", FOREST_LEAVES], ["meadow", MAPLES], ["harbour", HARBOUR_LEAVES], ["castle", CASTLE_TREES.oak]] as const) {
      const model = isletScenery(isletOf(world));
      expect(tints.filter((hex) => paintedIn(model, hex).length > 0).length, world).toBeGreaterThan(1);
    }
  });

  it("has its colour: nothing still waits to be given one", () => {
    const waiting: string[] = [];
    const waits = (geometry: THREE.BufferGeometry) => Array.from({ length: geometry.attributes.traits.count }, (_, i) => geometry.attributes.traits.getX(i)).some((share) => share > 0);
    for (const islet of all) {
      if (waits(isletScenery(islet))) waiting.push(`something on ${islet.world}`);
      if (islet.world !== "airfield" && waits(buildLandmark(islet.world))) waiting.push(`the landmark of ${islet.world}`);
    }
    expect(waiting).toEqual([]);
  });

  it("leaves the canyon its race track and the railway its rails, whole and all the way round", () => {
    for (const [world, track, bed, half] of [
      ["canyon", CIRCUIT_TRACK, ROAD.tarmac, 1.1],
      ["railway", INNER_LOOP, RAILS.ballast, 0.8],
    ] as const) {
      const islet = isletOf(world);
      const color = new THREE.Color(bed);
      const laid = facesOf(isletScenery(islet)).filter((face) => face.is(bed) && face.looks.y > 0.5);
      expect(laid.length, world).toBeGreaterThan(100);
      const missing: number[] = [];
      for (let along = 0; along < track.length; along += track.length / 90) {
        const { x, z } = poseAt(track, along);
        // The same spot on the little island.
        const angle = Math.atan2(z, x);
        const smaller = isletShore(islet, angle) / getWorld(world).coastRadius(angle);
        const [lx, lz] = [x * smaller, z * smaller];
        const here = laid.some(({ middle }) => Math.hypot(middle.x - lx, middle.z - lz) < 0.9 && middle.y > isletHeight(islet, middle.x, middle.z) + 0.02 && middle.y < isletHeight(islet, middle.x, middle.z) + 0.3);
        if (!here) missing.push(Math.round(along));
      }
      expect(missing, world).toEqual([]);
      // Nothing stands on it.
      const things = corners(isletScenery(islet)).filter((p) => p.y > isletHeight(islet, p.x, p.z) + 0.35);
      for (let along = 0; along < track.length; along += track.length / 240) {
        const { x, z } = poseAt(track, along);
        const angle = Math.atan2(z, x);
        const smaller = isletShore(islet, angle) / getWorld(world).coastRadius(angle);
        if (things.some((p) => Math.hypot(p.x - x * smaller, p.z - z * smaller) < half)) throw new Error(`${world}: something stands on the track, ${along.toFixed(0)} m along it`);
      }
      // And the ground beside it is not smeared with it.
      const ground = buildIsletGround(islet);
      const { color: colors } = ground.attributes;
      for (let i = 0; i < colors.count; i++) expect(Math.hypot(colors.getX(i) - color.r, colors.getY(i) - color.g, colors.getZ(i) - color.b), world).toBeGreaterThan(0.05);
    }
  });

  it("is on every island, and more than one thing", () => {
    for (const islet of all) expect(triangles(isletScenery(islet)), islet.world).toBeGreaterThan(500);
  });
});

/** Which squares of a wall behind a model it covers, seen from the front: 0.4 m each. */
function outline(geometry: THREE.BufferGeometry, above: number, turn: number): Set<number> {
  const covered = new Set<number>();
  const cell = 0.4;
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  const points = corners(geometry);
  const index = geometry.index ? Array.from(geometry.index.array) : points.map((_, i) => i);
  const on = (i: number) => ({ u: points[index[i]].x * cos - points[index[i]].z * sin, v: points[index[i]].y });
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [on(i), on(i + 1), on(i + 2)];
    if (Math.max(a.v, b.v, c.v) < above) continue;
    const area = (b.u - a.u) * (c.v - a.v) - (c.u - a.u) * (b.v - a.v);
    // A thin rod may miss the middle of every square it goes through: its corners count too.
    for (const p of [a, b, c]) if (p.v >= above) covered.add(Math.round(p.u / cell) * 1000 + Math.round(p.v / cell));
    if (Math.abs(area) < 1e-9) continue;
    for (let gu = Math.ceil(Math.min(a.u, b.u, c.u) / cell); gu <= Math.max(a.u, b.u, c.u) / cell; gu++) {
      for (let gv = Math.ceil(Math.max(above, Math.min(a.v, b.v, c.v)) / cell); gv <= Math.max(a.v, b.v, c.v) / cell; gv++) {
        const [u, v] = [gu * cell, gv * cell];
        const s = ((b.u - u) * (c.v - v) - (c.u - u) * (b.v - v)) / area;
        const t = ((c.u - u) * (a.v - v) - (a.u - u) * (c.v - v)) / area;
        if (s >= 0 && t >= 0 && s + t <= 1) covered.add(gu * 1000 + gv);
      }
    }
  }
  return covered;
}

describe("a little island as one model", () => {
  it("keeps its shore round, and its lakes, at every fineness: there is no corner on the horizon", () => {
    const wrong: string[] = [];
    for (const islet of all) {
      const levels = finish(isletSteps(islet, simpler));
      levels.forEach((level, k) => {
        // Where the ground goes under the water, seen from above.
        for (let i = 0; i < 88; i++) {
          const angle = ((i + 0.5) / 88) * TAU;
          const shore = isletShore(islet, angle);
          const [inside, outside] = [shore - 0.45, shore + 0.45].map((far) => topAt(level, Math.cos(angle) * far, Math.sin(angle) * far) ?? -Infinity);
          if (inside < 0 || outside > 0) wrong.push(`${islet.world} at fineness ${k}`);
        }
      });
    }
    expect([...new Set(wrong)]).toEqual([]);
  });

  it("is known by its landmark from as far off as it is seen", () => {
    const lost: string[] = [];
    for (const { world } of ISLETS) {
      const levels = finish(isletSteps(isletOf(world), simpler));
      for (const turn of [0, 0.9]) {
        const [near, ...others] = levels.map((level) => outline(level, 9, turn));
        others.forEach((far, k) => {
          const kept = [...near].filter((cell) => far.has(cell)).length / near.size;
          if (kept < [0.95, 0.87][k]) lost.push(`${world} at fineness ${k + 1} keeps ${(kept * 100).toFixed(0)} % of its outline`);
        });
      }
    }
    expect(lost).toEqual([]);
  });

  it("costs little, and far less from afar, and looks the same there", () => {
    let whole = 0;
    for (const islet of all) {
      const levels = finish(isletSteps(islet, simpler));
      expect(levels).toHaveLength(ISLET_DETAIL.length);
      const costs = levels.map(triangles);
      expect(costs[0], islet.world).toBeLessThan(11_000);
      expect(costs[1], islet.world).toBeLessThan(8_200);
      expect(costs[2], islet.world).toBeLessThan(4_800);
      whole += costs[2];
      for (const level of levels) {
        expect(Object.keys(level.attributes).sort()).toEqual(["color", "normal", "position"]);
        expect(level.index).not.toBeNull();
      }
      const [near, , far] = levels.map((level) => {
        level.computeBoundingBox();
        return level.boundingBox!;
      });
      // A thin aerial or a pennant may go.
      expect(far.max.y, islet.world).toBeGreaterThan(near.max.y - 1.8);
      expect(Math.abs(far.max.x - near.max.x), islet.world).toBeLessThan(0.6);
    }
    // All of them from afar, as they are seen when she is up high.
    expect(whole).toBeLessThan(56_000);
  });

  it("is made in short steps", () => {
    let longest = 0;
    for (const world of ["forest", "city", "peaks"] as const) {
      const steps = isletSteps(isletOf(world), simpler);
      for (let n = 1; ; n++) {
        const from = performance.now();
        const { done } = steps.next();
        longest = Math.max(longest, performance.now() - from);
        // Every kind of tree and house has a step of its own.
        if (done) expect(n, world).toBeGreaterThan(11);
        if (done) break;
      }
    }
    // On this machine: a phone takes four to six times as long.
    expect(longest).toBeLessThan(120);
  });

  it("of the airfield fits under the great cloud", () => {
    const { max } = new THREE.Box3().setFromPoints(corners(isletScenery(HOME_ISLET)));
    expect(max.y).toBeLessThan(HOME_LID.top);
  });
});
