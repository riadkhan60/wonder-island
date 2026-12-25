/** What has been put up for the party: the carrot cake, Quinn's camera, the lanterns on their strings and the little lamps. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { PLAYER } from "@/game/config/player";
import { BUTTERCUP_PLACE, CAKE, LANTERN_POLES, PARTY_START, POLE, QUINNS_CAMERA, WAY_LAMPS } from "@/game/chapter/partyPlaces";
import { STAR } from "@/game/chapter/photo";
import { ALL_WORLDS } from "@/game/world/worlds";
import { apart, lightness } from "@/test/colours";
import { bounds, corners, facesOf, paintedIn, ready, triangles, undersideAt } from "@/test/models";
import { sentForShadow } from "@/test/shadows";
import { SUN_DIRECTION } from "../world/Sky";
import { standsAt } from "../worlds/airfield/planeRide";
import { PLANE_WHEELS, PROPELLER, WHEEL } from "../worlds/airfield/planes";
import { joined } from "../worlds/funfair/kit";
import { ROPE } from "../worlds/funfair/palette";
import { CAKE_COLOURS, CANDLES, STRING_LAMPS, STRING_HALOS, buildCake, buildPartyThings, buildPhotoCamera, partySolids } from "./partyThings";

const GROUND = PARTY_START.y;
const cake = joined(buildCake());
const camera = joined(buildPhotoCamera());
const all = buildPartyThings();

describe("the carrot cake", () => {
  it("is in tiers, stands on its foot, and is bigger than Milo, but not too big for its place", () => {
    const { min, max } = bounds(corners(cake.solid!));
    expect(min.y).toBeLessThan(0);
    expect(max.y).toBeGreaterThan(2);
    expect(max.y).toBeLessThan(3.4);
    expect(Math.max(...corners(cake.solid!).map((p) => Math.hypot(p.x, p.z)))).toBeLessThan(CAKE.radius);
    // Three tiers: seen from the side it gets narrower twice.
    const sponge = paintedIn(cake.solid!, CAKE_COLOURS.sponge);
    const wide = [0.8, 1.55, 2.15].map((y) => Math.max(...sponge.filter((p) => Math.abs(p.y - y) < 0.28).map((p) => Math.hypot(p.x, p.z))));
    expect(wide[0]).toBeGreaterThan(wide[1] + 0.25);
    expect(wide[1]).toBeGreaterThan(wide[2] + 0.2);
  });

  it("is of cream, sponge and carrots, and they are plain to tell apart", () => {
    const { cream, sponge, carrot, leaf } = CAKE_COLOURS;
    for (const hex of [cream, sponge, carrot, leaf]) expect(paintedIn(cake.solid!, hex).length, hex).toBeGreaterThan(20);
    expect(apart(cream, sponge)).toBeGreaterThan(0.12);
    expect(apart(cream, carrot)).toBeGreaterThan(0.2);
    expect(apart(sponge, carrot)).toBeGreaterThan(0.08);
  });

  it("has a candle for every island, each with its little light over it", () => {
    expect(CANDLES).toHaveLength(ALL_WORLDS.length);
    const lights = corners(cake.glow!);
    for (const [x, y, z] of CANDLES) {
      const mine = lights.filter((p) => Math.hypot(p.x - x, p.z - z) < 0.09);
      expect(mine.length).toBeGreaterThan(5);
      expect(Math.min(...mine.map((p) => p.y))).toBeGreaterThan(y - 0.03);
      expect(Math.max(...mine.map((p) => p.y))).toBeLessThan(y + 0.3);
      // It stands in the cream, and not in the air, and ends where its light begins.
      expect(undersideAt(cake.solid!, x, z)).toBeLessThan(0.6);
      const stick = corners(cake.solid!).filter((p) => Math.hypot(p.x - x, p.z - z) < 0.05);
      expect(Math.max(...stick.map((p) => p.y))).toBeCloseTo(y, 3);
      expect(Math.min(...stick.map((p) => p.y))).toBeCloseTo(y - 0.32, 3);
    }
    for (const [i, a] of CANDLES.entries()) for (const b of CANDLES.slice(i + 1)) expect(Math.hypot(a[0] - b[0], a[2] - b[2])).toBeGreaterThan(0.35);
  });


  it("has a little carrot in every gap between two candles, and the biggest one on its top", () => {
    const carrots = paintedIn(cake.solid!, CAKE_COLOURS.carrot);
    const tiers = [...new Set(CANDLES.map(([, y]) => y))].map((y) => CANDLES.filter((candle) => candle[1] === y));
    expect(tiers).toHaveLength(2);
    for (const tier of tiers) {
      tier.forEach(([x, , z], i) => {
        const [nx, , nz] = tier[(i + 1) % tier.length];
        const between = Math.hypot((x + nx) / 2, (z + nz) / 2);
        const [gx, gz] = [((x + nx) / 2 / between) * Math.hypot(x, z), ((z + nz) / 2 / between) * Math.hypot(x, z)];
        expect(Math.min(...carrots.map((p) => Math.hypot(p.x - gx, p.z - gz))), `after candle ${i}`).toBeLessThan(0.1);
        expect(Math.min(...carrots.map((p) => Math.hypot(p.x - x, p.z - z))), `by candle ${i}`).toBeGreaterThan(0.12);
      });
    }
    const top = carrots.reduce((a, b) => (b.y > a.y ? b : a));
    expect(Math.hypot(top.x, top.z)).toBeLessThan(0.05);
    expect(top.y).toBeGreaterThan(2.6);
  });
});

describe("Quinn's camera", () => {
  it("stands on three legs that reach the ground, and looks ahead", () => {
    const points = corners(camera.solid!);
    const { min, max } = bounds(points);
    expect(min.y).toBeLessThan(0.01);
    expect(max.y).toBeGreaterThan(1.4);
    expect(max.y).toBeLessThan(2);
    // Three feet, a third of the way round from each other.
    const feet = points.filter((p) => p.y < 0.12);
    const turns = [...new Set(feet.map((p) => Math.round((Math.atan2(p.x, p.z) / (2 * Math.PI) + 1) * 3 + 0.5) % 3))];
    expect(turns).toHaveLength(3);
    // The glass is at its front, up on the legs.
    const glass = paintedIn(camera.solid!, CAKE_COLOURS.glass);
    expect(glass.length).toBeGreaterThan(8);
    for (const p of glass) {
      expect(p.z).toBeGreaterThan(max.z - 0.12);
      expect(p.y).toBeGreaterThan(1.2);
    }
  });
});

describe("the lanterns", () => {
  it("hang from their strings on both sides, high over his head, no two alike side by side", () => {
    expect(STRING_LAMPS.length).toBeGreaterThan(20);
    for (const { x, y, z, size } of STRING_LAMPS) {
      expect(y - 1.25 * size - GROUND).toBeGreaterThan(1.5 + PLAYER.jumpSpeed ** 2 / (2 * PLAYER.gravity));
      expect(y - GROUND).toBeLessThan(POLE.high);
      expect(Math.abs(x)).toBeGreaterThan(13);
      expect(z).toBeLessThan(24.1);
    }
    for (const [i, lamp] of STRING_LAMPS.entries()) {
      const next = STRING_LAMPS[i + 1];
      if (next && Math.hypot(next.x - lamp.x, next.z - lamp.z) < 3) expect(`${next.shape} ${next.tone}`).not.toBe(`${lamp.shape} ${lamp.tone}`);
    }
    // The string goes by where the lantern is tied to it.
    const solid = corners(all.solid);
    for (const { x, y, z } of STRING_LAMPS) expect(Math.min(...solid.map((p) => Math.hypot(p.x - x, p.y - y, p.z - z)))).toBeLessThan(1.1);
  });

  it("hang on strings that sag in the middle, stars with their flat sides to the way", () => {
    for (let i = 0; i < STRING_LAMPS.length; i += 4) {
      const [first, second, third, last] = STRING_LAMPS.slice(i, i + 4).map(({ y }) => y);
      expect(Math.min(first, last) - Math.max(second, third)).toBeGreaterThan(0.2);
      expect(first).toBeCloseTo(last, 1);
    }
    const glow = corners(all.glow);
    const stars = STRING_LAMPS.filter(({ shape }) => shape === "star");
    expect(stars.length).toBeGreaterThan(3);
    for (const { x, y, z, size } of stars) {
      const { min, max } = bounds(glow.filter((p) => Math.hypot(p.x - x, p.y - (y - 0.6 * size), p.z - z) < 0.6 * size));
      expect(max.z - min.z, `the star at ${x}, ${z}`).toBeGreaterThan(2 * (max.x - min.x));
    }
  });

  it("hang on strings that are to be seen from every side", () => {
    // A string is a pipe: looked at from its middle every face of it looks away.
    const faces = facesOf(all.solid).filter((face) => face.is(ROPE));
    expect(faces.length).toBeGreaterThan(200);
    const spans = LANTERN_POLES.flatMap((poles) => poles.slice(1).map((to, i) => [poles[i], to]));
    for (const [from, to] of spans) {
      const mine = faces.filter(({ middle }) => Math.sign(middle.x) === Math.sign(from.x) && middle.z < from.z && middle.z > to.z);
      const centre = bounds(mine.flatMap(({ corners: three }) => three)).getCenter(new THREE.Vector3());
      const room = mine.reduce((sum, { corners: three }) => {
        const [a, b, c] = three.map((p) => p.clone().sub(centre));
        return sum + a.dot(b.cross(c)) / 6;
      }, 0);
      expect(room, `from ${from.z} to ${to.z}`).toBeGreaterThan(1e-4);
    }
  });

  it("have a soft light round every one of them, and round the little lamps and the candles", () => {
    expect(STRING_HALOS.length).toBe(STRING_LAMPS.length + WAY_LAMPS.length + 1);
    const glow = corners(all.glow);
    for (const { x, y, z } of STRING_HALOS) expect(Math.min(...glow.map((p) => Math.hypot(p.x - x, p.y - y, p.z - z)))).toBeLessThan(0.75);
  });

  it("hang from poles that stand on the ground where the rules have them", () => {
    const solid = corners(all.solid);
    for (const pole of LANTERN_POLES.flat()) {
      const mine = solid.filter((p) => Math.hypot(p.x - pole.x, p.z - pole.z) < 0.35);
      expect(Math.min(...mine.map((p) => p.y))).toBeLessThan(GROUND);
      expect(Math.max(...mine.map((p) => p.y))).toBeGreaterThan(GROUND + POLE.high);
      expect(Math.max(...mine.map((p) => p.y))).toBeLessThan(GROUND + POLE.high + 0.4);
      // It goes up to where the string is tied to it.
      const faces = facesOf(all.solid).filter(({ middle }) => Math.hypot(middle.x - pole.x, middle.z - pole.z) < 0.14);
      for (let y = 0.4; y < POLE.high; y += 0.2) expect(faces.some(({ corners: three }) => Math.min(...three.map((p) => p.y)) <= GROUND + y && Math.max(...three.map((p) => p.y)) >= GROUND + y), `${y.toFixed(1)} m up`).toBe(true);
    }
  });
});

describe("all of it together", () => {
  it("is painted and lit, bright, and little to draw", () => {
    ready(all.solid);
    ready(all.glow);
    expect(triangles(all.solid)).toBeLessThan(12_500);
    expect(triangles(all.glow)).toBeLessThan(4000);
    const { color } = all.glow.attributes;
    for (let i = 0; i < color.count; i++) expect(lightness(new THREE.Color().fromBufferAttribute(color as THREE.BufferAttribute, i))).toBeGreaterThan(0.4);
  });

  it("has everything where the rules have it", () => {
    const solid = corners(all.solid);
    const near = (at: { x: number; z: number }, far: number) => solid.filter((p) => Math.hypot(p.x - at.x, p.z - at.z) < far);
    const [sweet, alone] = [bounds(near(CAKE, CAKE.radius)), bounds(corners(cake.solid!))];
    expect(sweet.max.y - GROUND).toBeCloseTo(alone.max.y, 2);
    expect(sweet.max.x - sweet.min.x).toBeCloseTo(alone.max.x - alone.min.x, 2);
    const camera = near(QUINNS_CAMERA, 0.7);
    // It looks to the north, to the great cloud.
    const glass = camera.filter((p) => p.z === Math.min(...camera.map((one) => one.z)));
    expect(glass[0].y - GROUND).toBeGreaterThan(1.2);
    for (const lamp of WAY_LAMPS) expect(near(lamp, 0.4).length).toBeGreaterThan(10);
    // Milo's place in the photograph is free.
    expect(near(STAR, 1.6)).toEqual([]);
    // Buttercup stands beside the cloud on her wheels, with her propeller on her nose, which she turns to the party.
    const plane = near(BUTTERCUP_PLACE, 3.4);
    expect(bounds(plane).min.y - GROUND).toBeGreaterThan(-0.03);
    expect(bounds(plane).min.y - GROUND).toBeLessThan(0.05);
    const [ahead, across] = [{ x: Math.sin(BUTTERCUP_PLACE.yaw), z: Math.cos(BUTTERCUP_PLACE.yaw) }, { x: Math.cos(BUTTERCUP_PLACE.yaw), z: -Math.sin(BUTTERCUP_PLACE.yaw) }];
    const along = (p: { x: number; z: number }, way: { x: number; z: number }) => (p.x - BUTTERCUP_PLACE.x) * way.x + (p.z - BUTTERCUP_PLACE.z) * way.z;
    const wings = plane.map((p) => along(p, across));
    expect(Math.max(...wings) - Math.min(...wings)).toBeGreaterThan(4);
    // Nothing of her is further ahead than the tip of her nose, in the middle between her wings.
    const tip = plane.reduce((a, b) => (along(b, ahead) > along(a, ahead) ? b : a));
    expect(Math.abs(along(tip, across))).toBeLessThan(0.1);
    expect(tip.y - GROUND).toBeCloseTo(PROPELLER.at[1], 1);
    // All four wheels are under her, on the ground.
    const at = standsAt(BUTTERCUP_PLACE);
    const placed = new THREE.Matrix4().compose(new THREE.Vector3(at.x, at.y, at.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(at.pitch, at.yaw, at.roll, "YXZ")), new THREE.Vector3(1, 1, 1));
    expect(PLANE_WHEELS).toHaveLength(4);
    for (const wheel of PLANE_WHEELS) {
      const hub = new THREE.Vector3(...wheel).applyMatrix4(placed);
      const rim = plane.filter((p) => p.distanceTo(hub) < WHEEL.radius + 0.02 && p.distanceTo(hub) > WHEEL.radius * 0.9);
      expect(rim.length).toBeGreaterThan(8);
      expect(Math.min(...rim.map((p) => p.y)) - GROUND).toBeCloseTo(0, 1);
      expect(Math.max(...rim.map((p) => p.y)) - GROUND).toBeCloseTo(2 * WHEEL.radius, 1);
    }
    const nose = plane.filter((p) => along(p, ahead) > PROPELLER.at[2] - 0.12);
    expect(Math.max(...nose.map((p) => Math.hypot(along(p, across), p.y - GROUND - PROPELLER.at[1])))).toBeGreaterThan(PROPELLER.radius * 0.8);
  });

  it("casts the shadow of all of it with about half of its triangles, those turned away from the sun", () => {
    const { solid } = all;
    const sent = sentForShadow(solid);
    expect(sent / triangles(solid)).toBeLessThan(0.62);
    // The sun is shown only what is turned away from it, and all of that comes first.
    const towards = facesOf(solid).map(({ corners: [a, b, c] }) => b.clone().sub(a).cross(c.clone().sub(a)).normalize().dot(SUN_DIRECTION));
    expect(Math.max(...towards.slice(0, sent))).toBeLessThan(0.01);
    expect(Math.min(...towards.slice(sent))).toBeGreaterThan(0);
    // The eye is shown everything.
    expect(solid.drawRange).toEqual({ start: 0, count: triangles(solid) * 3 });
  });

  it("stops Milo at the cake, at the camera and at every pole", () => {
    const stops = partySolids();
    const at = (x: number, z: number) => stops.filter((stop) => stop.shape === "drum" && Math.hypot(stop.x - x, stop.z - z) < 0.01);
    for (const pole of LANTERN_POLES.flat()) expect(at(pole.x, pole.z)[0].y + at(pole.x, pole.z)[0].half - GROUND).toBeCloseTo(POLE.high, 5);
    const [sweet] = at(CAKE.x, CAKE.z);
    expect(sweet.shape === "drum" && sweet.radius).toBe(CAKE.radius);
    // So high that he does not land on it with a hop, for it is for everybody.
    expect(sweet.y + sweet.half - GROUND).toBeGreaterThan(PLAYER.jumpSpeed ** 2 / (2 * PLAYER.gravity) + 0.3);
    expect(at(QUINNS_CAMERA.x, QUINNS_CAMERA.z)).toHaveLength(1);
    expect(stops).toHaveLength(LANTERN_POLES.flat().length + 2);
  });
});
