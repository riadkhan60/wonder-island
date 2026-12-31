import { describe, expect, it } from "vitest";
import { polylineDistance } from "@/game/world/curves";
import { STREAM } from "@/game/world/town/sites";
import { CANYON_ROADS } from "./canyonDriving";
import { CASTLE_PARK } from "./castleSite";
import { IDLE, parkedKart, stepKart, type KartWorld } from "./kart";
import { standingPony, stepPony } from "./pony";
import { TOWN_ROADS } from "./townSite";

/** Ways out to the sea all round an island: the last dry spot along each of them, facing out. */
function shores(ground: KartWorld["ground"]): { x: number; z: number; yaw: number }[] {
  return Array.from({ length: 24 }, (_, i) => {
    const yaw = (i / 24) * Math.PI * 2;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    let out = 160;
    while (out > 0 && ground(sin * out, cos * out) < 0.1) out -= 0.25;
    return { x: sin * (out - 3), z: cos * (out - 3), yaw };
  });
}

/** Clear of the town's stream, which is deeper than the sea lets anybody in, and is there to be driven through. */
const beach = (spot: { x: number; z: number }) => polylineDistance(STREAM.points, spot.x, spot.z) > 14;

describe("how far a vehicle goes into the sea", () => {
  for (const [name, roads] of [["the kart", CANYON_ROADS], ["the digger", TOWN_ROADS]] as const) {
    it(`is a hand deep for ${name}, anywhere on the beach, with Go held all the while`, () => {
      let wet = 0;
      for (const spot of shores(roads.ground)) {
        if (roads === TOWN_ROADS && !beach(spot)) continue;
        let kart = parkedKart(spot, roads);
        let deepest = 0;
        for (let i = 0; i < 360; i++) {
          ({ kart } = stepKart(kart, { ...IDLE, throttle: 1 }, 1 / 60, roads));
          deepest = Math.min(deepest, roads.ground(kart.x, kart.z));
        }
        expect(deepest, `${spot.x},${spot.z}`).toBeGreaterThan(-0.3);
        if (deepest < 0) wet++;
      }
      // And it does get its wheels wet.
      expect(wet).toBeGreaterThan(12);
    });
  }

  it("is up to her knees for Domino", () => {
    let wet = 0;
    for (const spot of shores(CASTLE_PARK.ground)) {
      let pony = standingPony(spot, CASTLE_PARK);
      let deepest = 0;
      for (let i = 0; i < 360; i++) {
        ({ pony } = stepPony(pony, { ...IDLE, throttle: 1, jump: false }, 1 / 60, CASTLE_PARK));
        deepest = Math.min(deepest, CASTLE_PARK.ground(pony.kart.x, pony.kart.z));
      }
      expect(deepest, `${spot.x},${spot.z}`).toBeGreaterThan(-0.45);
      if (deepest < 0) wet++;
    }
    expect(wet).toBeGreaterThan(8);
  });
});
