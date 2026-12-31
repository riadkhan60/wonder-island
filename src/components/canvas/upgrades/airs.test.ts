import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { WORLD_IDS } from "@/game/world/types";
import { FIELD_LOOK } from "../chapter/fieldLook";
import { PARTY_LOOK, SEA_LOOK } from "../chapter/looks";
import { hazeOf } from "../lib/haze";
import { WORLD_VIEWS } from "../worlds";
import type { WorldLook } from "../worlds/types";
import { AHEAD, AIRS, airOf, BEGINS, BEHIND, growth, KEEPS, type AirPlace, type Reach } from "./airs";

const LOOKS = { ...Object.fromEntries(WORLD_IDS.map((id) => [id, WORLD_VIEWS[id].look])), sea: SEA_LOOK, party: PARTY_LOOK, field: FIELD_LOOK } as Record<AirPlace, WorldLook>;
const PLACES = Object.keys(LOOKS) as AirPlace[];
const HAZY = PLACES.filter((place) => AIRS[place]);

/** How much of a thing the haze over the ground takes away where it is as thick as it can be, all the way from where it begins. */
const mostLost = ({ begins, ahead, most }: Reach, away: number, mean = 1) => 1 - Math.exp(-most * mean * growth((away - begins) / ahead));
/** How high the ground lies where most of an island is. */
const groundOf = (place: AirPlace) => (place === "funfair" ? 2.6 : 1.6);
const farHaze = ([near, far]: readonly [number, number], away: number) => THREE.MathUtils.smoothstep(away, near, far);

describe("the air of every island", () => {
  it("is thought of for each of them and for the last chapter, and there is none on the moon", () => {
    expect(Object.keys(AIRS).sort()).toEqual([...PLACES].sort());
    expect(PLACES.filter((place) => !AIRS[place])).toEqual(["moon"]);
  });

  it("leaves everything a child looks for at least 85 parts of a hundred of its own color, 30 metres ahead of Milo on foot and 70 in a race, with the old haze over it", () => {
    expect([AHEAD, KEEPS]).toEqual([{ foot: 30, race: 70 }, 0.85]);
    for (const place of HAZY) {
      const { fogRange } = LOOKS[place];
      const { foot, race } = airOf(AIRS[place]!, LOOKS[place]);
      for (const [name, haze, ahead] of [["foot", foot, AHEAD.foot + BEHIND], ["race", race, AHEAD.race + BEHIND]] as const) {
        for (let away = 0; away <= ahead; away++) {
          const old = farHaze(fogRange, away);
          // Under water one never saw as far as that: there the new haze adds nothing where the old one has taken that much.
          const kept = (1 - mostLost(haze, away)) * (1 - old);
          expect(kept, `${place} ${name} at ${away} m`).toBeGreaterThanOrEqual(Math.min(KEEPS, 1 - old) - 1e-9);
        }
      }
    }
  });

  it("veils nothing near: not Milo, wherever a child turns the view, nor anything within twelve metres", () => {
    for (const place of HAZY) {
      const { foot, race } = airOf(AIRS[place]!, LOOKS[place]);
      expect(foot.begins, place).toBeGreaterThanOrEqual(12);
      // The kart ahead of one's own is no more than some thirty metres off.
      expect(race.begins, place).toBeGreaterThanOrEqual(30);
    }
    expect(BEGINS.race).toBeGreaterThan(BEGINS.foot);
  });

  it("is there soon after it begins, as much as it may be, and only behind what is looked for does it grow on", () => {
    expect([growth(-1), growth(0)]).toEqual([0, 0]);
    let before = 0;
    for (let share = 0.05; share <= 1; share += 0.05) {
      expect(growth(share)).toBeGreaterThan(before);
      expect(growth(share)).toBeLessThanOrEqual(1);
      before = growth(share);
    }
    expect(growth(0.4)).toBeGreaterThan(0.65);
    for (const share of [2, 3, 5]) expect(growth(share + 1) - growth(share)).toBeCloseTo(growth(3) - growth(2), 1);
    expect(growth(3)).toBeGreaterThan(2.5);
  });

  it("can be felt: from one shore of an island to the other it takes a good fifth from what lies on the ground, seen from where the eye is as Milo walks", () => {
    for (const place of HAZY) {
      if (place === "reef" || place === "sea" || place === "field") continue;
      const { foot, up, thins } = airOf(AIRS[place]!, LOOKS[place]);
      const ground = groundOf(place);
      const [low, high] = [(ground + 5.4 - up) * thins, (ground - up) * thins];
      const mean = (Math.exp(-high) - Math.exp(-low)) / (low - high);
      expect(mostLost(foot, 80, Math.min(1, mean)), place).toBeGreaterThan(0.2);
      // And already half way to what one looks for there is something in the air.
      expect(mostLost(foot, 27, Math.min(1, mean)), place).toBeGreaterThan(0.07);
    }
  });

  it("lies near the ground, over one and a half times Milo's height or little more: a treetop is out of it", () => {
    for (const place of HAZY) {
      if (place === "reef" || place === "sea") continue;
      const { up, thins } = airOf(AIRS[place]!, LOOKS[place]);
      const ground = groundOf(place);
      expect(up - ground, place).toBeGreaterThan(1.5);
      expect(up - ground, place).toBeLessThan(2.7);
      expect(1 / thins, place).toBeGreaterThanOrEqual(1.5 * 1.7);
      expect(1 / thins, place).toBeLessThan(2.2 * 1.7);
      expect(Math.exp(-(ground + 7.5 - up) * thins), place).toBeLessThan(0.25);
    }
  });

  it("takes its color from the sky and the lights there: light, never grey, never lighter than white, and warmer on the side of the sun", () => {
    for (const place of HAZY) {
      const { cool, warm } = airOf(AIRS[place]!, LOOKS[place]);
      const haze = new THREE.Color(hazeOf(LOOKS[place].sky.horizon)).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
      for (const [name, [r, g, b]] of [["cool", cool], ["warm", warm]] as const) {
        const seen = [r * haze.r, g * haze.g, b * haze.b];
        expect(Math.max(...seen), `${place} ${name}`).toBeLessThanOrEqual(1.0001);
        // Under water it is as blue as the water.
        if (place === "reef") continue;
        expect(Math.min(...seen), `${place} ${name}`).toBeGreaterThan(0.6);
        expect(Math.max(...seen), `${place} ${name}`).toBeGreaterThan(0.86);
        expect(Math.max(...seen) - Math.min(...seen), `${place} ${name}`).toBeGreaterThan(0.04);
      }
      expect(warm[0] / warm[2], place).toBeGreaterThan(cool[0] / cool[2]);
    }
  });
});
