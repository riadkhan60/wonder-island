/** That the rug a game is played on is a pretty one, and still leaves what lies on it plain to see. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { MAT_RADIUS } from "@/game/logic/minigames";
import { ALL_WORLDS } from "@/game/world/worlds";
import { apart } from "@/test/colours";
import { PLAY_MATS } from "../lib/palette";
import { buildPennants, buildRug, buildSewing, MAT_TOP, PENNANT_AT, PLAIN_MAT } from "./playMat";

const ALL = [...Object.entries(PLAY_MATS), ["anybody else", PLAIN_MAT] as const];
const corners = (geometry: THREE.BufferGeometry) => Array.from({ length: geometry.attributes.position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(geometry.attributes.position, i));

/** The triangles of what is sewn on, each by its middle and its colour. */
function pieces(geometry: THREE.BufferGeometry) {
  const points = corners(geometry);
  const index = geometry.index!;
  return Array.from({ length: index.count / 3 }, (_, i) => {
    const [a, b, c] = [0, 1, 2].map((k) => index.getX(i * 3 + k));
    const up = points[b].clone().sub(points[a]).cross(points[c].clone().sub(points[a]));
    const middle = points[a].clone().add(points[b]).add(points[c]).divideScalar(3);
    return { up, far: Math.hypot(middle.x, middle.z), colour: new THREE.Color().fromBufferAttribute(geometry.attributes.color as THREE.BufferAttribute, a) };
  });
}

describe("the rug a game is played on", () => {
  it("is as wide as the games take it to be, and what lies on it lies on its top", () => {
    const box = new THREE.Box3().setFromPoints(corners(buildRug(PLAIN_MAT)));
    expect(box.max.x).toBeCloseTo(MAT_RADIUS, 3);
    expect(box.min.z).toBeCloseTo(-MAT_RADIUS, 3);
    expect(box.max.y).toBeLessThanOrEqual(MAT_TOP);
    expect(box.max.y).toBeGreaterThan(MAT_TOP - 0.025);
  });

  it("has its pattern flat on its top, inside its rim and facing up", () => {
    const top = Math.max(...corners(buildRug(PLAIN_MAT)).map(({ y }) => y));
    const sewing = buildSewing(PLAIN_MAT);
    for (const { x, y, z } of corners(sewing)) {
      expect(Math.hypot(x, z)).toBeLessThan(MAT_RADIUS);
      expect(y).toBeGreaterThan(top);
      expect(y).toBeLessThan(top + 0.005);
    }
    for (const { up } of pieces(sewing)) expect(up.y).toBeGreaterThan(0);
    expect(sewing.index!.count / 3).toBeLessThan(800);
  });

  it("has petals in the middle that can be seen, and so quiet that no game's pieces are lost on them", () => {
    for (const [who, colours] of ALL) {
      const inside = pieces(buildSewing(colours)).filter(({ far }) => far < 3);
      expect(inside.length, who).toBeGreaterThan(60);
      for (const { colour } of inside) {
        expect(apart(colour, colours[1]), who).toBeGreaterThan(0.012);
        expect(apart(colour, colours[1]), who).toBeLessThan(0.075);
      }
    }
  });

  it("goes over into its rim in scallops of the rim's own colour, plain to see on the rug", () => {
    for (const [who, colours] of ALL) {
      const rim = new THREE.Color(colours[0]);
      const scallops = pieces(buildSewing(colours)).filter(({ colour }) => apart(colour, rim) < 0.001);
      expect(scallops.length, who).toBeGreaterThan(100);
      for (const { far } of scallops) expect(far, who).toBeGreaterThan(MAT_RADIUS - 0.85);
      expect(apart(colours[0], colours[1]), who).toBeGreaterThan(0.09);
    }
  });
});

describe("a rug and all that goes with it", () => {
  it("is made of nothing in particular, whatever a palette calls its colors: no pattern lies under the pieces of a game", async () => {
    await Promise.all(ALL_WORLDS.map(({ id }) => import(`../worlds/${id}/palette.ts`)));
    for (const [id, colours] of Object.entries(PLAY_MATS)) {
      for (const shape of [buildRug(colours), buildSewing(colours), buildPennants(colours, 0)]) expect(shape.attributes.made, id).toBeUndefined();
    }
  });
});

describe("the pennants round a rug", () => {
  it("stand off the rug and to either side of the friend, so that they hide neither a piece nor a face", () => {
    for (const towards of [0, 2.1, -1.4]) {
      const pennants = buildPennants(PLAIN_MAT, towards);
      for (const { x, y, z } of corners(pennants)) {
        expect(Math.hypot(x, z)).toBeGreaterThan(MAT_RADIUS);
        expect(Math.hypot(x, z)).toBeLessThan(PENNANT_AT + 0.6);
        const off = Math.abs(Math.atan2(Math.sin(Math.atan2(x, z) - towards), Math.cos(Math.atan2(x, z) - towards)));
        expect(off * PENNANT_AT).toBeGreaterThan(2.5);
        expect(off).toBeLessThan(1.4);
        expect(y).toBeLessThan(1.4);
      }
      expect(pennants.index!.count / 3).toBeLessThan(300);
    }
  });
});
