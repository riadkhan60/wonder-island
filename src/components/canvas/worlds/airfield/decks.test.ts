import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { BRIDGES } from "@/game/world/airfield/layout";
import { terrainHeight } from "@/game/world/airfield/terrain";
import { BRIDGE_RAIL_INSET, bridgeDeckHeight } from "@/game/world/props";
import { bounds, corners, facesOf, ready, triangles } from "@/test/models";
import { buildFootbridge, buildPier } from "./decks";

const LOOKS = { "airfield-pier": buildPier, "airfield-footbridge": buildFootbridge } as const;

describe.each(BRIDGES.map((bridge) => [bridge.id, bridge] as const))("%s", (id, bridge) => {
  let model: THREE.BufferGeometry;
  let hit: (from: THREE.Vector3, to: THREE.Vector3) => THREE.Vector3 | null;
  const [half, long] = [bridge.width / 2, bridge.length / 2];
  beforeAll(() => {
    model = LOOKS[id as keyof typeof LOOKS](bridge);
    const mesh = new THREE.Mesh(model, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const ray = new THREE.Raycaster();
    hit = (from, to) => {
      ray.set(from, to.clone().sub(from).normalize());
      ray.far = from.distanceTo(to);
      return ray.intersectObject(mesh)[0]?.point ?? null;
    };
  });

  it("is ready to be drawn, for a fair price, and as long as the way over it", () => {
    ready(model);
    expect(triangles(model)).toBeLessThan(2_600);
    const { min, max } = bounds(corners(model));
    expect(max.z).toBeCloseTo(long, 0);
    expect(min.z).toBeCloseTo(-long, 0);
    expect(Math.max(max.x, -min.x)).toBeLessThan(half + 0.25);
  });

  it("has boards right under Milo's feet, from end to end and from side to side, with no gap a foot could slip into", () => {
    let bare = 0;
    let looked = 0;
    for (let s = -long + 0.06; s < long - 0.05; s += 0.03) {
      for (const w of [-half + 0.4, -0.5, 0.1, 0.7, half - 0.4]) {
        const feet = bridgeDeckHeight(bridge, s);
        const board = hit(new THREE.Vector3(w, feet + 0.4, s), new THREE.Vector3(w, feet - 0.3, s));
        looked++;
        if (!board || board.y < feet - 0.08) bare++;
        else expect(Math.abs(board.y - feet), `${s} ${w}`).toBeLessThan(0.035);
      }
    }
    expect(bare / looked).toBeLessThan(0.12);
  });

  it("leaves the way over it free, up to the tips of his ears", () => {
    for (let s = -long + 0.3; s < long; s += 0.35) {
      const feet = bridgeDeckHeight(bridge, s);
      for (const up of [0.15, 0.5, 0.9, 1.3, 1.7]) {
        expect(hit(new THREE.Vector3(-half + BRIDGE_RAIL_INSET + 0.18, feet + up, s), new THREE.Vector3(half - BRIDGE_RAIL_INSET - 0.18, feet + up, s)), `${s} ${up}`).toBeNull();
      }
    }
  });

  it("has a rail on either side, where he is stopped", () => {
    const line = half - BRIDGE_RAIL_INSET;
    const points = facesOf(model).map((face) => face.middle);
    for (const side of [-1, 1]) {
      for (let s = -long + 0.5; s < long - 0.5; s += 0.5) {
        const feet = bridgeDeckHeight(bridge, s);
        // Looking out over the edge at the height of his chest, or a little higher or lower, there is something to hold on to.
        const held = [0.45, 0.52, 0.59, 0.66, 0.73, 0.8, 0.87, 0.94].some((up) => hit(new THREE.Vector3(side * (line - 0.3), feet + up, s), new THREE.Vector3(side * (line + 0.3), feet + up, s)));
        expect(held, `${side} ${s}`).toBe(true);
      }
      expect(points.some((p) => Math.abs(p.x - side * line) < 0.15 && p.y > bridgeDeckHeight(bridge, p.z) + 0.6)).toBe(true);
    }
  });

  it("stands on posts that go down into the sand", () => {
    const [sin, cos] = [Math.sin(bridge.yaw), Math.cos(bridge.yaw)];
    const bedAt = (p: THREE.Vector3) => terrainHeight(bridge.x + p.x * cos + p.z * sin, bridge.z - p.x * sin + p.z * cos);
    const low = corners(model).filter((p) => p.y < bridgeDeckHeight(bridge, p.z) - 0.5);
    /** The feet of the posts: the lowest of the corners that are near each other. */
    const feet: THREE.Vector3[] = [];
    for (const p of [...low].sort((a, b) => a.y - b.y)) if (!feet.some((f) => Math.hypot(f.x - p.x, f.z - p.z) < 0.6)) feet.push(p);
    expect(feet.length).toBeGreaterThanOrEqual(8);
    for (const foot of feet) expect(foot.y, `${foot.x} ${foot.z}`).toBeLessThan(bedAt(foot) - 0.05);
  });
});
