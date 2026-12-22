import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import * as LAYOUT from "@/game/world/railway/layout";
import { CLUTTER_SIZE, getScenery, TREE_SIZE } from "@/game/world/railway/scenery";
import { CROSSING, PLATFORM, SPAWN, TUNNEL, TURNTABLE } from "@/game/world/railway/sites";
import { terrainHeight } from "@/game/world/railway/terrain";
import type { Solid } from "../../lib/solids";
import { hillHeight, WING, wingFront } from "./landmarks";
import { buildScenerySolids, buildSolids } from "./solids";

const { CLOCK_TOWER, ENGINE_SHED, GATE_POSTS, HALTS, HOME, SIGNAL_BOX, STATION, TUNNEL_WALLS, WATER_TOWER, NPCS, BELLS, STARS, GEMS, FAWN_PLACES, SIGNPOST, MUSIC_BOX } = LAYOUT;
const solids = buildSolids();
const everything = [...solids, ...buildScenerySolids()];
const MIDDLE = PLAYER.radius + PLAYER.halfHeight;

function inside(solid: Solid, x: number, y: number, z: number, room = 0): boolean {
  if (Math.abs(y - solid.y) > solid.half) return false;
  const [dx, dz] = [x - solid.x, z - solid.z];
  if (solid.shape === "drum") return Math.hypot(dx, dz) <= solid.radius + room;
  const across = dx * Math.cos(solid.yaw) - dz * Math.sin(solid.yaw);
  const along = dx * Math.sin(solid.yaw) + dz * Math.cos(solid.yaw);
  return Math.abs(across) <= solid.halfWide + room && Math.abs(along) <= solid.halfDeep + room;
}
const stops = (x: number, z: number, room = 0) => everything.some((solid) => inside(solid, x, terrainHeight(x, z) + MIDDLE, z, room));

const ROUNDS: Record<string, { x: number; z: number; radius: number }[]> = {
  station: [STATION], "clock-tower": [CLOCK_TOWER], "engine-shed": [ENGINE_SHED], "signal-box": [SIGNAL_BOX], "water-tower": [WATER_TOWER], home: [HOME], tunnel: [...TUNNEL_WALLS],
  ...Object.fromEntries(GATE_POSTS.map((post, i) => [`gate-${i}`, [post]])),
  ...Object.fromEntries(HALTS.map((halt) => [`halt-${halt.number}`, [halt]])),
};

describe("what stops Milo at Whistle Junction", () => {
  it("makes something solid of every landmark, and of nothing else", () => {
    expect(new Set(solids.map((s) => s.of))).toEqual(new Set(Object.keys(ROUNDS)));
  });

  it("keeps every solid on the round of ground the map gives its landmark", () => {
    for (const solid of solids) {
      // A drum's furthest point from the middle of the round, or a block's furthest corner.
      const furthest = (r: { x: number; z: number }) => {
        if (solid.shape === "drum") return Math.hypot(r.x - solid.x, r.z - solid.z) + solid.radius;
        const [sin, cos] = [Math.sin(solid.yaw), Math.cos(solid.yaw)];
        return Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, o]) => Math.hypot(solid.x + a * solid.halfWide * cos + o * solid.halfDeep * sin - r.x, solid.z - a * solid.halfWide * sin + o * solid.halfDeep * cos - r.z)));
      };
      expect(ROUNDS[solid.of].some((r) => furthest(r) <= r.radius + 0.06), solid.of).toBe(true);
    }
  });

  it("sets every solid into the ground, and too high to hop on by mistake but for the step at Milo's door", () => {
    for (const solid of everything) {
      expect(solid.y - solid.half, solid.of).toBeLessThan(terrainHeight(solid.x, solid.z));
      expect(solid.y + solid.half, solid.of).toBeGreaterThan(terrainHeight(solid.x, solid.z) + 0.2);
    }
  });

  it("stops Milo at the hill where the hill is drawn, and leaves the whole way through it open", () => {
    // Coming at the hill from the west or the east he is stopped where it is already up to his knees, and never in thin air.
    for (const side of [-1, 1]) {
      let met = TUNNEL.halfWidth + 3;
      while (!stops(TUNNEL.x + side * met, TUNNEL.z) && met > 0) met -= 0.05;
      expect(met).toBeGreaterThan(TUNNEL.halfBore + 6);
      expect(hillHeight(met, 0)).toBeGreaterThan(0.1);
      expect(hillHeight(met, 0)).toBeLessThan(2.2);
    }
    for (let z = TUNNEL.z - TUNNEL.halfLength - 2; z <= TUNNEL.z + TUNNEL.halfLength + 2; z += 0.4) {
      for (let x = -TUNNEL.halfBore + 0.5; x <= TUNNEL.halfBore - 0.5; x += 0.4) expect(stops(TUNNEL.x + x, z), `${x}, ${z}`).toBe(false);
      // And no gap through its sides to get lost in.
      if (Math.abs(z - TUNNEL.z) < TUNNEL.halfLength - 0.2) for (const side of [-1, 1]) expect(stops(TUNNEL.x + side * (TUNNEL.halfBore + 1), z), `the side at ${z}`).toBe(true);
    }
  });

  it("stops Milo before the walls at each side of the tunnel's mouth, so that he never walks into them", () => {
    for (const end of [-1, 1]) for (const side of [-1, 1]) for (let x = WING.from; x <= WING.to; x += 0.2) expect(stops(TUNNEL.x + side * x, TUNNEL.z + end * (wingFront(x) - 0.1), PLAYER.radius), `${side * x}, ${end}`).toBe(true);
  });

  it("leaves free every place a child must be able to stand", () => {
    const places = [SPAWN, ...NPCS, ...BELLS, ...STARS, ...GEMS, ...FAWN_PLACES, SIGNPOST, MUSIC_BOX, TURNTABLE, { x: CROSSING.x, z: 40 }];
    for (const p of places) expect(stops(p.x, p.z, 0.2), `${p.x}, ${p.z}`).toBe(false);
    for (let x = PLATFORM.west; x <= PLATFORM.east - 0.6; x += 0.5) for (let z = PLATFORM.north; z <= PLATFORM.south; z += 0.5) expect(stops(x, z, PLAYER.radius), `the platform at ${x}, ${z}`).toBe(false);
    // Under the awning, up to the station's door.
    for (let out = 4.5; out > 2.3; out -= 0.2) expect(stops(STATION.x, STATION.z + out, PLAYER.radius)).toBe(false);
  });

  it("stands a post in every tree, and makes every churn, crate and stack solid, no bigger than the map says", () => {
    const { trees, clutter } = getScenery();
    trees.forEach((tree, i) => {
      const post = everything.find((s) => s.of === `tree-${i}`)!;
      expect(post.shape === "drum" && post.radius).toBeCloseTo(TREE_SIZE[tree.kind].trunk * tree.scale, 9);
    });
    clutter.forEach((thing, i) => {
      const solid = everything.find((s) => s.of === `${thing.kind}-${i}`)!;
      const reach = solid.shape === "drum" ? solid.radius : Math.hypot(solid.halfWide, solid.halfDeep);
      expect(reach).toBeLessThanOrEqual(CLUTTER_SIZE[thing.kind] * thing.scale);
      expect(reach).toBeGreaterThan(CLUTTER_SIZE[thing.kind] * thing.scale * 0.7);
    });
    expect(everything).toHaveLength(solids.length + trees.length + clutter.length);
  });
});
