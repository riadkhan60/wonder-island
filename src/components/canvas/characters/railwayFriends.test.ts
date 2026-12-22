import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FRIENDS } from "../lib/palette";
import { seatFriend } from "../worlds/canyon/karts";
import { getFriendModel, getLittleOneGeometry } from "./friendParts";

/** What tells each friend of the railway apart, as a child would say it. The rules every friend keeps are in friendParts.test. */

/** The box round everything a model has in one colour. */
function boxOf(geometry: THREE.BufferGeometry, colour: string): THREE.Box3 {
  const wanted = new THREE.Color(colour);
  const { color, position } = geometry.attributes;
  const box = new THREE.Box3();
  for (let i = 0; i < color.count; i++) {
    if (Math.abs(color.getX(i) - wanted.r) + Math.abs(color.getY(i) - wanted.g) + Math.abs(color.getZ(i) - wanted.b) < 3e-4) box.expandByPoint(new THREE.Vector3().fromBufferAttribute(position, i));
  }
  return box;
}
const size = (box: THREE.Box3) => box.getSize(new THREE.Vector3());

describe("the friends of Whistle Junction", () => {
  it("gives Daphne the deer white spots down both sides of her back, and a garland of bluebells round her neck", () => {
    const { body, rig } = getFriendModel("deer");
    const spots = boxOf(body, FRIENDS.deer.spot);
    expect(spots.min.x).toBeLessThan(-0.15);
    expect(spots.max.x).toBeGreaterThan(0.15);
    expect(size(spots).z).toBeGreaterThan(0.4);
    const bells = boxOf(body, FRIENDS.deer.petal);
    expect(bells.max.y).toBeLessThan(rig.eyes[1] - 0.2);
    expect(bells.min.y).toBeGreaterThan(1);
  });

  it("gives Angus the moose antlers far wider than his head, high above his eyes, and a waistcoat", () => {
    const { body, rig } = getFriendModel("moose");
    const antlers = boxOf(body, FRIENDS.moose.antler);
    expect(size(antlers).x).toBeGreaterThan(1);
    expect(antlers.min.y).toBeGreaterThan(rig.eyes[1]);
    expect(boxOf(body, FRIENDS.moose.waistcoat).isEmpty()).toBe(false);
  });

  it("gives Maggie the magpie a white front, a long tail behind her that shines blue, and a red cap on top", () => {
    const { body } = getFriendModel("magpie");
    expect(boxOf(body, FRIENDS.magpie.white).max.z).toBeGreaterThan(0.35);
    const tail = boxOf(body, FRIENDS.magpie.sheen);
    expect(size(tail).z).toBeGreaterThan(0.7);
    expect(tail.max.z).toBeLessThan(0);
    expect(boxOf(body, FRIENDS.magpie.cap).max.y).toBeCloseTo(new THREE.Box3().setFromBufferAttribute(body.attributes.position as THREE.BufferAttribute).max.y, 3);
  });

  it("gives Clyde the horse feathery white feet, a pale mane down his neck and a blue stationmaster's cap", () => {
    const { body, arm } = getFriendModel("horse");
    const feet = boxOf(arm, FRIENDS.horse.feather);
    expect(feet.min.y).toBeLessThan(-0.7);
    expect(feet.max.y).toBeLessThan(-0.4);
    expect(size(boxOf(body, FRIENDS.horse.mane)).y).toBeGreaterThan(0.6);
    expect(boxOf(body, FRIENDS.horse.cap).min.y).toBeGreaterThan(1.9);
  });

  it("gives Gilbert the rooster a red comb on top, green tail feathers behind him and a gold watch on his front", () => {
    const { body } = getFriendModel("rooster");
    expect(boxOf(body, FRIENDS.rooster.comb).max.y).toBeGreaterThan(1.6);
    expect(boxOf(body, FRIENDS.rooster.tail).min.z).toBeLessThan(-0.85);
    expect(boxOf(body, FRIENDS.rooster.gold).min.z).toBeGreaterThan(0.3);
  });

  it("sweeps Pippa the porcupine's quills up and back, away from her face and from anyone in front of her", () => {
    const { body, rig } = getFriendModel("porcupine");
    const tips = boxOf(body, FRIENDS.porcupine.tip);
    expect(tips.min.z).toBeLessThan(-0.6);
    expect(tips.max.z).toBeLessThan(0.1);
    expect(tips.max.y).toBeGreaterThan(rig.eyes[1] + 0.3);
  });

  it("gives Freddie the ferret a dark mask, a driver's cap with white stripes, and a red kerchief", () => {
    const { body, rig } = getFriendModel("ferret");
    expect(boxOf(body, FRIENDS.ferret.capStripe).min.y).toBeGreaterThan(rig.eyes[1] + 0.15);
    expect(boxOf(body, FRIENDS.ferret.scarf).max.y).toBeLessThan(rig.eyes[1]);
    expect(size(boxOf(body, FRIENDS.ferret.dark)).x).toBeGreaterThan(0.4);
  });

  it("gives a fawn ears too big for it and white spots", () => {
    const fawn = getLittleOneGeometry("fawn");
    expect(size(boxOf(fawn, FRIENDS.fawn.earInside)).x).toBeGreaterThan(0.3);
    expect(boxOf(fawn, FRIENDS.fawn.spot).isEmpty()).toBe(false);
  });

  it.each(["deer", "moose", "magpie", "horse", "rooster", "porcupine", "ferret"] as const)("fits the %s in a kart, not shrunk to nothing, for when the railway joins the Canyon Cup", (species) => {
    const { scale, sunk } = seatFriend(species);
    expect(scale).toBeGreaterThan(0.3);
    expect(sunk).toBeLessThan(getFriendModel(species).rig.eyes[1]);
  });
});
