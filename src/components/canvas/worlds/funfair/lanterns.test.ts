import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BRIDGES, LANTERN_POLES, LANTERN_STRINGS, START_ARCH_POLES, STARS } from "@/game/world/funfair/layout";
import { nearestOnRun, runHalf } from "@/game/world/funfair/run";
import { LAKE } from "@/game/world/funfair/sites";
import { terrainHeight } from "@/game/world/funfair/terrain";
import { apart } from "@/test/colours";
import { bounds, corners, ready, triangles } from "@/test/models";
import { joined, lantern } from "./kit";
import { breath, buildFloat, buildPoles, buildStrings, fireflyAt, FIREFLIES, floatAt, FLOATS, HALOS, HANGING, stringAt } from "./lanterns";
import { LAMP } from "./palette";

describe("the lanterns of the fair", () => {
  it("stand on poles that are rooted in the ground, tall enough for Milo and the balls to go by under their strings", () => {
    const poles = joined(buildPoles());
    ready(poles.solid!);
    for (const pole of LANTERN_POLES) {
      const near = corners(poles.solid!).filter((p) => Math.hypot(p.x - pole.x, p.z - pole.z) < 0.2);
      expect(Math.min(...near.map((p) => p.y))).toBeLessThan(pole.y - 0.05);
      expect(Math.max(...near.map((p) => p.y))).toBeGreaterThan(pole.y + pole.height - 0.3);
    }
    for (const string of LANTERN_STRINGS) {
      for (let t = 0.05; t < 1; t += 0.05) {
        const p = stringAt(string, t);
        const run = nearestOnRun(p.x, p.z);
        // A ball is 2.3 m high, and the arms hang from the string.
        const over = p.y - terrainHeight(p.x, p.z);
        expect(over).toBeGreaterThan(run && run.distance < runHalf(run.way, run.along) ? 3.6 : 2.6);
      }
    }
  });

  it("hang from every string, spaced evenly, in several shapes and colours, none like its neighbours", () => {
    expect(HANGING.length).toBeGreaterThan(90);
    expect(HANGING.length).toBeLessThan(170);
    for (let i = 0; i < LANTERN_STRINGS.length; i++) {
      const mine = HANGING.filter((lamp) => lamp.string === i);
      expect(mine.length).toBeGreaterThan(2);
      mine.forEach((lamp, k) => k > 0 && expect(`${lamp.shape} ${lamp.tone}`).not.toBe(`${mine[k - 1].shape} ${mine[k - 1].tone}`));
      mine.forEach((lamp, k) => k > 0 && expect(lamp.tone).not.toBe(mine[k - 1].tone));
    }
    expect(new Set(HANGING.map((lamp) => lamp.shape)).size).toBeGreaterThan(2);
    expect(new Set(HANGING.map((lamp) => lamp.tone)).size).toBeGreaterThan(4);
  });

  it("make the arch over the starting line, which stands out from the strings with bigger lanterns", () => {
    const arch = HANGING.filter((lamp) => LANTERN_STRINGS[lamp.string].from === START_ARCH_POLES[0]);
    expect(Math.min(...arch.map((lamp) => lamp.size))).toBeGreaterThan(Math.max(...HANGING.filter((lamp) => !arch.includes(lamp)).map((lamp) => lamp.size)));
  });

  it("are all drawn in one go, and never in the way of a star", () => {
    const { solid, glow } = joined(buildStrings());
    ready(solid!);
    ready(glow!);
    expect(triangles(solid!) + triangles(glow!) + triangles(joined(buildPoles()).solid!)).toBeLessThan(13_500);
    for (const lamp of HANGING) for (const star of STARS) expect(Math.hypot(lamp.x - star.x, lamp.y - star.y, lamp.z - star.z)).toBeGreaterThan(1.4);
  });

  it("float on the lake, drifting slowly, clear of its bank, of the jetty and of each other", () => {
    const jetty = BRIDGES[0];
    for (let now = 0; now < 200; now += 3.7) {
      const all = FLOATS.map((_, i) => floatAt(i, now));
      all.forEach((p, i) => {
        expect(terrainHeight(p.x, p.z)).toBeLessThan(-0.35);
        expect(Math.hypot(p.x - LAKE.x, p.z - LAKE.z)).toBeLessThan(LAKE.radius);
        const [across, along] = [Math.abs(p.x - jetty.x), Math.abs(p.z - jetty.z)];
        expect(across > jetty.width / 2 + 0.7 || along > jetty.length / 2 + 0.7).toBe(true);
        for (let k = 0; k < i; k++) expect(Math.hypot(p.x - all[k].x, p.z - all[k].z)).toBeGreaterThan(1.3);
        const next = floatAt(i, now + 0.1);
        expect(Math.hypot(next.x - p.x, next.z - p.z) / 0.1).toBeLessThan(0.4);
      });
    }
    const { min } = bounds([...buildFloat().solid, ...buildFloat().glow].flatMap(corners));
    expect(min.y).toBeLessThan(0);
    const { solid, glow } = joined(buildFloat());
    expect(triangles(solid!) + triangles(glow!)).toBeLessThan(400);
  });

  it("have fireflies about them that only drift: never quick, and never under the ground", () => {
    for (let i = 0; i < FIREFLIES; i++) {
      for (let now = 0; now < 60; now += 5.3) {
        const [a, b] = [fireflyAt(i, now), fireflyAt(i, now + 0.1)];
        expect(a.y - Math.max(0, terrainHeight(a.x, a.z))).toBeGreaterThan(0.3);
        expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) / 0.1).toBeLessThan(1);
      }
    }
  });

  it("are made of paper with a light inside: palest in the middle, deeper towards every edge, whatever their shape", () => {
    for (const shape of ["round", "long", "tulip", "star"] as const) {
      const [paper] = lantern(shape, "rose", 1);
      const { position, color } = paper.attributes;
      const middle = shape === "star" ? new THREE.Vector3(0, -0.6, 0) : new THREE.Vector3(0, bounds(corners(paper)).min.y / 2 + bounds(corners(paper)).max.y / 2, 0);
      const spots = Array.from({ length: position.count }, (_, i) => {
        const at = new THREE.Vector3().fromBufferAttribute(position, i);
        return { off: shape === "star" ? Math.hypot(at.x, at.y - middle.y) : Math.abs(at.y - middle.y), pale: color.getY(i) };
      }).sort((a, b) => a.off - b.off);
      const [near, far] = [spots[0], spots[spots.length - 1]];
      expect(Math.abs(near.pale - new THREE.Color(LAMP.rose[0]).g), shape).toBeLessThan(0.04);
      expect(Math.abs(far.pale - new THREE.Color(LAMP.rose[1]).g), shape).toBeLessThan(0.04);
      for (let i = 1; i < spots.length; i++) expect(spots[i].pale, shape).toBeLessThan(spots[i - 1].pale + 1e-6);
    }
  });

  it("have a soft halo each, in their own colour, in the middle of their light", () => {
    expect(HALOS).toHaveLength(HANGING.length);
    const { glow } = joined(buildStrings());
    const lit = corners(glow!);
    HALOS.forEach((halo, i) => {
      if (i % 7) return;
      const near = lit.filter((p) => p.distanceTo(new THREE.Vector3(halo.x, halo.y, halo.z)) < HANGING[i].size);
      expect(near.length).toBeGreaterThan(12);
      const { min, max } = bounds(near);
      const middle = (min.y + max.y) / 2;
      expect(Math.abs(middle - halo.y), HANGING[i].shape).toBeLessThan(0.16);
      expect(halo.tone).toBe(HANGING[i].tone);
    });
  });

  it("breathe slowly and only a little, and hold still for whoever asked for less motion", () => {
    let [least, most] = [9, 0];
    for (let now = 0; now < 30; now += 0.05) {
      const [a, b] = [breath(now, false), breath(now + 0.1, false)];
      expect(Math.abs(a - b)).toBeLessThan(0.012);
      [least, most] = [Math.min(least, a), Math.max(most, a)];
      expect(breath(now, true)).toBe(1);
    }
    expect(most).toBeLessThanOrEqual(1);
    expect(least).toBeGreaterThan(0.85);
  });

  it("are pale in the middle and deep at the rim, in tones that are told apart", () => {
    const tones = Object.values(LAMP);
    for (let i = 0; i < tones.length; i++) for (let k = 0; k < i; k++) expect(apart(tones[i][1], tones[k][1])).toBeGreaterThan(0.08);
    for (const [pale, deep] of tones) expect(new THREE.Color(pale).getHSL({ h: 0, s: 0, l: 0 }).l).toBeGreaterThan(new THREE.Color(deep).getHSL({ h: 0, s: 0, l: 0 }).l);
  });
});
