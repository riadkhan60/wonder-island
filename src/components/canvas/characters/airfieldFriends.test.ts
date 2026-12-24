import type * as THREE from "three";
import { describe, expect, it } from "vitest";
import { bounds, corners, facesOf, paintedIn, triangles } from "@/test/models";
import { FRIENDS } from "../lib/palette";
import { buildStork } from "./airfieldFriends";

const middle = (points: readonly THREE.Vector3[]) => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
  z: points.reduce((sum, p) => sum + p.z, 0) / points.length,
});
const sides = (points: readonly THREE.Vector3[]) => ({ left: points.filter((p) => p.x > 0.02).length, right: points.filter((p) => p.x < -0.02).length });

const ALL = { stork: buildStork() };

describe("the friends of Skylark Airfield", () => {
  it("stand on the ground, face forward and keep inside the room they are given", () => {
    for (const [who, model] of Object.entries(ALL)) {
      const box = bounds(corners(model.body));
      expect(Math.abs(box.min.y), who).toBeLessThan(0.03);
      expect(box.max.y, who).toBeLessThanOrEqual(model.height + 0.01);
      expect(model.rig.eyes[1], who).toBeLessThan(model.height);
      const eyes = corners(model.eyes);
      expect(Math.min(...eyes.map((p) => p.z)) + model.rig.eyes[2], who).toBeGreaterThan(0);
      expect(sides(eyes).left, who).toBe(sides(eyes).right);
      expect(triangles(model.body) + triangles(model.eyes) + triangles(model.arm) * 2, who).toBeLessThan(4_600);
    }
  });

  it("have skins that face outwards: nothing is lit from inside", () => {
    for (const [who, model] of Object.entries(ALL)) {
      const faces = facesOf(model.body);
      const about = middle(corners(model.body));
      const outward = faces.filter((f) => f.looks.x * (f.middle.x - about.x) + f.looks.z * (f.middle.z - about.z) + f.looks.y * (f.middle.y - about.y) > 0);
      expect(outward.length / faces.length, who).toBeGreaterThan(0.6);
    }
  });

  it("stands Stefan on long red legs, white all over but for the black feathers of his wings and tail, with a long straight red beak", () => {
    const c = FRIENDS.stork;
    const { body, arm, height, rig } = ALL.stork;
    const legs = bounds(paintedIn(body, c.legs));
    expect(legs.max.y - legs.min.y).toBeGreaterThan(height * 0.25);
    expect(sides(paintedIn(body, c.legs)).left).toBe(sides(paintedIn(body, c.legs)).right);
    const beak = bounds(paintedIn(body, c.beak));
    // Longer than his head is, straight ahead, at the height of his face.
    expect(beak.max.z - beak.min.z).toBeGreaterThan(0.5);
    expect(beak.max.y - beak.min.y).toBeLessThan(0.25);
    expect(Math.abs((beak.max.y + beak.min.y) / 2 - rig.eyes[1])).toBeLessThan(0.15);
    // Black at the ends of his wings and at his tail, behind him.
    const feathers = paintedIn(arm, c.feather);
    expect(feathers.length).toBeGreaterThan(20);
    expect(middle(feathers).y).toBeLessThan(middle(corners(arm)).y);
    expect(middle(paintedIn(body, c.feather)).z).toBeLessThan(-0.35);
  });

  it("dresses Stefan as the postman he is: a blue cap with a red band and a gold badge, and a bag of letters at his side", () => {
    const c = FRIENDS.stork;
    const { body, rig } = ALL.stork;
    const [cap, band, badge] = [c.cap, c.capBand, c.badge].map((colour) => paintedIn(body, colour));
    for (const part of [cap, band, badge]) expect(middle(part).y).toBeGreaterThan(rig.eyes[1] + 0.08);
    expect(middle(badge).z).toBeGreaterThan(middle(band).z + 0.1);
    const [bag, letters] = [c.bag, c.letter].map((colour) => paintedIn(body, colour));
    expect(Math.abs(middle(bag).x)).toBeGreaterThan(0.25);
    expect(middle(letters).y).toBeGreaterThan(middle(bag).y);
    expect(Math.sign(middle(letters).x)).toBe(Math.sign(middle(bag).x));
    // A cap to the eyes, not a hat box: it hides neither his eyes nor his beak.
    expect(Math.min(...cap.map((p) => p.y))).toBeGreaterThan(rig.eyes[1] + 0.06);
  });
});
