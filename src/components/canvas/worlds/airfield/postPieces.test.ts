import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { POST, POST_FIELD } from "@/game/logic/worldPost";
import { GARDEN_MAP } from "@/game/world/airfield/sites";
import { apart } from "@/test/colours";
import { bounds, corners, facesOf, floating, holes, lookingDownOn, paintedIn, ready, triangles } from "@/test/models";
import { GARDEN, PAINT, POSTAGE, WATER } from "./palette";
import { buildMark, buildPostParcel, buildRipple, buildRope, CLOTH, MARK, PARCEL, parcelChute, RIBBONS } from "./postPieces";
import { PARACHUTE, buildParachute } from "./parachute";

/** What a painted piece looks like once it is tinted, as the parcels are, each with a ribbon of its own. */
const tinted = (geometry: THREE.BufferGeometry, hex: string) => {
  const [colours, traits, tint] = [geometry.attributes.color, geometry.attributes.traits, new THREE.Color(hex)];
  const out = geometry.clone();
  const color = new Float32Array(colours.count * 3);
  for (let i = 0; i < colours.count; i++) {
    const much = traits.getX(i);
    [colours.getX(i) * (1 + much * (tint.r - 1)), colours.getY(i) * (1 + much * (tint.g - 1)), colours.getZ(i) * (1 + much * (tint.b - 1))].forEach((v, k) => (color[i * 3 + k] = v));
  }
  out.setAttribute("color", new THREE.BufferAttribute(color, 3));
  return out;
};

describe("a parcel for the World Garden", () => {
  const parcel = buildPostParcel();

  it("is a big box that stands on its foot, with nothing loose about it", () => {
    ready(parcel);
    const { min, max } = bounds(corners(parcel));
    expect(min.y).toBeCloseTo(0, 6);
    expect(max.x).toBeGreaterThan(1.1);
    expect(max.x).toBeLessThan(1.4);
    expect(-min.x).toBeCloseTo(max.x, 3);
    // The bow is what the rope is tied to.
    expect(max.y).toBeCloseTo(PARCEL.tied, 1);
    expect(PARCEL.tied).toBeGreaterThan(PARCEL.high + 0.2);
    expect(floating(parcel)).toEqual([]);
    expect(holes(parcel, 150)).toEqual([]);
    expect(triangles(parcel)).toBeLessThan(420);
  });

  it("is of brown paper with a ribbon round it both ways and a bow on top, and does not say whom it is for", () => {
    for (const ribbon of RIBBONS) {
      const over = lookingDownOn(facesOf(tinted(parcel, ribbon)));
      const at = (x: number, z: number) => over(x, z)!;
      // Seen from above: a cross of ribbon, and paper in all four corners.
      for (const share of [0.55, 0.8, 0.95]) {
        for (const side of [-1, 1]) {
          expect(at(PARCEL.halfWide * share * side, 0).is(ribbon)).toBe(true);
          expect(at(0, PARCEL.halfDeep * share * side).is(ribbon)).toBe(true);
          for (const other of [-1, 1]) expect(at(PARCEL.halfWide * 0.75 * side, PARCEL.halfDeep * 0.75 * other).is(POSTAGE.paper)).toBe(true);
        }
      }
      // The ribbon stands out from the paper, and the paper from water, lawn and snow.
      expect(apart(ribbon, POSTAGE.paper)).toBeGreaterThan(0.2);
    }
    for (const under of [WATER.shallow, WATER.deep, GARDEN.snow, ...Object.values(GARDEN.lawns)]) expect(apart(POSTAGE.paper, under), under).toBeGreaterThan(0.15);
    // Nothing is written on it.
    expect(paintedIn(parcel, PAINT.ink)).toEqual([]);
    expect(RIBBONS).toHaveLength(2);
    expect(apart(RIBBONS[0], RIBBONS[1])).toBeGreaterThan(0.25);
  });

  it("is let down on a rope, one metre of which is made to be as long as it has to be", () => {
    const rope = buildRope();
    ready(rope);
    const { min, max } = bounds(corners(rope));
    expect([min.y, max.y]).toEqual([0, 1]);
    // Thick enough to be seen from up there, and pale.
    expect(max.x).toBeGreaterThan(0.06);
    expect(max.x).toBeLessThan(0.12);
    expect(apart(POSTAGE.rope, WATER.deep)).toBeGreaterThan(0.3);
    expect(triangles(rope)).toBeLessThan(20);
  });

  it("hangs under a parachute that is wider than itself, strings and all fixed to its bow, and small enough to look past", () => {
    const cloth = buildParachute().applyMatrix4(parcelChute({ x: 3, y: 10, z: -5 }, 0.4, 1, 1, new THREE.Matrix4()));
    const { min, max } = bounds(corners(cloth));
    expect((max.x - min.x) / 2).toBeCloseTo(PARACHUTE.radius * CLOTH.wide, 0);
    expect((max.x - min.x) / 2).toBeGreaterThan(PARCEL.halfWide * 1.3);
    expect((max.x + min.x) / 2).toBeCloseTo(3, 0);
    expect((max.z + min.z) / 2).toBeCloseTo(-5, 0);
    // Its straps end where the parcel is tied.
    expect(min.y).toBeGreaterThan(10 + PARCEL.high);
    expect(min.y).toBeLessThan(10 + PARCEL.tied + 0.05);
    // Under Buttercup all the while.
    expect(POST.hangs + (max.y - 10)).toBeLessThan(POST_FIELD.height);
    // It sways a little on its way down, but hangs still for whoever wants less motion.
    const tops = [false, true].map((calm) => [0, 0.4, 0.9, 1.5, 2.2].map((now) => new THREE.Vector3(0, PARACHUTE.top, 0).applyMatrix4(parcelChute({ x: 3, y: 10, z: -5 }, 0.4, 1, now, new THREE.Matrix4(), calm))));
    const [sways, still] = tops.map((all) => Math.max(...all.map((top) => top.distanceTo(all[0]))));
    expect(sways).toBeGreaterThan(0.02);
    expect(sways).toBeLessThan(0.8);
    expect(still).toBe(0);
    // Folded it is a small bundle, and gone when it has not begun to open.
    const bundle = bounds(corners(buildParachute().applyMatrix4(parcelChute({ x: 3, y: 10, z: -5 }, 0.4, 0.001, 1, new THREE.Matrix4()))));
    expect(bundle.max.x - bundle.min.x).toBeLessThan(0.8);
  });
});

describe("the mark under a parcel", () => {
  const mark = buildMark();
  const over = lookingDownOn(facesOf(mark));
  const round = (reach: number, i: number) => over(Math.cos((i / 48) * Math.PI * 2 + 0.01) * reach, Math.sin((i / 48) * Math.PI * 2 + 0.01) * reach);

  it("is a ring like a postmark, white with a red band in it, that shows on water, lawn and snow", () => {
    ready(mark);
    const { min, max } = bounds(corners(mark));
    expect(max.x).toBeCloseTo(MARK.radius, 1);
    expect(max.y - min.y).toBeLessThan(0.1);
    for (let i = 0; i < 48; i++) {
      expect(round(MARK.band - 0.02, i)!.is(PAINT.red)).toBe(true);
      expect(round(MARK.radius - 0.4, i)!.is(PAINT.white)).toBe(true);
      expect(round(MARK.hole + 0.05, i)!.is(PAINT.white)).toBe(true);
    }
    for (const face of facesOf(mark)) expect(face.looks.y).toBeGreaterThan(0.9);
    for (const under of [WATER.shallow, GARDEN.snow, ...Object.values(GARDEN.lawns)]) expect(Math.max(apart(PAINT.red, under), apart(PAINT.white, under)), under).toBeGreaterThan(0.3);
    expect(triangles(mark)).toBeLessThan(420);
  });

  it("has an edge of small round teeth, as a stamp has", () => {
    const edge = Array.from({ length: 720 }, (_, i) => {
      const [x, z] = [Math.cos((i / 720) * Math.PI * 2), Math.sin((i / 720) * Math.PI * 2)];
      let far: number = MARK.radius + 0.1;
      while (!over(x * far, z * far)) far -= 0.02;
      return far;
    });
    const [out, in_] = [Math.max(...edge), Math.min(...edge)];
    expect(out - in_).toBeGreaterThan(0.12);
    const beyond = edge.map((far) => far > (out + in_) / 2);
    expect(beyond.filter((is, i) => is && !beyond[(i + 719) % 720]).length).toBe(MARK.teeth);
    // Round ones: there is more of each than of the gap beside it.
    expect(beyond.filter(Boolean).length).toBeGreaterThan(360);
  });

  it("is open in the middle, wider than a parcel, and has no cross or dot there: it is a place to put something down on, never a sight", () => {
    for (let i = 0; i < 400; i++) {
      const [x, z] = [((i % 20) / 19) * 2 - 1, (Math.floor(i / 20) / 19) * 2 - 1];
      if (Math.hypot(x, z) < 1) expect(over(x * MARK.hole * 0.97, z * MARK.hole * 0.97)).toBeNull();
    }
    expect(MARK.hole).toBeGreaterThan(Math.hypot(PARCEL.halfWide, PARCEL.halfDeep));
    // Smaller than the smallest thing it is to be put on: a child sees at once which lawn it is over.
    expect(MARK.radius).toBeLessThan(GARDEN_MAP.scale * 10);
  });
});

describe("the ring that goes out over the water", () => {
  it("is thin, white and flat, a metre wide before it goes", () => {
    const ripple = buildRipple();
    ready(ripple);
    const points = corners(ripple);
    const { min, max } = bounds(points);
    expect(max.x).toBeCloseTo(1, 2);
    expect(max.y - min.y).toBeLessThan(1e-6);
    expect(Math.min(...points.map((p) => Math.hypot(p.x, p.z)))).toBeGreaterThan(0.8);
    expect(triangles(ripple)).toBeLessThan(90);
  });
});
