/** What stops Milo at the party: nothing that is not to be seen, all that is, and never his way to anybody. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { BUTTERCUP_PLACE, CAKE, GUESTS, LANTERN_POLES, PARTY_START, PARTY_WORLD, QUINNS_CAMERA } from "@/game/chapter/partyPlaces";
import { GREAT_STEPS, STAR } from "@/game/chapter/photo";
import { PARTY } from "@/game/chapter/party";
import { PLAYER } from "@/game/config/player";
import { distanceToSegment2D } from "@/game/core/math";
import { PARKED_PLANES } from "@/game/world/airfield/layout";
import { LIGHTHOUSE_SITE, NEST_TREE_SITE, TERMINAL_SITE, TOWER_SITE, WINDMILL_SITE } from "@/game/world/airfield/sites";
import type { Point2 } from "@/game/world/types";
import { facesOf } from "@/test/models";
import { getFriendModel } from "../characters/friendParts";
import type { Solid } from "../lib/solids";
import { standsAt } from "../worlds/airfield/planeRide";
import { buildPlane, buildWheel, PLANE_WHEELS } from "../worlds/airfield/planes";
import { buildTrunks } from "../worlds/airfield/solids";
import { buildPartyGround } from "./partyGround";

const flat = (a: Point2, b: Point2) => Math.hypot(a.x - b.x, a.z - b.z);
const solids = [...buildPartyGround(), ...buildTrunks()];

/** Whether a point on the map is in a solid, or no further than `slack` from it. */
function hits(solid: Solid, { x, z }: Point2, slack: number): boolean {
  const [dx, dz] = [x - solid.x, z - solid.z];
  if (solid.shape === "drum") return Math.hypot(dx, dz) < solid.radius + slack;
  const [sin, cos] = [Math.sin(solid.yaw), Math.cos(solid.yaw)];
  return Math.abs(dx * cos - dz * sin) < solid.halfWide + slack && Math.abs(dx * sin + dz * cos) < solid.halfDeep + slack;
}
const inTheWay = (at: Point2, slack: number = PLAYER.radius) => solids.filter((solid) => solid.of !== "great-cloud" && hits(solid, at, slack));

describe("what stops Milo at the party", () => {
  it("is Buttercup where she stands now, and no plane where the friends' stand on other days", () => {
    const planes = solids.filter((solid) => solid.of === "plane");
    expect(planes.length).toBeGreaterThan(5);
    for (const plane of planes) expect(flat(plane, BUTTERCUP_PLACE)).toBeLessThan(3);
    for (const { x, z } of PARKED_PLANES) if (flat({ x, z }, BUTTERCUP_PLACE) > 5) expect(inTheWay({ x, z }, 1).filter((solid) => solid.of === "plane")).toEqual([]);
    const at = standsAt(BUTTERCUP_PLACE);
    const stood = new THREE.Matrix4().compose(new THREE.Vector3(at.x, at.y, at.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(at.pitch, at.yaw, at.roll, "YXZ")), new THREE.Vector3(1, 1, 1));
    const loose = [buildPlane("milo"), ...PLANE_WHEELS.map((wheel) => buildWheel().translate(...wheel))].flatMap((geometry) =>
      facesOf(geometry)
        .map((face) => face.middle.clone().applyMatrix4(stood))
        .filter((p) => p.y > at.y + 0.42 && p.y < at.y + 1.15 && !planes.some((plane) => hits(plane, p, 0.16) && Math.abs(p.y - plane.y) < plane.half + 0.16)),
    );
    expect(loose.map((p) => p.toArray().map((v) => v.toFixed(2)))).toEqual([]);
    // She is on her wheels.
    expect(at.y).toBeCloseTo(PARTY_WORLD.supportHeight(at.x, at.z), 1);
  });

  it("is the cake, Quinn's camera, every pole and every step of the great cloud", () => {
    for (const at of [CAKE, QUINNS_CAMERA, ...LANTERN_POLES.flat()]) expect(inTheWay(at, 0).length).toBeGreaterThan(0);
    expect(solids.filter((solid) => solid.of === "great-cloud").length).toBeGreaterThanOrEqual(GREAT_STEPS.length);
  });

  it("is all that stands on the airfield on other days as well", () => {
    for (const [name, site] of Object.entries({ TOWER_SITE, TERMINAL_SITE, WINDMILL_SITE, LIGHTHOUSE_SITE, NEST_TREE_SITE })) expect(inTheWay(site, 0).length, name).toBeGreaterThan(0);
  });

  it("leaves him his way to everybody who has come, to the star, the cake and Buttercup", () => {
    /** Half a metre from one point to the next. */
    const [step, wide, south, north] = [0.5, 60, 40, -30];
    const [across, along] = [(2 * wide) / step + 1, (south - north) / step + 1];
    const at = (k: number): Point2 => ({ x: (k % across) * step - wide, z: Math.floor(k / across) * step + north });
    const friends = PARTY_WORLD.npcs.map((npc) => ({ ...npc, radius: getFriendModel(npc.species).radius }));
    const open = Uint8Array.from({ length: across * along }, (_, k) => {
      const here = at(k);
      if (PARTY_WORLD.terrainHeight(here.x, here.z) < 0) return 0;
      return solids.some((solid) => hits(solid, here, PLAYER.radius)) || friends.some((friend) => flat(friend, here) < friend.radius + PLAYER.radius) ? 0 : 1;
    });
    const start = Math.round((PARTY_START.z - north) / step) * across + Math.round((PARTY_START.x + wide) / step);
    const reached = new Uint8Array(open.length);
    const queue = [start];
    reached[start] = 1;
    for (let k = queue.pop(); k !== undefined; k = queue.pop()) {
      for (const next of [k - 1, k + 1, k - across, k + across]) {
        if (next < 0 || next >= open.length || Math.abs((next % across) - (k % across)) > 1 || !open[next] || reached[next]) continue;
        reached[next] = 1;
        queue.push(next);
      }
    }
    const stands = Array.from(reached.keys()).filter((k) => reached[k]).map(at);
    const near = (to: Point2, within: number) => stands.some((spot) => flat(spot, to) <= within);
    const far = GUESTS.filter((guest) => !near(guest, PARTY.near - 0.7)).map(({ who }) => who.id);
    expect(far).toEqual([]);
    for (const friend of friends) expect(near(friend, PLAYER.interactRadius - 0.6), friend.id).toBe(true);
    expect(near(STAR, 0.6)).toBe(true);
    expect(near(CAKE, CAKE.radius + 1)).toBe(true);
    expect(near(BUTTERCUP_PLACE, 3)).toBe(true);
  });

  it("is nowhere on the straight way from beside Quinn's camera to the golden star, not even a friend", () => {
    const from = { x: QUINNS_CAMERA.x - 1.5, z: QUINNS_CAMERA.z + 0.8 };
    for (let i = 0; i <= 100; i++) {
      const t = i / 100;
      const at = { x: from.x + (STAR.x - from.x) * t, z: from.z + (STAR.z - from.z) * t };
      expect(inTheWay(at, PLAYER.radius + 0.35).map((solid) => solid.of)).toEqual([]);
    }
    for (const npc of PARTY_WORLD.npcs) expect(distanceToSegment2D(npc.x, npc.z, from.x, from.z, STAR.x, STAR.z), npc.id).toBeGreaterThan(getFriendModel(npc.species).radius + PLAYER.radius + 0.5);
  });
});
