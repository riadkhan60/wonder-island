import type * as THREE from "three";
import { describe, expect, it } from "vitest";
import { bounds, corners, facesOf, paintedIn, reach } from "@/test/models";
import { FRIENDS } from "../lib/palette";
import { buildAlbatross, buildFlamingo, buildHeron, buildLobster, buildManatee, buildPuffin, buildPuffling, buildSeal } from "./harbourFriends";

const middle = (points: readonly THREE.Vector3[]) => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
  z: points.reduce((sum, p) => sum + p.z, 0) / points.length,
});
const sides = (points: readonly THREE.Vector3[]) => ({ left: points.filter((p) => p.x > 0.02).length, right: points.filter((p) => p.x < -0.02).length });

const ALL = { puffin: buildPuffin(), albatross: buildAlbatross(), heron: buildHeron(), lobster: buildLobster(), manatee: buildManatee(), seal: buildSeal(), flamingo: buildFlamingo() };

describe("the friends of Puffin Harbour", () => {
  it("stand on the ground, face forward and keep inside the room they are given", () => {
    for (const [who, model] of Object.entries(ALL)) {
      const box = bounds(corners(model.body));
      expect(Math.abs(box.min.y), who).toBeLessThan(0.03);
      expect(box.max.y, who).toBeLessThanOrEqual(model.height + 0.01);
      // The eyes are on the front of the head, one either side.
      expect(model.rig.eyes[1], who).toBeLessThan(model.height);
      const eyes = corners(model.eyes);
      expect(Math.min(...eyes.map((p) => p.z)) + model.rig.eyes[2], who).toBeGreaterThan(0);
      expect(sides(eyes).left, who).toBe(sides(eyes).right);
    }
  });

  it("gives Marnie a tall beak of three colours, slate by her face, a yellow band and orange at the tip", () => {
    const c = FRIENDS.puffin;
    const [slate, band, tip] = [c.slate, c.band, c.beak].map((colour) => paintedIn(ALL.puffin.body, colour));
    for (const part of [slate, band, tip]) expect(part.length).toBeGreaterThan(8);
    expect(middle(slate).z).toBeLessThan(middle(band).z);
    expect(middle(band).z).toBeLessThan(middle(tip).z);
    const box = bounds([...slate, ...band, ...tip]);
    // Tall and thin, as a puffin's is.
    expect(box.max.y - box.min.y).toBeGreaterThan((box.max.x - box.min.x) * 1.2);
    expect(paintedIn(ALL.puffin.body, c.shawl).length).toBeGreaterThan(20);
  });

  it("sets a captain's cap on Gulliver's head, with its blue band and gold badge at the front", () => {
    const c = FRIENDS.albatross;
    const eyes = ALL.albatross.rig.eyes[1];
    const band = paintedIn(ALL.albatross.body, c.capBand);
    const badge = paintedIn(ALL.albatross.body, c.badge);
    expect(band.length).toBeGreaterThan(20);
    expect(middle(band).y).toBeGreaterThan(eyes);
    expect(middle(badge).z).toBeGreaterThan(middle(band).z);
  });

  it("puts round purple glasses over both of Sylvie's eyes, and a satchel at her side", () => {
    const c = FRIENDS.heron;
    const rims = paintedIn(ALL.heron.body, c.rims);
    expect(sides(rims).left).toBeGreaterThan(20);
    expect(Math.abs(middle(rims.filter((p) => p.x > 0.02)).y - ALL.heron.rig.eyes[1])).toBeLessThan(0.05);
    expect(paintedIn(ALL.heron.body, c.satchel).length).toBeGreaterThan(8);
  });

  it("gives Lottie two big claws at the ends of her arms, two feelers and a striped apron", () => {
    const c = FRIENDS.lobster;
    const claw = paintedIn(ALL.lobster.arm, c.claw, c.clawTip);
    expect(claw.length).toBeGreaterThan(30);
    expect(paintedIn(ALL.lobster.body, c.stripe).length).toBeGreaterThan(20);
    const above = paintedIn(ALL.lobster.body, c.feeler).filter((p) => p.y > ALL.lobster.rig.eyes[1] + 0.1);
    expect(sides(above).left).toBeGreaterThan(5);
    expect(sides(above).right).toBeGreaterThan(5);
  });

  it("wraps Winnie in her yellow scarf, under a big whiskery muzzle and a rain hat", () => {
    const c = FRIENDS.manatee;
    const eyes = ALL.manatee.rig.eyes[1];
    const [muzzle, scarf, hat] = [c.muzzle, c.scarf, c.hat].map((colour) => paintedIn(ALL.manatee.body, colour));
    expect(middle(muzzle).y).toBeLessThan(eyes);
    expect(middle(muzzle).z).toBeGreaterThan(0.1);
    expect(middle(scarf).y).toBeLessThan(middle(muzzle).y);
    expect(middle(hat).y).toBeGreaterThan(eyes);
  });

  it("dresses Hector in a striped jersey, blue and white by turns, and a woolly cap with a bobble", () => {
    const c = FRIENDS.seal;
    const blue = paintedIn(ALL.seal.body, c.stripe).filter((p) => p.y < ALL.seal.rig.eyes[1] - 0.15);
    // Bands one over another, with white between them.
    const heights = [...new Set(blue.map((p) => Math.round(p.y * 20)))].sort((a, b) => a - b);
    expect(heights.length).toBeGreaterThan(2);
    const top = Math.max(...corners(ALL.seal.body).map((p) => p.y));
    expect(Math.max(...paintedIn(ALL.seal.body, c.bobble).map((p) => p.y))).toBeCloseTo(top, 2);
  });

  it("stands Flora on long thin legs, with a bent beak dark at its tip, a pencil and a straw hat with a teal ribbon", () => {
    const c = FRIENDS.flamingo;
    const legs = paintedIn(ALL.flamingo.body, c.legs);
    const box = bounds(legs);
    expect(box.max.y - box.min.y).toBeGreaterThan(ALL.flamingo.height * 0.25);
    expect(middle(paintedIn(ALL.flamingo.body, c.beakTip)).y).toBeLessThan(middle(paintedIn(ALL.flamingo.body, c.beak)).y);
    for (const colour of [c.pencil, c.hat, c.ribbon]) expect(middle(paintedIn(ALL.flamingo.body, colour)).y).toBeGreaterThan(ALL.flamingo.rig.eyes[1] - 0.05);
  });

  it("makes a puffling a small grey ball of fluff with a pale face and a beak that is still dull", () => {
    const puffling = buildPuffling();
    const c = FRIENDS.puffling;
    const box = bounds(corners(puffling));
    expect(box.max.y - box.min.y).toBeLessThan(ALL.puffin.height * 0.6);
    expect(middle(paintedIn(puffling, c.face)).z).toBeGreaterThan(0);
    expect(paintedIn(puffling, c.beak).length).toBeGreaterThan(4);
    for (const bright of [FRIENDS.puffin.beak, FRIENDS.puffin.band]) expect(paintedIn(puffling, bright)).toHaveLength(0);
    expect(reach(corners(puffling))).toBeLessThan(0.5);
  });

  it("sets a puffling's pale face well proud of its fluff, so it still shows once the puffling is drawn more simply far off", () => {
    const puffling = buildPuffling();
    const front = (colour: string) => Math.max(...paintedIn(puffling, colour).filter((corner) => corner.y > 0.4 && Math.abs(corner.x) < 0.06).map((corner) => corner.z));
    expect(front(FRIENDS.puffling.face) - front(FRIENDS.puffling.body)).toBeGreaterThan(0.012);
  });

  it("have skins that face outwards: nothing is lit from inside", () => {
    for (const [who, model] of Object.entries(ALL)) {
      const faces = facesOf(model.body);
      const about = middle(corners(model.body));
      const outward = faces.filter((f) => f.looks.x * (f.middle.x - about.x) + f.looks.z * (f.middle.z - about.z) + f.looks.y * (f.middle.y - about.y) > 0);
      expect(outward.length / faces.length, who).toBeGreaterThan(0.6);
    }
  });
});
