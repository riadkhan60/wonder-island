import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { YARD } from "@/game/logic/tenYard";
import { GOODS_YARD, TURNTABLE } from "@/game/world/railway/sites";
import { BASE_HEIGHT, outsideRect } from "@/game/world/railway/terrain";
import { BALLAST, GAUGE, INNER_LOOP, LOOP, OUTER_LOOP, RAILS, trackDistance } from "@/game/world/railway/tracks";
import { buildRailway, buildTurntable, LAY, RAIL_TOP, spotOn, stations, YARD_LINES, YARD_RUNS } from "./rails";
import { TRACK } from "./palette";

const railway = buildRailway();
const mesh = new THREE.Mesh(railway, new THREE.MeshBasicMaterial());
const ray = new THREE.Raycaster();
/** What lies under a point: how high, and in which colour. */
function under(x: number, z: number): { y: number; colour: string } | null {
  ray.set(new THREE.Vector3(x, 20, z), new THREE.Vector3(0, -1, 0));
  const hit = ray.intersectObject(mesh)[0];
  if (!hit?.face) return null;
  return { y: hit.point.y, colour: `#${new THREE.Color().fromBufferAttribute(railway.attributes.color, hit.face.a).getHexString()}` };
}

describe("the tracks as they are laid", () => {
  it("lays two bright rails, a gauge apart, along every line an engine runs on", () => {
    for (const [name, track] of [["inner", INNER_LOOP], ["outer", OUTER_LOOP], ...Object.values(RAILS.edges).map((e) => [e.id, e.track] as const)] as const) {
      for (let k = 1; k < 8; k++) {
        const p = spotOn(track, (track.length * k) / 8 + 0.31);
        for (const side of [-1, 1]) {
          const seen = under(p.x + (Math.cos(p.yaw) * side * GAUGE) / 2, p.z - (Math.sin(p.yaw) * side * GAUGE) / 2);
          if (Math.hypot(p.x - TURNTABLE.x, p.z - TURNTABLE.z) < TURNTABLE.radius + 1) continue;
          expect(seen, `${name} ${k}`).not.toBeNull();
          expect(seen!.colour, `${name} ${k}`).toBe(TRACK.rail);
          expect(seen!.y).toBeCloseTo(RAIL_TOP, 2);
        }
      }
    }
  });

  it("keeps every track's bends round to the eye", () => {
    const poses = stations(INNER_LOOP);
    for (let i = 1; i < poses.length; i++) {
      const turn = Math.abs(Math.atan2(Math.sin(poses[i].yaw - poses[i - 1].yaw), Math.cos(poses[i].yaw - poses[i - 1].yaw)));
      expect(turn).toBeLessThan(0.09);
    }
    expect(poses.length).toBeLessThan(260);
  });

  it("lies low enough for Milo to walk over, and only on its own ground", () => {
    const { position } = railway.attributes;
    let buffers = 0;
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      expect(y).toBeGreaterThan(BASE_HEIGHT - 0.05);
      if (y > RAIL_TOP + 0.01) {
        buffers += 1;
        expect(y).toBeLessThan(BASE_HEIGHT + 0.8);
      }
      const own = trackDistance(x, z) < BALLAST + 0.05 || outsideRect(GOODS_YARD.ground, x, z) === 0 || Math.hypot(x - TURNTABLE.x, z - TURNTABLE.z) < TURNTABLE.radius + 0.4 || Math.abs(x) < 2.3;
      expect(own, `${x}, ${z}`).toBe(true);
    }
    expect(buffers).toBeGreaterThan(100);
    expect(LAY.rail).toBeLessThan(0.2);
  });

  it("faces every top up to the sky", () => {
    // Look down on the ballast between the rails and beside them, on both loops: something is there.
    for (const z of [LOOP.south, LOOP.south + LOOP.gap]) for (const out of [-0.8, -0.2, 0.2, 0.8]) expect(under(-20.3, z + out)).not.toBeNull();
  });

  it("costs no more than a small hill", () => {
    expect(railway.attributes.position.count / 3).toBeLessThan(45000);
  });
});

describe("the goods yard's sidings", () => {
  it("has a siding for each truck the child may pick, all inside the yard, far enough apart for the trucks", () => {
    expect(YARD_LINES.sidings).toHaveLength(YARD.sidings);
    YARD_LINES.sidings.forEach((x, i) => {
      expect(outsideRect(GOODS_YARD.ground, x, YARD_LINES.back)).toBe(0);
      if (i) expect(x - YARD_LINES.sidings[i - 1]).toBeGreaterThan(2.2);
    });
    expect(outsideRect(GOODS_YARD.ground, YARD_LINES.front.east, YARD_LINES.front.z)).toBe(0);
    expect(outsideRect(GOODS_YARD.ground, YARD_LINES.front.west, YARD_LINES.front.z)).toBe(0);
  });

  it("runs every truck out smoothly to the front track and past where the other one waits", () => {
    for (const run of YARD_RUNS) {
      const end = spotOn(run, run.length - 0.01);
      expect(end.z).toBeCloseTo(YARD_LINES.front.z, 1);
      expect(end.x).toBeGreaterThan(YARD_LINES.goalX);
      for (let s = 1; s < run.length; s += 0.25) {
        const [a, b] = [spotOn(run, s - 0.25), spotOn(run, s)];
        expect(Math.abs(Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)))).toBeLessThan(0.4);
      }
    }
  });
});

describe("the turntable", () => {
  it("has a clear pit to turn in: no rails of the shed line run into it", () => {
    for (let k = 0; k < 40; k++) {
      const [angle, out] = [k * 2.4, 0.3 + (k / 40) * (TURNTABLE.radius - 0.4)];
      expect(under(TURNTABLE.x + Math.sin(angle) * out, TURNTABLE.z + Math.cos(angle) * out)!.y).toBeLessThan(BASE_HEIGHT + 0.05);
    }
    // And the line comes right up to it.
    const { track } = RAILS.edges.shed;
    const p = spotOn(track, track.length - TURNTABLE.radius - 0.6);
    expect(under(p.x + (Math.cos(p.yaw) * GAUGE) / 2, p.z - (Math.sin(p.yaw) * GAUGE) / 2)!.colour).toBe(TRACK.rail);
  });

  it("fits in its pit however it is turned, its rails level with the line's", () => {
    const table = buildTurntable();
    const { position } = table.attributes;
    let top = 0;
    for (let i = 0; i < position.count; i++) {
      expect(Math.hypot(position.getX(i), position.getZ(i))).toBeLessThan(TURNTABLE.radius + 0.06);
      top = Math.max(top, position.getY(i));
    }
    expect(BASE_HEIGHT + top).toBeCloseTo(RAIL_TOP, 5);
  });
});
