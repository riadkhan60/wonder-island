import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CAMERA } from "@/game/config/player";
import { YARD } from "@/game/logic/tenYard";
import { BRIDGES } from "@/game/world/railway/layout";
import { GOODS_YARD, TURNTABLE } from "@/game/world/railway/sites";
import { BASE_HEIGHT, outsideRect } from "@/game/world/railway/terrain";
import { BALLAST, GAUGE, INNER_LOOP, LOOP, OUTER_LOOP, RAILS, trackDistance } from "@/game/world/railway/tracks";
import { getWorld } from "@/game/world/worlds";
import { topAt } from "../../lib/geometry";
import { buildViaduct } from "./landmarks";
import { buildRailway, buildTurntable, laidHigh, LAY, RAIL_TOP, spotOn, stations, trackMaterial, YARD_LINES, YARD_RUNS } from "./rails";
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

  it("shows its rails and sleepers on its ballast from far off on a small screen too", () => {
    // A material can have its faces drawn nearer than they lie: by so much for every dot of the screen, the more the steeper their depth
    // runs across it. Level ballast far off runs away steeply, and the side of a rail that stands on it not at all.
    const { polygonOffset, polygonOffsetFactor, polygonOffsetUnits } = trackMaterial;
    const pull = polygonOffset ? -polygonOffsetFactor : 0;
    const dot = (2 * Math.tan((CAMERA.fov * Math.PI) / 360)) / 360;
    for (const eye of [2.5, 4, 8]) {
      for (const far of [10, 25, 50, 100, 200]) {
        const nearer = (pull * dot * far * far) / eye;
        for (const top of [LAY.sleeper, LAY.rail]) {
          // Half way up its side: how far behind it the eye would come down on the ballast.
          const high = (top - LAY.ballast) / 2;
          expect(nearer, `${far} m off, ${eye} m up`).toBeLessThan((far * high) / (eye - high));
        }
      }
    }
    expect(polygonOffset && polygonOffsetUnits !== 0).toBe(false);
  });

  it("needs no such pull to be seen on what it lies on: level ground, and the viaduct's deck, both a little lower than its ballast", () => {
    const { groundHeight } = getWorld("railway");
    const [viaduct] = BRIDGES;
    const deck = buildViaduct(viaduct);
    const { position } = railway.attributes;
    const onTheViaduct: [x: number, z: number][] = [];
    for (let i = 0; i < position.count; i++) {
      const [x, z] = [position.getX(i), position.getZ(i)];
      const lies = groundHeight(x, z) - BASE_HEIGHT;
      expect(lies, `${x}, ${z}`).toBeLessThan(0.002);
      if (lies < -0.002) onTheViaduct.push([x, z]);
    }
    expect(onTheViaduct.length).toBeGreaterThan(100);
    for (const [x, z] of onTheViaduct.filter((_, i) => i % 9 === 0)) {
      const below = topAt(deck, x - viaduct.x, z - viaduct.z)! - BASE_HEIGHT;
      expect(below, `${x}, ${z}`).toBeGreaterThan(-0.01);
      expect(below, `${x}, ${z}`).toBeLessThan(LAY.ballast - 0.01);
    }
  });

  it("costs no more than a small hill", () => {
    expect(railway.attributes.position.count / 3).toBeLessThan(45000);
  });
});

describe("how high the tracks are laid at a place", () => {
  it("is over the ballast, the sleepers and the boards that lie there, so that only the rails stand out of a soft shadow on them", () => {
    let [tracks, boards, bare] = [0, 0, 0];
    // Places spread evenly over the whole island, and closer together where most is laid.
    const spread = (west: number, east: number, north: number, south: number, count: number) =>
      Array.from({ length: count }, (_, i) => [west + (east - west) * ((i * 0.7549) % 1), north + (south - north) * ((i * 0.5698) % 1)] as const);
    const { x: tableX, z: tableZ, radius } = TURNTABLE;
    const { west, east, north, south } = GOODS_YARD.ground;
    const places = [...spread(-60, 60, -52, 44, 900), ...spread(-2.4, 2.4, LOOP.south - 1.4, LOOP.south + LOOP.gap + 1.4, 120), ...spread(tableX - radius, tableX + radius, tableZ - radius, tableZ + radius, 60), ...spread(west, east, north, south, 200)];
    for (const [x, z] of places) {
      const found = under(x, z);
      const high = laidHigh(x, z);
      if (!found) {
        // On the bare ground it is nothing.
        expect(high === 0 || trackDistance(x, z) > 1, `${x.toFixed(2)},${z.toFixed(2)}`).toBe(true);
        if (high === 0) bare++;
        continue;
      }
      const top = found.y - BASE_HEIGHT;
      // Rails, and the buffers at the ends.
      if (top > LAY.rail - 0.01) continue;
      tracks++;
      expect(high, `${x.toFixed(2)},${z.toFixed(2)}`).toBeGreaterThanOrEqual(top - 0.002);
      expect(high).toBeLessThan(LAY.rail);
      if (high > LAY.sleeper) boards++;
    }
    expect(tracks).toBeGreaterThan(150);
    expect(boards).toBeGreaterThan(80);
    expect(bare).toBeGreaterThan(500);
  });

  it("is asked for a little further out by whoever wants to lie on it whole", () => {
    const { x, z, yaw } = spotOn(INNER_LOOP, 30);
    const beside = [x + Math.cos(yaw) * (BALLAST + 0.2), z - Math.sin(yaw) * (BALLAST + 0.2)] as const;
    expect(laidHigh(...beside)).toBe(0);
    expect(laidHigh(...beside, 0.4)).toBeGreaterThan(0);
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
