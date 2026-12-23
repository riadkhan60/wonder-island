import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BALL } from "@/game/logic/ball";
import { FORK, MARBLE_COURSE } from "@/game/logic/fairSite";
import { solids } from "@/game/world/clearance";
import { RUN_TRACK, SHORT_TRACK, nearestOnWay, runHalf } from "@/game/world/funfair/run";
import { poseAt } from "@/game/world/track";
import { getWorld } from "@/game/world/worlds";
import { bounds, corners, paintedIn, triangles } from "@/test/models";
import { LINING, SHORT_WAY } from "./palette";
import { buildForkSign, buildPost, buildRope, FORK_SIGN, HOOK, ropeMatrix, ropesOf, RopesDrawn, type Rope } from "./ropes";

const WAYS = [true, false] as const;
const ground = (x: number, z: number) => getWorld("funfair").groundHeight(x, z);
/** Spots along a rope, from one post to the other. */
const along = (rope: Rope, steps = 8) => Array.from({ length: steps + 1 }, (_, i) => ({ x: rope.from.x + ((rope.to.x - rope.from.x) * i) / steps, z: rope.from.z + ((rope.to.z - rope.from.z) * i) / steps }));

describe("the ropes of the race", () => {
  it("hang just where the rules stop a ball", () => {
    for (const shut of WAYS) {
      const { rim } = (shut ? MARBLE_COURSE.shut : MARBLE_COURSE.open).waiting;
      for (const rope of ropesOf(shut)) {
        for (const { x, z } of along(rope)) {
          // A ball that far out would be past its limit by just its own radius: its side touches the rope.
          expect(rim!(x, z)?.past ?? 0, `${shut ? "shut" : "open"} ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeGreaterThan(BALL.radius - 0.27);
          expect(rim!(x, z)!.past).toBeLessThan(BALL.radius + 0.27);
        }
      }
    }
  });

  it("go right round without a gap: two of them in the first round, and one more round the bank at the fork afterwards", () => {
    for (const shut of WAYS) {
      const ropes = ropesOf(shut);
      const key = ({ x, z }: { x: number; z: number }) => `${x.toFixed(3)},${z.toFixed(3)}`;
      const next = new Map(ropes.map((rope) => [key(rope.from), key(rope.to)]));
      // Every post has a rope that goes on from it, and one that comes to it.
      expect(next.size).toBe(ropes.length);
      expect(new Set(next.values()).size).toBe(ropes.length);
      const left = new Set(next.keys());
      let loops = 0;
      while (left.size > 0) {
        const [start] = left;
        for (let at = start; left.delete(at); ) at = next.get(at)!;
        loops++;
      }
      expect(loops).toBe(shut ? 2 : 3);
      for (const { from, to } of ropes) {
        const long = Math.hypot(to.x - from.x, to.z - from.z);
        expect(long).toBeGreaterThan(0.9);
        expect(long).toBeLessThan(7.1);
      }
      expect(ropes.length).toBeLessThan(200);
    }
  });

  it("shut the short way in the first round, and leave it open afterwards", () => {
    const middle = Array.from({ length: Math.floor(SHORT_TRACK.length) }, (_, i) => poseAt(SHORT_TRACK, i));
    const nearest = (shut: boolean) => {
      let least = Infinity;
      for (const rope of ropesOf(shut)) for (const spot of along(rope, 14)) for (const p of middle) least = Math.min(least, Math.hypot(p.x - spot.x, p.z - spot.z));
      return least;
    };
    expect(nearest(true)).toBeLessThan(0.6);
    expect(nearest(false)).toBeGreaterThan(4.4);
  });

  it("hang from posts on the ground, over the grass, and clear of everything that stands there", () => {
    const things = solids("funfair");
    for (const shut of WAYS) {
      for (const rope of ropesOf(shut)) {
        expect(rope.from.y).toBeCloseTo(ground(rope.from.x, rope.from.z), 5);
        along(rope).forEach(({ x, z }, i) => {
          const t = i / 8;
          const line = rope.from.y + (rope.to.y - rope.from.y) * t + HOOK - 0.3 * 4 * t * (1 - t);
          expect(line - ground(x, z), `${x.toFixed(1)}, ${z.toFixed(1)}`).toBeGreaterThan(0.55);
          expect(line - ground(x, z)).toBeLessThan(1.5);
          for (const thing of things) expect(Math.hypot(thing.x - x, thing.z - z) - thing.reach, `${x.toFixed(1)}, ${z.toFixed(1)} by something at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`).toBeGreaterThan(0.2);
        });
      }
    }
  });

  it("are laid from hook to hook, however steep it is, with the flags hanging straight down", () => {
    const from = { x: 3, y: 2, z: -5 };
    const to = { x: 8, y: 4.5, z: -1 };
    const matrix = ropeMatrix(from, to);
    const put = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(matrix).toArray();
    [from.x, from.y + HOOK, from.z].forEach((n, i) => expect(put(0, 0, 0)[i]).toBeCloseTo(n, 5));
    [to.x, to.y + HOOK, to.z].forEach((n, i) => expect(put(1, 0, 0)[i]).toBeCloseTo(n, 5));
    const [top, foot] = [put(0.5, 0, 0), put(0.5, -0.4, 0)];
    expect([foot[0], foot[2]]).toEqual([top[0], top[2]]);
    expect(foot[1]).toBeLessThan(top[1] - 0.2);
  });
});

describe("what they are made of", () => {
  it("is a post on the ground with a lamp on it, and a rope with little flags, all of few faces", () => {
    const { solid, glow } = buildPost();
    const post = bounds(corners(solid));
    expect(post.min.y).toBeLessThanOrEqual(-0.1);
    expect(post.max.y).toBeGreaterThan(HOOK);
    expect(post.max.y).toBeLessThan(1.6);
    const lamp = bounds(corners(glow));
    expect(lamp.min.y).toBeGreaterThan(HOOK - 0.1);
    expect(triangles(solid) + triangles(glow)).toBeLessThan(110);
    const rope = buildRope();
    const { min, max } = bounds(corners(rope));
    expect(min.x).toBeCloseTo(0, 1);
    expect(max.x).toBeCloseTo(1, 1);
    expect(min.y).toBeLessThan(-0.35);
    expect(min.y).toBeGreaterThan(-0.75);
    expect(triangles(rope)).toBeLessThan(45);
  });

  it("is drawn in stretches of the lap, so that those behind Milo cost nothing", () => {
    for (const shut of WAYS) {
      const drawn = new RopesDrawn(shut);
      const meshes = drawn.group.children as THREE.InstancedMesh[];
      const cost = meshes.reduce((sum, mesh) => sum + triangles(mesh.geometry) * mesh.count, 0);
      expect(cost).toBeLessThan(23_000);
      expect(meshes.length).toBeLessThanOrEqual(24);
      for (const mesh of meshes) {
        expect(mesh.boundingSphere!.radius, mesh.name).toBeLessThan(48);
        expect(mesh.castShadow).toBe(false);
      }
      // Every post and every rope is in one of them.
      const count = (what: string) => meshes.filter((mesh) => mesh.name.startsWith(what)).reduce((sum, mesh) => sum + mesh.count, 0);
      for (const what of ["posts", "lamps", "ropes"]) expect(count(what)).toBe(ropesOf(shut).length);
      drawn.dispose();
    }
  });
});

describe("the sign at the fork", () => {
  it("stands on the bank between the two ways, behind the rope, and looks at whoever comes", () => {
    const { x, z, yaw } = FORK_SIGN;
    for (const way of ["run", "short"] as const) {
      const at = nearestOnWay(way, x, z)!;
      expect(at.distance - runHalf(way, at.along)).toBeGreaterThan(1.1);
      expect(at.distance - runHalf(way, at.along)).toBeLessThan(4);
    }
    const coming = poseAt(RUN_TRACK, FORK.in - 12);
    const far = Math.hypot(coming.x - x, coming.z - z);
    expect((Math.sin(yaw) * (coming.x - x) + Math.cos(yaw) * (coming.z - z)) / far).toBeGreaterThan(0.95);
  });

  it("shows the smooth run to the left, and the grass straight on", () => {
    const sign = buildForkSign();
    const { min, max } = bounds(corners(sign.solid));
    expect(min.y).toBeLessThan(0);
    expect(max.y).toBeGreaterThan(3);
    expect(max.y).toBeLessThan(4.6);
    // Over the ropes, and over a ball that rolls along beside them.
    const boards = bounds(paintedIn(sign.solid, LINING.side[0], SHORT_WAY.mownDeep));
    expect(boards.min.y).toBeGreaterThan(HOOK + 0.1);
    expect(boards.max.x - boards.min.x).toBeGreaterThan(4);
    // Seen from in front, which is along -z, the left is the side of small x.
    const smooth = bounds(paintedIn(sign.solid, LINING.side[0]));
    const grass = bounds(paintedIn(sign.solid, SHORT_WAY.mownDeep));
    expect(smooth.max.x).toBeLessThan(0.1);
    expect(grass.min.x).toBeGreaterThan(-0.1);
    // The one is as long as it points to the left, and the other as high as it points on.
    expect(smooth.max.x - smooth.min.x).toBeGreaterThan(1.3 * (smooth.max.y - smooth.min.y));
    expect(grass.max.y - grass.min.y).toBeGreaterThan(1.15 * (grass.max.x - grass.min.x));
    expect(triangles(sign.solid) + triangles(sign.glow)).toBeLessThan(1000);
  });
});
