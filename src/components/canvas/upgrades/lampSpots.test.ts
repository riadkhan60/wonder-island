import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { buildCloudLamp } from "../chapter/partyLights";
import { buildPartyThings, STRING_HALOS } from "../chapter/partyThings";
import { ball, box, cylinder, madeOf, merge, paint, part } from "../lib/geometry";
import { joined } from "../worlds/funfair/kit";
import { buildLanterns, HALOS } from "../worlds/funfair/lanterns";
import { buildRim } from "../worlds/funfair/turning";
import { buildPumpkinHouse } from "../worlds/meadow/models";
import { buildStation } from "../worlds/railway/landmarks";
import { buildIgloo } from "../worlds/snow/models";
import { findLamps, knownLamps, lampSpots } from "./lampSpots";

/** A lit pane that looks along z, or is turned from there. */
function pane(x: number, y: number, z: number, turn = 0): THREE.BufferGeometry {
  const flat = new THREE.PlaneGeometry(0.4, 0.4);
  flat.deleteAttribute("uv");
  return madeOf(part(flat, "#ffe9a0", { p: [x, y, z], r: [0, turn, 0] }), "lamp");
}
const wall = () => part(box(8, 3, 0.2), "#cc8844", { p: [0, 1.5, -0.2] });

describe("the lamps of a model", () => {
  it("are none where nothing is said to be a lamp, however yellow it is", () => {
    expect(lampSpots(part(box(1, 1, 1), "#ffe9a0"))).toEqual([]);
    expect(lampSpots(merge([wall(), madeOf(part(box(1, 1, 1), "#ffe9a0"), "plaster")]))).toEqual([]);
  });

  it("are one for each window, and the panes of one window belong together", () => {
    const two = lampSpots(merge([wall(), pane(-2, 1.5, 0), pane(2, 1.5, 0)]));
    expect(two.map(({ at }) => +at.x.toFixed(3)).sort()).toEqual([-2, 2]);
    // Four panes with a cross between them.
    const [one, ...more] = lampSpots(merge([wall(), ...[-0.25, 0.25].flatMap((x) => [1.25, 1.75].map((y) => pane(x, y, 0)))]));
    expect(more).toEqual([]);
    expect([one.at.x, one.at.y, one.at.z]).toEqual([expect.closeTo(0), expect.closeTo(1.5), expect.closeTo(0)]);
    // As large as a disc with as much light.
    expect(Math.PI * one.size ** 2).toBeCloseTo(4 * 0.4 * 0.4);
  });

  it("shine forward from a wall, and all round from a globe, of which one sees a quarter at a time", () => {
    const [window] = lampSpots(merge([wall(), pane(0, 1.5, 0)]));
    expect(window.facing.toArray()).toEqual([expect.closeTo(0), expect.closeTo(0), expect.closeTo(1)]);
    const [globe, ...more] = lampSpots(madeOf(part(ball(0.3, 3), "#ffe9a0", { p: [1, 2, 3] }), "lamp"));
    expect(more).toEqual([]);
    expect(globe.facing.length()).toBeLessThan(0.01);
    expect(globe.size).toBeCloseTo(0.3, 1);
    expect(globe.at.distanceTo(new THREE.Vector3(1, 2, 3))).toBeLessThan(0.01);
  });

  it("shine forward and back from a pane that has a back as well, and are as large as its front", () => {
    const [round, ...more] = lampSpots(madeOf(part(cylinder(0.4, 0.4, 0.06, 24), "#ffe9a0", { r: [Math.PI / 2, 0, 0] }), "lamp"));
    expect(more).toEqual([]);
    expect([Math.abs(round.facing.z), round.bothSides]).toEqual([expect.closeTo(1, 1), true]);
    expect(round.facing.length()).toBeGreaterThan(0.8);
    expect(round.size).toBeCloseTo(0.4, 1);
    // A cube and a post have no front.
    for (const shape of [box(0.4, 0.4, 0.4), cylinder(0.1, 0.1, 0.8, 12), ball(0.3, 3)]) expect(lampSpots(madeOf(part(shape, "#ffe9a0"), "lamp"))[0].facing.length()).toBeLessThan(0.1);
    expect(lampSpots(pane(0, 0, 0))[0].bothSides).toBe(false);
  });

  it("are two where a lantern hangs in front of a house, and where windows look to different sides at one corner", () => {
    expect(lampSpots(merge([pane(0.3, 1, 0), pane(0.55, 1, -0.25, Math.PI / 2)]))).toHaveLength(2);
    expect(lampSpots(merge([pane(0, 1.5, 0), madeOf(part(ball(0.12, 2), "#ffe9a0", { p: [0, 1.5, 1.5] }), "lamp")]))).toHaveLength(2);
  });

  it("are many where bulbs stand in a row, however close together, and never one in the middle of a ring", () => {
    for (const many of [24, 60]) {
      const ring = Array.from({ length: many }, (_, i) => madeOf(part(ball(0.1, 1), "#ffe9a0", { p: [2 * Math.cos((2 * i * Math.PI) / many), 2 * Math.sin((2 * i * Math.PI) / many), 0] }), "lamp"));
      const bulbs = lampSpots(merge(ring));
      expect(bulbs.length, `of ${many}`).toBeGreaterThanOrEqual(8);
      for (const { at, size } of bulbs) {
        expect(Math.hypot(at.x, at.y)).toBeGreaterThan(1.8);
        expect(size).toBeLessThan(0.35);
      }
    }
    // One that is all of a piece has no place that a halo could be round.
    const hoop = new THREE.TorusGeometry(2, 0.06, 6, 40);
    hoop.deleteAttribute("uv");
    expect(lampSpots(madeOf(part(hoop, "#ffe9a0"), "lamp"))).toEqual([]);
  });

  it("are all of it where a whole model shines, but for the dark cap and the string of a lantern", () => {
    const lantern = merge([part(ball(0.4, 2), "#ffb0c0", { p: [0, -1, 0] }), part(cylinder(0.05, 0.05, 1, 5), "#6b4a35", { p: [0, -0.2, 0] })]);
    expect(lampSpots(lantern)).toEqual([]);
    const [one, ...more] = lampSpots(lantern, true);
    expect(more).toEqual([]);
    expect([one.surface, one.color.getHexString()]).toEqual(["lamp", "ffb0c0"]);
    expect(one.at.y).toBeCloseTo(-1, 2);
    expect([knownLamps(lantern), knownLamps(lantern, true)]).toEqual([[], [one]]);
  });

  it("have the color of what shines there, and a crystal takes as much of the color of its copy as the rest of it does", () => {
    const [lamp] = lampSpots(pane(0, 0, 0));
    expect(lamp.color.getHexString()).toBe("ffe9a0");
    expect([lamp.surface, lamp.tint]).toEqual(["lamp", 0]);
    const [crystal] = lampSpots(madeOf(paint(ball(0.3, 1), "#c0c0c0", 1), "crystal"));
    expect([crystal.surface, crystal.tint, crystal.color.getHexString()]).toEqual(["crystal", 1, "c0c0c0"]);
  });

  it("are found once for each model, and a large one is looked through in many short steps", () => {
    const model = merge([wall(), pane(0, 1.5, 0)]);
    expect(knownLamps(model)).toBe(undefined);
    const spots = lampSpots(model);
    expect(knownLamps(model)).toBe(spots);
    expect(lampSpots(model)).toBe(spots);
    // One that nobody has said anything of has none, which is known at once.
    expect(knownLamps(new THREE.BoxGeometry())).toEqual([]);
    const village = merge([ball(3, 32), ball(3, 32), pane(0, 1.5, 0)].map((each, i) => (i < 2 ? part(each, "#cc8844", { p: [i * 9, 0, 0] }) : each)));
    const work = findLamps(village);
    let steps = 0;
    while (!work.next().done) steps++;
    expect(steps).toBeGreaterThan(5);
    expect(knownLamps(village)).toHaveLength(1);
  });
});

describe("the lamps of the islands", () => {
  it("are the lanterns of the fair, one for each, and the bulbs along the rim of its big wheel, with none in its hub", () => {
    const lanterns = lampSpots(joined(buildLanterns()).glow!, true);
    for (const { x, y, z } of HALOS) expect(lanterns.filter(({ at }) => at.distanceTo(new THREE.Vector3(x, y, z)) < 0.4), `the one at ${x} ${y} ${z}`).toHaveLength(1);
    const rim = lampSpots(joined(buildRim()).glow!, true);
    expect(rim.length).toBeGreaterThan(8);
    for (const { at, size } of rim) expect([Math.hypot(at.x, at.y) > 1, size < 0.4]).toEqual([true, true]);
  });

  it("are every lamp of the last chapter's party, those that hang and those that stand on the ground", () => {
    const spots = lampSpots(buildPartyThings().glow, true);
    for (const { x, y, z } of STRING_HALOS) expect(spots.some(({ at }) => at.distanceTo(new THREE.Vector3(x, y, z)) < 0.6), `the one at ${x} ${y} ${z}`).toBe(true);
    expect(lampSpots(buildCloudLamp(), true)).toHaveLength(1);
  });

  it("are where a child sees the light: in the windows of the igloo and the pumpkin house, and at the station", () => {
    for (const [name, build, most] of [["igloo", buildIgloo, 3], ["pumpkin house", buildPumpkinHouse, 4], ["station", buildStation, 12]] as const) {
      const model = build();
      const spots = lampSpots(model);
      expect(spots.length, name).toBeGreaterThan(0);
      expect(spots.length, name).toBeLessThanOrEqual(most);
      model.computeBoundingBox();
      for (const { at, size } of spots) {
        expect(model.boundingBox!.containsPoint(at), name).toBe(true);
        expect(size, name).toBeGreaterThan(0.05);
        expect(size, name).toBeLessThan(1.2);
      }
    }
  });
});
