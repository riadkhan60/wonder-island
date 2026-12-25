/** The light and the sky of the last chapter: a bright morning over the sea, and a golden evening at the party. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { QUALITY_PRESETS } from "@/game/config/quality";
import { getScenery } from "@/game/world/airfield/scenery";
import { SUN } from "@/game/world/light";
import { apart, blueness, lightness, seen, shown, strength } from "@/test/colours";
import { triangles } from "@/test/models";
import { BLOB_SHADOW_OPACITY } from "../lib/materials";
import { BED_CLUMPS, buildCrop, CROP_KINDS, CROP_PLANTS } from "../worlds/airfield/fields";
import { buildFlower, buildTuft } from "../worlds/airfield/growing";
import { AIRFIELD_LOOK } from "../worlds/airfield/look";
import { PAVING } from "../worlds/airfield/palette";
import { buildClump } from "../worlds/airfield/worldGarden";
import { FUNFAIR_LOOK } from "../worlds/funfair/look";
import type { WorldLook } from "../worlds/types";
import { CROWD_DETAIL } from "./families";
import { PARTY_LOOK, PARTY_PLANTS, SEA_LOOK } from "./looks";
import { CLOUDS, STAIRS } from "./palette";

/** The light that falls on something that faces a way: the sun's and the sky's together, as the lamps of a world make it. */
function lightOn(look: WorldLook, facing: THREE.Vector3): THREE.Color {
  const { sun, sunStrength, skyBounce, groundBounce, bounceStrength } = look.light;
  const towards = Math.max(0, facing.dot(new THREE.Vector3(SUN.x, SUN.y, SUN.z).normalize()));
  const sky = new THREE.Color(groundBounce).lerp(new THREE.Color(skyBounce), 0.5 + 0.5 * facing.y).multiplyScalar(bounceStrength);
  return sky.add(new THREE.Color(sun).multiplyScalar(sunStrength * towards)).multiplyScalar(1 / Math.PI);
}
const bright = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
/** Up, to the south, to the north-west in the shade, and to the east. */
const FACING = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-0.8, 0, -0.6), new THREE.Vector3(1, 0, 0)];

describe("the evening of the party", () => {
  it("is as bright as the day on the ground, on a friend's face and in the shade: nobody is left in the dark", () => {
    for (const facing of FACING) expect(bright(lightOn(PARTY_LOOK, facing))).toBeGreaterThan(bright(lightOn(AIRFIELD_LOOK, facing)) * 0.94);
    expect(lightness(PARTY_LOOK.sky.top)).toBeGreaterThan(0.55);
  });

  it("is warm: a breath of gold in the light, but white things stay all but white", () => {
    for (const facing of FACING.slice(0, 2)) {
      const { r, g, b } = lightOn(PARTY_LOOK, facing);
      expect(r).toBeGreaterThan(b * 1.05);
      expect(Math.max(r, g, b) / Math.min(r, g, b)).toBeLessThan(1.35);
    }
  });

  it("has a sky that goes from gold through rose to blue, and the far sea melts into its foot", () => {
    const { top, middle, horizon, fog } = PARTY_LOOK.sky;
    expect(blueness(horizon)).toBeLessThan(-0.06);
    expect(blueness(top)).toBeGreaterThan(0.08);
    // The rose in between is as strong as the two others, so that it is no grey.
    expect(strength(middle)).toBeGreaterThan(0.08);
    const rose = new THREE.Color(middle).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
    expect(rose.r - Math.max(rose.g, rose.b)).toBeGreaterThan(0.15);
    expect(rose.b).toBeGreaterThan(rose.g);
    // And by that one knows that it is evening: none of it is as it is by day.
    for (const part of ["top", "middle", "horizon"] as const) for (const day of [AIRFIELD_LOOK, SEA_LOOK]) expect(apart(PARTY_LOOK.sky[part], day.sky[part]), part).toBeGreaterThan(0.05);
    expect(lightness(top)).toBeLessThan(lightness(middle) - 0.05);
    expect(lightness(middle)).toBeLessThan(lightness(horizon) - 0.05);
    expect(apart(fog, shown(horizon))).toBeLessThan(0.004);
  });

  it("is an evening of its own, and not the one of Lantern Fair", () => {
    for (const part of ["top", "middle", "horizon"] as const) expect(apart(PARTY_LOOK.sky[part], FUNFAIR_LOOK.sky[part]), part).toBeGreaterThan(0.05);
  });

  it("lets the great cloud stand out white against it", () => {
    expect(apart(CLOUDS.great, PARTY_LOOK.sky.middle)).toBeGreaterThan(0.12);
    expect(lightness(CLOUDS.great)).toBeGreaterThan(lightness(PARTY_LOOK.sky.horizon) + 0.02);
  });

  it("has soft shadows of the same tone as the sun's own beside them, wherever the guests stand", () => {
    const up = FACING[0];
    const look = (light: WorldLook["light"]) => lightOn({ ...PARTY_LOOK, light }, up);
    const [inTheSun, inTheShade] = [look(PARTY_LOOK.light), look({ ...PARTY_LOOK.light, sunStrength: 0 })];
    const pictured = (colour: THREE.Color) => colour.getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
    for (const ground of [PAVING.stone, PAVING.tarmac, CLOUDS.great, ...STAIRS]) {
      const [sunny, shade] = [inTheSun, inTheShade].map((light) => shown(new THREE.Color(ground).multiply(light)));
      const [under, over] = [pictured(sunny), pictured(shown(PARTY_LOOK.blobShadow))];
      const mix = (a: number, b: number) => a + (b - a) * BLOB_SHADOW_OPACITY;
      const soft = new THREE.Color().setRGB(mix(under.r, over.r), mix(under.g, over.g), mix(under.b, over.b), THREE.SRGBColorSpace);
      const [[light, x, y], [other, u, v]] = [seen(soft), seen(shade)];
      expect(light, ground).toBeLessThan(lightness(sunny) - 0.05);
      // On ground of a strong colour a see-through shadow is always a little greyer.
      expect(Math.hypot(x - u, y - v), ground).toBeLessThan(0.022 + 0.2 * strength(ground));
      expect(Math.abs(light - other), ground).toBeLessThan(0.13);
    }
  });

  it("leaves the ground of the airfield as it is", () => {
    expect(PARTY_LOOK.paintGround).toBe(AIRFIELD_LOOK.paintGround);
    expect(PARTY_LOOK.shadeSpots).toBe(AIRFIELD_LOOK.shadeSpots);
    expect(PARTY_LOOK.plainGround).toBe(true);
    expect(PARTY_LOOK.fogRange).toEqual(AIRFIELD_LOOK.fogRange);
  });
});

describe("the meadows round the party", () => {
  it("have fewer flowers and less grass than on other days, for two hundred guests are to be drawn as well", () => {
    const { tufts, flowers } = getScenery();
    const all =
      triangles(buildTuft()) * tufts.length +
      triangles(buildFlower()) * flowers.length +
      triangles(buildClump()) * BED_CLUMPS.length +
      CROP_KINDS.reduce((sum, crop) => sum + triangles(buildCrop(crop)) * CROP_PLANTS[crop].length, 0);
    // Whoever has the best graphics sees no more of the two together than a third of the 400,000 triangles there may be in a picture.
    expect(all * QUALITY_PRESETS.high.decorDensity * PARTY_PLANTS + CROWD_DETAIL.party).toBeLessThan(400_000 / 3);
    // But they are not bare: on the best graphics there are more of them than on the simplest on any other day.
    expect(QUALITY_PRESETS.high.decorDensity * PARTY_PLANTS).toBeGreaterThan(QUALITY_PRESETS.low.decorDensity * 1.2);
  });
});

describe("the morning over the sea", () => {
  it("is brighter than the day on the airfield, and its sea has no edge", () => {
    for (const facing of FACING) expect(bright(lightOn(SEA_LOOK, facing))).toBeGreaterThan(bright(lightOn(AIRFIELD_LOOK, facing)));
    expect(apart(SEA_LOOK.sky.fog, shown(SEA_LOOK.sky.horizon))).toBeLessThan(0.006);
    expect(SEA_LOOK.cloud).toBeNull();
    expect(SEA_LOOK.water.wide).toBe(true);
  });
});
